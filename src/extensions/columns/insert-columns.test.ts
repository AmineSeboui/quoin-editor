import { describe, expect, it } from 'vitest';
import { buildState, caretOf, run } from '../../engine/test-support/build-state';
import { insertColumns, isInColumns } from './insert-columns';

const types = (state: ReturnType<typeof buildState>) => state.doc.blocks.map((block) => block.type);
const kinds = (state: ReturnType<typeof buildState>) => state.doc.blocks.map((block) => block.attrs.kind ?? block.type);

describe('insertColumns', () => {
  it('turns an empty paragraph into two columns with a paragraph each, and writes on in the first', () => {
    const state = buildState(['before', ''], { block: 1, offset: 0 });
    const result = run(state, insertColumns(2));
    expect(kinds(result.state)).toEqual(['paragraph', 'COLUMNS', 'paragraph', 'COLUMN_BREAK', 'paragraph', 'COLUMNS_END']);
    expect(result.state.doc.blocks[2].id).toBe(state.doc.blocks[1].id);
    expect(caretOf(result.state)).toEqual({ block: 2, offset: 0 });
  });

  it('puts three columns under a block with text, and its nested blocks, at its depth', () => {
    const state = buildState([{ id: '', type: 'MARKDOWN', data: { markdown: '- item' } }, { id: '', type: 'MARKDOWN', data: { markdown: 'kid' }, indent: 1 }], {
      block: 0,
      offset: 2,
    });
    const result = run(state, insertColumns(3));
    expect(types(result.state).slice(2)).toEqual([
      'COLUMNS', 'MARKDOWN', 'COLUMN_BREAK', 'MARKDOWN', 'COLUMN_BREAK', 'MARKDOWN', 'COLUMNS_END',
    ]);
    expect(result.state.doc.blocks.slice(2).every((block) => block.indent === 0)).toBe(true);
    expect(caretOf(result.state)).toEqual({ block: 3, offset: 0 });
  });

  it('does not put columns inside columns', () => {
    const state = buildState(
      [{ id: '', type: 'COLUMNS', data: {} }, '', { id: '', type: 'COLUMNS_END', data: {} }],
      { block: 1, offset: 0 },
    );
    expect(isInColumns(state)).toBe(true);
    expect(run(state, insertColumns(2)).ok).toBe(false);
  });

  it('is undone in one step', async () => {
    const { historyPlugin, undo } = await import('../../engine/state/history');
    const state = buildState(['x', ''], { block: 1, offset: 0 }, { plugins: [historyPlugin()] });
    const inserted = run(state, insertColumns(2)).state;
    expect(types(run(inserted, undo).state)).toEqual(['MARKDOWN', 'MARKDOWN']);
  });
});
