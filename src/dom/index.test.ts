// @vitest-environment node
import { build } from 'esbuild';
import { resolve } from 'node:path';
import { DOM_EXAMPLE } from '../../scripts/docs-sources.mjs';
import { describeBuilt, dist } from '../../test/support/built-dist';
import * as engine from '../engine';
import * as headless from '../headless';
import * as core from '../view/core';
import * as dom from '.';

const REACT_LAYER = ['EditableRegion', 'EditorView', 'useEditorState', 'useQuoinEditor', 'useViewController'];
const SINK = ['focusSink', 'heldBySink'];

async function packagesImported(entry: string, alias: Record<string, string> = {}): Promise<string[]> {
  const { metafile } = await build({
    entryPoints: [entry],
    alias,
    bundle: true,
    write: false,
    metafile: true,
    format: 'esm',
    packages: 'external',
    logLevel: 'silent',
  });
  return Object.values(metafile.outputs).flatMap(({ imports }) => imports.map(({ path }) => path));
}

describe('the dom entry', () => {
  it('exports the engine, the view without its React layer, and the sink helpers', () => {
    const expected = new Set([...Object.keys(engine), ...Object.keys(core), ...SINK]);
    expect(Object.keys(dom).sort()).toEqual([...expected].sort());
  });

  it('exports everything the headless entry does but its hooks and components', () => {
    const left = Object.keys(headless).filter((name) => !Object.hasOwn(dom, name));
    expect(left.sort()).toEqual(REACT_LAYER);
  });

  it('adds what a binding keeps a selection across blocks in the sink with, which React draws on the other entries', () => {
    expect(SINK.filter((name) => Object.hasOwn(headless, name))).toEqual([]);
    expect(dom.heldBySink({ kind: 'blocks', anchor: 'a', head: 'b' })).toBe(true);
    expect(dom.heldBySink(null)).toBe(false);
  });

  it('imports no package, so a page with no React loads it whole', async () => {
    expect(await packagesImported(resolve(__dirname, 'index.ts'))).toEqual([]);
  });

  it('is all the custom element of its reference needs, so that page loads no package either', async () => {
    expect(await packagesImported(DOM_EXAMPLE, { 'quoin-editor/dom': resolve(__dirname, 'index.ts') })).toEqual([]);
  });
});

describeBuilt('the built dom entry', ['dom.js', 'dom.cjs'], () => {
  it.each(['dom.js', 'dom.cjs'])(
    'imports no package through the chunks %s shares with the other entries',
    async (file) => {
      expect(await packagesImported(resolve(dist, file))).toEqual([]);
    },
  );
});
