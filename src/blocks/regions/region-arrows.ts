import { textSelection, type Pos, type TextSelection } from '../../engine';
import { regionLength } from '../../engine/commands/block-helpers';
import { isCollapsed } from '../../engine/state/selection';
import { arrowAsWritten, inlineDirection } from '../../ui/direction';
import type { ViewController } from '../../view';
import { dispatchSelection } from '../../view/controller/dispatch-selection';
import { posToDom } from '../../view/controller/dom-selection';
import { caretInHost } from '../../view/navigation/caret-in-host';
import { caretClientRect, isOnFirstLine, isOnLastLine, lineEdgeRect } from '../../view/navigation/line-edges';
import { regionCaret, type RegionCaret, type RegionKinds } from './region-caret';

const HORIZONTAL: Readonly<Record<string, -1 | 1>> = {
  ArrowLeft: -1,
  ArrowRight: 1,
};
const VERTICAL: Readonly<Record<string, -1 | 1>> = {
  ArrowUp: -1,
  ArrowDown: 1,
};

const edgeOf = ({ block }: RegionCaret, region: string, atEnd: boolean): Pos => ({
  block: block.id,
  region,
  offset: atEnd ? regionLength(block, region) : 0,
});

function moveTo(controller: ViewController, selection: TextSelection, pos: Pos, extend: boolean): true {
  dispatchSelection(controller, extend ? textSelection(selection.anchor, pos) : textSelection(pos));
  return true;
}

// The caret at the goal column on the first or the last line of a region, as the view's own vertical moves land.
function atGoal(controller: ViewController, blockId: string, region: string, direction: -1 | 1): Pos | null {
  const host = controller.registry.get(blockId, region);
  const line = host && lineEdgeRect(host, direction < 0);
  const { goalX } = controller;
  if (!host || !line || goalX === null) return null;
  const at = { block: blockId, region };
  return caretInHost(controller.registry, host, host.getBoundingClientRect(), at, goalX, line.top + line.height / 2);
}

function horizontally(
  controller: ViewController,
  caret: RegionCaret,
  selection: TextSelection,
  direction: -1 | 1,
  extend: boolean,
): boolean {
  const { head, keys, block } = caret;
  if (!extend && !isCollapsed(selection)) return false;
  if (direction < 0 ? head.offset > 0 : head.offset < regionLength(block, head.region)) return false;
  const next = keys[keys.indexOf(head.region) + direction];
  if (next === undefined) return false;
  controller.goalX = null;
  return moveTo(controller, selection, edgeOf(caret, next, direction < 0), extend);
}

function vertically(
  controller: ViewController,
  caret: RegionCaret,
  selection: TextSelection,
  direction: -1 | 1,
  extend: boolean,
): boolean {
  const { head, keys, block } = caret;
  const next = keys[keys.indexOf(head.region) + direction];
  if (next === undefined || (!extend && !isCollapsed(selection))) return false;
  const host = controller.registry.get(head.block, head.region);
  const point = posToDom(controller.registry, head);
  if (!host || !point) return false;
  const rect = caretClientRect(point);
  if (!(direction < 0 ? isOnFirstLine(host, point, rect) : isOnLastLine(host, point, rect))) return false;
  controller.goalX ??= rect?.left ?? null;
  return moveTo(
    controller,
    selection,
    atGoal(controller, block.id, next, direction) ?? edgeOf(caret, next, direction < 0),
    extend,
  );
}

/**
 * The arrows between the regions of a block: a horizontal one from the edge of a region to the next or the previous,
 * and a vertical one from its first or last line to the region above or below, at the same column of text. With Shift
 * they extend the selection there. From the first and the last region they are left to the view, which leaves the block.
 */
export function moveBetweenRegions(controller: ViewController, kinds: RegionKinds, event: KeyboardEvent): boolean {
  if (event.altKey || event.ctrlKey || event.metaKey) return false;
  const { state } = controller.editor;
  const caret = regionCaret(state, kinds);
  const { selection } = state;
  if (caret === null || selection?.kind !== 'text') return false;
  const key = controller.root === null ? event.key : arrowAsWritten(event.key, inlineDirection(controller.root));
  if (Object.hasOwn(HORIZONTAL, key))
    return horizontally(controller, caret, selection, HORIZONTAL[key], event.shiftKey);
  if (Object.hasOwn(VERTICAL, key)) return vertically(controller, caret, selection, VERTICAL[key], event.shiftKey);
  return false;
}
