import type { Command, EngineDoc } from '../../engine';
import { columnGroups } from '../../engine/blocks/column-groups';
import { selectedBlockRange } from '../../engine/commands/block-helpers';
import { moveBlocksTo } from '../../engine/commands/move-blocks-to';

// The indexes of the blocks a column draws at its own depth, one for each row of the column.
const rowStarts = (doc: EngineDoc, [start, end]: readonly [number, number], depth: number): number[] => {
  const rows: number[] = [];
  for (let index = start; index < end; index++) if (doc.blocks[index].indent <= depth) rows.push(index);
  return rows;
};

/**
 * Moves the selected blocks, with the blocks nested under them, to the column after theirs or, with `direction` -1,
 * before it, at the same row or at the end of a shorter column. Only blocks selected as a whole move, so the keys
 * that run it keep extending a text selection.
 */
export function moveToColumn(direction: -1 | 1): Command {
  return (state, dispatch) => {
    const { doc, selection } = state;
    const range = selection?.kind === 'text' ? null : selectedBlockRange(doc, selection);
    if (range === null) return false;
    for (const { start, columns } of columnGroups(doc.blocks)) {
      const from = columns.findIndex(([first, end]) => range.start >= first && range.end <= end);
      if (from < 0) continue;
      const target = columns[from + direction];
      if (target === undefined) return false;
      const depth = doc.blocks[start].indent;
      const row = rowStarts(doc, columns[from], depth).filter((index) => index < range.start).length;
      const at = rowStarts(doc, target, depth)[row] ?? target[1];
      const toIndex = at > range.start ? at - (range.end - range.start) : at;
      const ids = doc.blocks.slice(range.start, range.end).map((block) => block.id);
      return moveBlocksTo(ids, toIndex, depth)(state, dispatch);
    }
    return false;
  };
}
