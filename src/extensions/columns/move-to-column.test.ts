import { describe, expect, it } from 'vitest';
import { buildState, caretOf, run } from '../../engine/test-support/build-state';
import { moveToColumn } from './move-to-column';

const line = (markdown: string, indent = 0) => ({ id: '', type: 'MARKDOWN', data: { markdown }, indent });
const marker = (type: string) => ({ id: '', type, data: {} });

const group = [
  marker('COLUMNS'),
  line('a1'),
  line('a2'),
  line('a2 kid', 1),
  marker('COLUMN_BREAK'),
  line('b1'),
  marker('COLUMN_BREAK'),
  line('c1'),
  marker('COLUMNS_END'),
];

const texts = (state: ReturnType<typeof buildState>) =>
  state.doc.blocks.map((block) =>
    block.type === 'MARKDOWN' ? (block.regions.text?.[0] && 'text' in block.regions.text[0] ? block.regions.text[0].text : '') : block.type,
  );

describe('moveToColumn', () => {
  it('moves a selected block, with its nested blocks, to the same row of the next column', () => {
    const result = run(buildState(group, { blocks: [2, 2] }), moveToColumn(1));
    expect(texts(result.state)).toEqual(['COLUMNS', 'a1', 'COLUMN_BREAK', 'b1', 'a2', 'a2 kid', 'COLUMN_BREAK', 'c1', 'COLUMNS_END']);
    expect(caretOf(result.state)).toEqual({ blocks: [4, 5] });
  });

  it('moves a block to the top of the previous column when it is the first of its own', () => {
    const result = run(buildState(group, { blocks: [5, 5] }), moveToColumn(-1));
    expect(texts(result.state)).toEqual(['COLUMNS', 'b1', 'a1', 'a2', 'a2 kid', 'COLUMN_BREAK', 'COLUMN_BREAK', 'c1', 'COLUMNS_END']);
  });

  it('does nothing past the first or the last column, outside columns, or with the caret in text', () => {
    expect(run(buildState(group, { blocks: [7, 7] }), moveToColumn(1)).ok).toBe(false);
    expect(run(buildState(group, { blocks: [1, 1] }), moveToColumn(-1)).ok).toBe(false);
    expect(run(buildState(['x', ...group]), moveToColumn(1)).ok).toBe(false);
    expect(run(buildState(group, { block: 1, offset: 0 }), moveToColumn(1)).ok).toBe(false);
  });

  it('moves a range of blocks that stays inside one column', () => {
    const result = run(buildState(group, { blocks: [1, 2] }), moveToColumn(1));
    expect(texts(result.state)).toEqual(['COLUMNS', 'COLUMN_BREAK', 'a1', 'a2', 'a2 kid', 'b1', 'COLUMN_BREAK', 'c1', 'COLUMNS_END']);
  });
});
