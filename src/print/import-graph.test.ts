// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { CLIENT_PATH, clientOnlyFiles, importGraph } from '../../test/support/import-graph';

const { files, packages } = importGraph('print/index.ts');

describe('the print entry import graph', () => {
  it('reaches the view renderer and nothing of the client', () => {
    expect(files).toEqual(expect.arrayContaining(['view-static/view-renderer.tsx', 'print/QuoinPrint.tsx']));
    expect(files.filter((path) => CLIENT_PATH.test(path))).toEqual([]);
  });

  it('loads no package but React', () => {
    expect([...packages]).toEqual(['react']);
  });

  it('reaches no file marked for the client, calling a hook, or reading a browser global', () => {
    expect(clientOnlyFiles(files)).toEqual({ client: [], hooks: [], browser: [] });
  });
});
