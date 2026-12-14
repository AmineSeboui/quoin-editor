import { insertBlocksStep, setAttrsStep, Transaction, type Command } from '../../engine';
import { columnGroups } from '../../engine/blocks/column-groups';
import { createBlock } from '../../engine/commands/block-helpers';
import { startOf } from '../../engine/state/selection';

const NARROWEST = 0.1;
const rounded = (width: number) => Number(width.toFixed(4));

/** The widths with `delta` of the row moved from the column after `index` to the one at it, each kept a tenth wide. */
export function resizedWidths(widths: readonly number[], index: number, delta: number): number[] {
  const pair = widths[index] + widths[index + 1];
  const width = Math.min(Math.max(widths[index] + delta, NARROWEST), pair - NARROWEST);
  return widths.map((current, at) => rounded(at === index ? width : at === index + 1 ? pair - width : current));
}

export const setColumnWidths =
  (groupId: string, widths: readonly number[]): Command =>
  (state, dispatch) => {
    if (!state.doc.index.has(groupId)) return false;
    dispatch?.(new Transaction(state).step(setAttrsStep(groupId, { widths: widths.map(rounded) })));
    return true;
  };

/** Puts an empty paragraph in the column at `index` of a group, when it has no blocks, and the caret in it. */
export const fillEmptyColumn =
  (groupId: string, index: number): Command =>
  (state, dispatch) => {
    const { doc, schema } = state;
    const group = columnGroups(doc.blocks).find(({ start }) => doc.blocks[start].id === groupId);
    const column = group?.columns[index];
    if (group === undefined || column === undefined || column[0] !== column[1]) return false;
    const paragraph = createBlock(schema, schema.defaultTextBlock, {}, doc.blocks[group.start].indent);
    const tr = new Transaction(state).step(insertBlocksStep(column[1], [paragraph]));
    dispatch?.(tr.setSelection(startOf(tr.doc, schema, paragraph.id)));
    return true;
  };
