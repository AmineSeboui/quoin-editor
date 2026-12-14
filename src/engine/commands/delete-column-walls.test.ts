import { describe, expect, it } from 'vitest';
import { buildState, caretOf, run } from '../test-support/build-state';
import { deleteBackward, deleteForward } from './delete-commands';

const line = (id: string, markdown: string) => ({ id, type: 'MARKDOWN', data: { markdown } });
const marker = (id: string, type: string) => ({ id, type, data: {} });

const group = [
  line('p', 'before'),
  marker('s', 'COLUMNS'),
  line('a', 'left'),
  marker('b', 'COLUMN_BREAK'),
  line('c', 'right'),
  marker('e', 'COLUMNS_END'),
  line('q', 'after'),
];

const ids = (state: ReturnType<typeof buildState>) => state.doc.blocks.map((block) => block.id);

describe('the edges of a column', () => {
  it.each([
    ['the first block of the first column', 2],
    ['the first block of the next column', 4],
    ['the block after the columns', 6],
  ])('keep Backspace at the start of %s from joining or removing across them', (_, block) => {
    const state = buildState(group, { block, offset: 0 });
    const result = run(state, deleteBackward);
    expect(result.ok).toBe(true);
    expect(ids(result.state)).toEqual(ids(state));
    expect(caretOf(result.state)).toEqual({ block, offset: 0 });
  });

  it.each([
    ['the block before the columns', 0, 6],
    ['the last block of a column', 2, 4],
    ['the last block of the last column', 4, 5],
  ])('keep Delete at the end of %s from joining or removing across them', (_, block, offset) => {
    const state = buildState(group, { block, offset });
    const result = run(state, deleteForward);
    expect(result.ok).toBe(true);
    expect(ids(result.state)).toEqual(ids(state));
    expect(caretOf(result.state)).toEqual({ block, offset });
  });

  it('still turns a heading at the start of a column into a paragraph', () => {
    const blocks = group.map((block) => (block.id === 'c' ? line('c', '## right') : block));
    const result = run(buildState(blocks, { block: 4, offset: 0 }), deleteBackward);
    expect(result.state.doc.blocks[4].attrs.kind).toBe('paragraph');
  });

  it('still empties a removed empty line into the block above it inside a column', () => {
    const blocks = [...group.slice(0, 3), line('x', ''), ...group.slice(3)];
    const state = buildState(blocks, { block: 3, offset: 0 });
    const result = run(state, deleteBackward);
    expect(ids(result.state)).toEqual(ids(state).filter((_, at) => at !== 3));
    expect(caretOf(result.state)).toEqual({ block: 2, offset: 4 });
  });

  it.each([
    ['the end of the last block of the last column', line('c', 'right'), { block: 4, offset: 5 }],
    ['a void last block of the last column', { id: 'c', type: 'DIVIDER', data: {} }, { node: 4 }],
  ])('let Backspace remove an empty line after the columns, to %s', (_, last, caret) => {
    const blocks = [...group.slice(0, 4), last, group[5], line('x', ''), group[6]];
    const state = buildState(blocks, { block: 6, offset: 0 });
    const result = run(state, deleteBackward);
    expect(ids(result.state)).toEqual(ids(state).filter((_, at) => at !== 6));
    expect(caretOf(result.state)).toEqual(caret);
  });

  it('let Delete remove an empty line before the columns, to the start of the first block of the first column', () => {
    const state = buildState([line('x', ''), ...group.slice(1)], { block: 0, offset: 0 });
    const result = run(state, deleteForward);
    expect(ids(result.state)).toEqual(ids(state).slice(1));
    expect(caretOf(result.state)).toEqual({ block: 1, offset: 0 });
  });

  it.each([
    ['Backspace after columns whose last column is empty', [...group.slice(0, 4), group[5], line('x', '')], 5, deleteBackward],
    ['Delete before columns whose first column is empty', [line('x', ''), group[1], ...group.slice(3)], 0, deleteForward],
  ])('keep %s from removing the empty line', (_, blocks, block, command) => {
    const state = buildState(blocks, { block, offset: 0 });
    const result = run(state, command);
    expect(result.ok).toBe(true);
    expect(ids(result.state)).toEqual(ids(state));
    expect(caretOf(result.state)).toEqual({ block, offset: 0 });
  });
});
