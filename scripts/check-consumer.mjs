import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { yjsInstalls } from './consumer-yjs.mjs';
import { codeSamples, readText, root, samplePages } from './docs-sources.mjs';
import { specifier } from './entry-outputs.mjs';
import { packageEntries } from './package-entries.mjs';

const react = process.env.QUOIN_REACT ?? '19';
if (react !== '18' && react !== '19') throw new Error(`QUOIN_REACT must be 18 or 19, not ${react}.`);

const work = mkdtempSync(join(tmpdir(), 'quoin-consumer-'));
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, stdio: 'inherit' });

run('npm', ['pack', '--pack-destination', work], root);
const tarball = readdirSync(work).find((name) => name.endsWith('.tgz'));

writeFileSync(join(work, 'package.json'), JSON.stringify({ name: 'quoin-consumer', private: true, type: 'module' }));
run(
  'npm',
  [
    'install', '--no-audit', '--no-fund', `./${tarball}`,
    `react@${react}`, `react-dom@${react}`, `@types/react@${react}`, `@types/react-dom@${react}`, 'lucide-react@^1',
    'typescript@5.4',
  ],
  work,
);

const samples = join(work, 'samples');
mkdirSync(samples);
cpSync(join(root, 'consumer-check', 'consumer.tsx'), join(samples, 'consumer.tsx'));
writeFileSync(
  join(samples, 'entries.ts'),
  packageEntries.map((entry, i) => `export * as entry${i} from '${specifier(entry)}';\n`).join(''),
);

// The README and the migration guide are what a consumer copies from, so their samples are typechecked against the
// packed build too. The guide pages' samples are typechecked by quoincloud.com, which serves them.
for (const { slug, path } of samplePages()) {
  codeSamples(readText(path)).forEach(({ lang, code }, i) => {
    writeFileSync(join(samples, `${slug}-${i + 1}.${lang}`), code);
  });
}

// yjs is an optional peer, so the package installs without it; the yjs entry and its samples then need it.
for (const { uninstall = [], install, skipLibCheck } of yjsInstalls) {
  if (uninstall.length > 0) run('npm', ['uninstall', '--no-audit', '--no-fund', ...uninstall], work);
  run('npm', ['install', '--no-audit', '--no-fund', ...install], work);
  writeFileSync(
    join(work, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        target: 'ES2022', lib: ['ES2022', 'DOM', 'DOM.Iterable'], module: 'ESNext', moduleResolution: 'bundler',
        jsx: 'react-jsx', strict: true, noEmit: true, skipLibCheck, isolatedModules: true, types: [],
      },
      include: ['samples'],
    }),
  );
  run(join(work, 'node_modules', '.bin', 'tsc'), ['-p', '.'], work);
  const versionOf = (name) => JSON.parse(readFileSync(join(work, 'node_modules', name, 'package.json'))).version;
  console.log(`Typechecked against yjs ${versionOf('yjs')}, lib0 ${versionOf('lib0')}, skipLibCheck ${skipLibCheck}.`);
}

// Every entry resolves, and so does the manifest, which tooling reads from a package it is given.
const resolver = JSON.stringify(join(work, 'resolve-probe.cjs'));
const probes = JSON.stringify(['quoin-editor/package.json', ...packageEntries.map(specifier)]);
const probe = `const probe = require('node:module').createRequire(${resolver}); ${probes}.forEach((id) => probe.resolve(id));`;
run(process.execPath, ['-e', probe], work);

// Every entry that needs no DOM loads in a plain Node process, through import and require alike, with the same exports.
cpSync(join(root, 'consumer-check', 'server-entries.mjs'), join(work, 'server-entries.mjs'));
run(process.execPath, ['server-entries.mjs', ...packageEntries.filter(({ client }) => !client).map(specifier)], work);

// The view, diff and print render, and docx and pdf write a file, in a plain Node process with no DOM, on either React.
for (const script of ['server-view.mjs', 'server-diff.mjs', 'server-print.mjs', 'server-docx.mjs', 'server-pdf.mjs']) {
  cpSync(join(root, 'consumer-check', script), join(work, script));
  run(process.execPath, [script], work);
}

// Only React 18 reports a layout effect reaching a server render, through console.error.
if (react === '18') {
  cpSync(join(root, 'consumer-check', 'server-render.mjs'), join(work, 'server-render.mjs'));
  run(process.execPath, ['server-render.mjs'], work);
}

console.log(`The packed package typechecks for a consumer on React ${react} and TypeScript 5.4, with every entry and every sample of the README and the migration guide, against yjs with lib0 held and as installed today.`);
