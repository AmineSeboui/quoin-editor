import { insertBlocksStep, replaceBlockStep, textSelection, Transaction, type Command, type Pos } from '../../engine';
import type { Schema } from '../../engine/schema/types';
import { createBlock, descendantsEnd, regionLength } from '../../engine/commands/block-helpers';
import { deleteRange } from '../../engine/commands/delete-range';
import { blockById, requireBlockIndex } from '../../engine/model/doc';
import { inlineLength, sliceInline } from '../../engine/model/inline';
import { orderedRange } from '../../engine/model/position';
import { isCollapsed, startOf } from '../../engine/state/selection';
import { entryKeys, regionCaret, regionOf, withEntries, type RegionKinds } from './region-caret';
import { regionKey } from './region-declarations';
import { orderedKeys } from './region-spec';

const caretAt = (block: string, region: string, offset: number) => textSelection({ block, region, offset });

// The start of the region after `from`, or else a new paragraph below the block.
function goForward(tr: Transaction, schema: Schema, from: Pos, keys: readonly string[]): void {
  const next = keys[keys.indexOf(from.region) + 1];
  if (next !== undefined) {
    tr.setSelection(caretAt(from.block, next, 0));
    return;
  }
  const index = requireBlockIndex(tr.doc, from.block);
  const paragraph = createBlock(schema, schema.defaultTextBlock, {}, tr.doc.blocks[index].indent);
  tr.step(insertBlocksStep(descendantsEnd(tr.doc, index), [paragraph]));
  tr.setSelection(startOf(tr.doc, schema, paragraph.id));
}

function enterAt(tr: Transaction, schema: Schema, kinds: RegionKinds, pos: Pos): void {
  const block = blockById(tr.doc, pos.block)!;
  const keys = orderedKeys(block);
  const region = regionOf(kinds, block, pos.region);
  if (region?.repeat) {
    const entries = entryKeys(block, region);
    const at = entries.indexOf(pos.region);
    const inlines = entries.map((key) => block.regions[key]);
    if (at === entries.length - 1 && inlineLength(inlines[at]) === 0 && entries.length > region.min) {
      tr.step(replaceBlockStep(withEntries(block, region, inlines.slice(0, -1))));
      goForward(tr, schema, pos, keys);
      return;
    }
    if (at >= 0 && entries.length < region.max) {
      const inline = inlines[at];
      const split = [sliceInline(inline, 0, pos.offset), sliceInline(inline, pos.offset, inlineLength(inline))];
      inlines.splice(at, 1, ...split);
      tr.step(replaceBlockStep(withEntries(block, region, inlines)));
      tr.setSelection(caretAt(block.id, regionKey(region, at + 1), 0));
      return;
    }
  }
  goForward(tr, schema, pos, keys);
}

/** Enter adds the next entry of a repeated region, else goes to the next region, and from the last one leaves the block. */
const enter =
  (kinds: RegionKinds): Command =>
  (state, dispatch) => {
    const caret = regionCaret(state, kinds);
    const { selection } = state;
    if (caret === null || selection?.kind !== 'text' || selection.anchor.block !== caret.block.id) return false;
    const tr = new Transaction(state);
    const { from, to } = orderedRange(state.doc, selection.anchor, selection.head);
    const pos = isCollapsed(selection) ? caret.head : deleteRange(tr, state.schema, from, to);
    enterAt(tr, state.schema, kinds, pos);
    dispatch?.(tr);
    return true;
  };

// Backspace at the start of an empty entry above the fewest removes it and goes to the end of the region before.
const removeEmptyEntry =
  (kinds: RegionKinds): Command =>
  (state, dispatch) => {
    const caret = regionCaret(state, kinds);
    if (caret === null || !isCollapsed(state.selection) || !caret.region?.repeat) return false;
    const { block, head, keys, region } = caret;
    const entries = entryKeys(block, region);
    if (head.offset !== 0 || regionLength(block, head.region) !== 0 || entries.length <= region.min) return false;
    const at = entries.indexOf(head.region);
    const previous = keys[keys.indexOf(head.region) - 1];
    const inlines = entries.filter((key) => key !== head.region).map((key) => block.regions[key]);
    const tr = new Transaction(state).step(replaceBlockStep(withEntries(block, region, inlines)));
    const landing =
      previous === undefined
        ? caretAt(block.id, regionKey(region, at), 0)
        : caretAt(block.id, previous, regionLength(block, previous));
    dispatch?.(tr.setSelection(landing));
    return true;
  };

// A caret at the edge of a region has nothing to join across, so the key stops there rather than reaching the block.
const stopAtEdge =
  (kinds: RegionKinds, atEnd: boolean): Command =>
  (state) => {
    const caret = regionCaret(state, kinds);
    if (caret === null || !isCollapsed(state.selection)) return false;
    return caret.head.offset === (atEnd ? regionLength(caret.block, caret.head.region) : 0);
  };

// Tab goes to the end of the next or the previous region, and stays in the first or the last.
const tab =
  (kinds: RegionKinds, direction: -1 | 1): Command =>
  (state, dispatch) => {
    const caret = regionCaret(state, kinds);
    if (caret === null) return false;
    const { block, head, keys } = caret;
    const next = keys[keys.indexOf(head.region) + direction];
    if (next !== undefined)
      dispatch?.(new Transaction(state).setSelection(caretAt(block.id, next, regionLength(block, next))));
    return true;
  };

const firstThatApplies =
  (...commands: readonly Command[]): Command =>
  (state, dispatch) =>
    commands.some((command) => command(state, dispatch));

/** The keys of a caret in a block with declared regions, which run before the core ones and leave every other key to them. */
export function regionKeymap(kinds: RegionKinds): Readonly<Record<string, Command>> {
  return {
    Enter: enter(kinds),
    Backspace: firstThatApplies(removeEmptyEntry(kinds), stopAtEdge(kinds, false)),
    Delete: stopAtEdge(kinds, true),
    Tab: tab(kinds, 1),
    'Shift-Tab': tab(kinds, -1),
  };
}
