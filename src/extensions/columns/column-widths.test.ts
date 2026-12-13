import { describe, expect, it } from 'vitest';
import { buildState, caretOf, run } from '../../engine/test-support/build-state';
import { fillEmptyColumn, resizedWidths, setColumnWidths } from './column-widths';

const group = [
  { id: '', type: 'COLUMNS', data: { widths: [0.5, 0.5] } },
  'left',
  { id: '', type: 'COLUMN_BREAK', data: {} },
  { id: '', type: 'COLUMNS_END', data: {} },
];

describe('resizedWidths', () => {
  it('moves width from one column to its neighbour, leaving the others', () => {
    expect(resizedWidths([0.25, 0.25, 0.5], 0, 0.1)).toEqual([0.35, 0.15, 0.5]);
  });

  it('keeps each of the two columns at least a tenth of the row', () => {
    expect(resizedWidths([0.5, 0.5], 0, 0.6)).toEqual([0.9, 0.1]);
    expect(resizedWidths([0.5, 0.5], 0, -0.6)).toEqual([0.1, 0.9]);
  });
});

describe('setColumnWidths', () => {
  it('stores the widths on the group, rounded, in one undoable step', () => {
    const state = buildState(group);
    const id = state.doc.blocks[0].id;
    const result = run(state, setColumnWidths(id, [1 / 3, 2 / 3]));
    expect(result.state.doc.blocks[0].attrs.widths).toEqual([0.3333, 0.6667]);
  });
});

describe('fillEmptyColumn', () => {
  it('puts a paragraph in an empty column and the caret in it', () => {
    const state = buildState(group);
    const result = run(state, fillEmptyColumn(state.doc.blocks[0].id, 1));
    expect(result.state.doc.blocks.map((block) => block.type)).toEqual([
      'COLUMNS', 'MARKDOWN', 'COLUMN_BREAK', 'MARKDOWN', 'COLUMNS_END',
    ]);
    expect(caretOf(result.state)).toEqual({ block: 3, offset: 0 });
  });

  it('leaves a column that has blocks as it is', () => {
    const state = buildState(group);
    expect(run(state, fillEmptyColumn(state.doc.blocks[0].id, 0)).ok).toBe(false);
  });
});
