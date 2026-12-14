import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { root } from './docs-sources.mjs';
import { physicalClasses, physicalCss, unexcused } from './physical-inline.mjs';
import { physicalStyles } from './physical-style.mjs';

/**
 * The canvas is laid out in logical properties, so a document that runs right to left is drawn the right way round
 * without a second stylesheet. A physical inline property undoes that silently: it looks right on the page it was
 * written for and wrong on the other one, and nothing fails. A physical Tailwind class in a component, such as right-0
 * or border-l-4, does the same, and so does a style object or a write to an element's style, such as paddingLeft, so the
 * components are read as well as the stylesheets.
 *
 * Some are deliberate, since a few things are physical whatever the page does. One of those carries its reason on the
 * line above it, as `physical: <why>`, which is what keeps an exception from being added without one. A style takes
 * it above the statement that sets it, or above the JSX attribute that holds it.
 */
const files = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? files(path) : [path];
  });

const COMPONENT = /\.tsx?$/;
const TEST = /\.test\.tsx?$|[\\/]test-support[\\/]/;

const checked = files(join(root, 'src')).filter((path) => path.endsWith('.css') || (COMPONENT.test(path) && !TEST.test(path)));

const offenders = [];
const spent = [];

for (const path of checked) {
  const text = readFileSync(path, 'utf8');
  const lines = text.split('\n');
  const stylesheet = path.endsWith('.css');
  const styled = stylesheet ? new Map() : physicalStyles(text, path);
  const physicalIn = (index) => [...physicalClasses(lines[index]), ...(styled.get(index) ?? [])];
  const found = unexcused(lines, stylesheet ? physicalCss : (_line, index) => physicalIn(index).length > 0);
  const where = (index) => `${relative(root, path)}:${index + 1}`;
  for (const index of found.offenders) {
    offenders.push({ where: where(index), what: stylesheet ? lines[index].trim() : physicalIn(index).join(' ') });
  }
  for (const index of found.spent) spent.push({ where: where(index), what: lines[index].trim() });
}

if (offenders.length > 0) {
  console.error(`${offenders.length} line${offenders.length === 1 ? '' : 's'} with a physical inline property, class or style:`);
  for (const { where, what } of offenders) console.error(`  ${where}  ${what}`);
  console.error(
    '\nUse the logical form instead: inset-inline-start, start-0 or insetInlineStart, margin-inline-end, me-2 or marginInlineEnd, text-align: start, and so on.',
  );
  console.error('If it really is physical whatever the page does, say why on the line above it: /* physical: ... */ or // physical: ...');
  process.exit(1);
}

if (spent.length > 0) {
  console.error(`${spent.length} reason${spent.length === 1 ? '' : 's'} given for a line that is not physical:`);
  for (const { where, what } of spent) console.error(`  ${where}  ${what}`);
  console.error('\nRemove the comment, so the ones that remain all mean something.');
  process.exit(1);
}

console.log('the stylesheets and components hold no physical inline property, class or style without a reason.');
