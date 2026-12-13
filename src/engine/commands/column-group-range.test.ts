import { describe, expect, it } from 'vitest';
import { buildState, run } from '../test-support/build-state';
import { deleteBlocks, duplicateBlocks, moveBlocksDown } from './block-structure';

const line = (markdown: string) => ({ id: '', type: 'MARKDOWN', data: { markdown } });
const marker = (type: string) => ({ id: '', type, data: {} });

const group = [
  line('before'),
  marker('COLUMNS'),
  line('left'),
  marker('COLUMN_BREAK'),
  line('right'),
  marker('COLUMNS_END'),
  line('after'),
];

const types = (state: ReturnType<typeof buildState>) => state.doc.blocks.map((block) => block.type);

describe('a block selection over every block of a group of columns', () => {
  it('deletes the group with its markers', () => {
    const result = run(buildState(group, { blocks: [2, 4] }), deleteBlocks);
    expect(types(result.state)).toEqual(['MARKDOWN', 'MARKDOWN']);
  });

  it('duplicates the whole group', () => {
    const result = run(buildState(group, { blocks: [2, 4] }), duplicateBlocks());
    expect(types(result.state).filter((type) => type === 'COLUMNS')).toHaveLength(2);
    expect(types(result.state).filter((type) => type === 'COLUMNS_END')).toHaveLength(2);
  });

  it('moves the whole group', () => {
    const result = run(buildState(group, { blocks: [2, 4] }), moveBlocksDown);
    expect(types(result.state)).toEqual(['MARKDOWN', 'MARKDOWN', ...types(buildState(group)).slice(1, 6)]);
  });

  it('deletes only the blocks of one column when it covers no more', () => {
    const result = run(buildState(group, { blocks: [2, 2] }), deleteBlocks);
    expect(types(result.state)).toEqual(['MARKDOWN', 'COLUMNS', 'COLUMN_BREAK', 'MARKDOWN', 'COLUMNS_END', 'MARKDOWN']);
  });
});
