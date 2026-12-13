import { insertBlocksStep, Transaction, type Command, type EditorState, type EngineBlock } from '../../engine';
import { COLUMN_BREAK, columnGroups, COLUMNS, COLUMNS_END } from '../../engine/blocks/column-groups';
import { createBlock, descendantsEnd, headBlockId, isParagraph, regionLength } from '../../engine/commands/block-helpers';
import { primaryRegion, startOf } from '../../engine/state/selection';

function selectedIndex(state: EditorState): number | undefined {
  const id = headBlockId(state.selection);
  return id === null ? undefined : state.doc.index.get(id);
}

/** Whether the selection is inside a group of columns, where another group cannot go. */
export function isInColumns(state: EditorState): boolean {
  const index = selectedIndex(state);
  return index !== undefined && columnGroups(state.doc.blocks).some(({ start, end }) => index > start && index < end);
}

/**
 * Puts a group of `count` columns, each with an empty paragraph, in place of an empty paragraph, which becomes the
 * first column's, or below the selected block and the blocks nested under it, and goes on writing in the first column.
 */
export function insertColumns(count: 2 | 3): Command {
  return (state, dispatch) => {
    const { doc, schema } = state;
    const index = selectedIndex(state);
    if (index === undefined || isInColumns(state)) return false;
    const anchor = doc.blocks[index];
    const make = (type: string) => createBlock(schema, type, {}, anchor.indent);
    const alone = descendantsEnd(doc, index) === index + 1;
    const reused = alone && isParagraph(anchor) && regionLength(anchor, primaryRegion(schema, anchor) ?? '') === 0;
    const first = reused ? anchor : make(schema.defaultTextBlock);
    const rest: EngineBlock[] = [];
    for (let column = 1; column < count; column++) rest.push(make(COLUMN_BREAK), make(schema.defaultTextBlock));
    const tr = new Transaction(state);
    if (reused) {
      tr.step(insertBlocksStep(index + 1, [...rest, make(COLUMNS_END)])).step(insertBlocksStep(index, [make(COLUMNS)]));
    } else {
      tr.step(insertBlocksStep(descendantsEnd(doc, index), [make(COLUMNS), first, ...rest, make(COLUMNS_END)]));
    }
    dispatch?.(tr.setSelection(startOf(tr.doc, schema, first.id)));
    return true;
  };
}
