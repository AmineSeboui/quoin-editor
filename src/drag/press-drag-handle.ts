import { handleTargets } from '../canvas/block-targets';
import type { CanvasUiStore } from '../canvas/ui-store';
import { moveBlocksTo } from '../engine/commands/move-blocks-to';
import type { ViewController } from '../view';
import { listen } from '../view/dom/listen';
import { createAutoScroll } from '../view/selection/auto-scroll';
import { measureDrag, rootOrigin, spanBetween, type DragLayout } from './drag-layout';
import { laneAt, type DragLane } from './drag-lanes';
import type { DragOverlayHandle } from './DragOverlay';
import { computeDropTarget, type DropTarget } from './drop-target';

const DRAG_DISTANCE = 4;
const SCROLL_EDGE = 48;

export type HandlePress = {
  controller: ViewController;
  store: CanvasUiStore;
  overlay: DragOverlayHandle;
  blockId: string;
  handle: HTMLElement;
  pointerId: number;
  x: number;
  y: number;
  onDragStart(): void;
  onMoved(blockId: string): void;
};

type ActiveDrag = { ids: string[]; layout: DragLayout; lane: DragLane; target: DropTarget | null };

function draggedBlocks(controller: ViewController, blockId: string): string[] {
  const { state } = controller.editor;
  return state.doc.index.has(blockId) ? handleTargets(state, blockId) : [];
}

function followPress(press: HandlePress, root: HTMLElement, view: Window): () => void {
  const { controller, store, overlay, handle, pointerId } = press;
  const doc = view.document;
  const scroll = createAutoScroll(root, follow, SCROLL_EDGE);
  let pointer = { x: press.x, y: press.y };
  let active: ActiveDrag | null = null;
  let unsubscribe = () => {};
  let done = false;

  function begin(): void {
    const start = controller.editor.state.doc;
    const ids = draggedBlocks(controller, press.blockId);
    const layout = ids.length > 0 ? measureDrag(controller, root, ids) : null;
    if (layout === null) return finish();
    active = { ids, layout, lane: layout.lanes[0], target: null };
    handle.setPointerCapture(pointerId);
    overlay.show(layout.ghostShells, layout.ghost);
    unsubscribe = controller.editor.subscribe((state) => {
      if (state.doc !== start) finish();
    });
    press.onDragStart();
    follow();
  }

  function follow(): void {
    if (active === null) return;
    const { layout, ids } = active;
    const dx = pointer.x - press.x;
    const origin = rootOrigin(root);
    const pointerY = pointer.y - origin.y;
    const lane = laneAt(layout.lanes, pointer.x - origin.x, pointerY);
    const { indentStep, direction } = layout;
    const { blocks } = lane;
    const pointerX = layout.draggedStart + dx;
    const target = computeDropTarget({ pointerX, pointerY, blocks, indentStep, direction, origin: lane.origin });
    overlay.follow(dx, pointer.y - press.y);
    if (target === null) return;
    overlay.mark({ top: target.lineTop, ...spanBetween(target.lineStart, lane.end) });
    if (active.target?.indent !== target.indent) store.set({ drag: { blockIds: ids, targetIndent: target.indent } });
    active.lane = lane;
    active.target = target;
  }

  function finish(): void {
    if (done) return;
    done = true;
    unlistenDocument();
    unlistenScroll();
    unlistenBlur();
    unlistenKeys();
    scroll.stop();
    unsubscribe();
    if (active === null) return;
    active = null;
    if (handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId);
    overlay.hide();
    store.set({ drag: null });
  }

  function drop(): void {
    const dropped = active;
    finish();
    if (dropped === null || dropped.target === null || controller.readOnly) return;
    const { ids, lane, target } = dropped;
    if (!controller.run(moveBlocksTo(ids, lane.toIndex(target.index), target.indent))) return;
    controller.focus();
    press.onMoved(ids[0]);
  }

  function onPointerMove(event: PointerEvent): void {
    if (event.pointerId !== pointerId) return;
    if ((event.buttons & 1) === 0) return drop();
    pointer = { x: event.clientX, y: event.clientY };
    if (active === null && Math.hypot(pointer.x - press.x, pointer.y - press.y) < DRAG_DISTANCE) return;
    if (active === null) begin();
    else follow();
    if (active !== null) scroll.update(pointer.y);
  }

  function onPointerUp(event: PointerEvent): void {
    if (event.pointerId === pointerId) drop();
  }

  // Taken before the editor sees it, where Escape would select the block holding the caret.
  function onKeyDown(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || active === null) return;
    event.preventDefault();
    event.stopPropagation();
    finish();
  }

  const unlistenDocument = listen(doc, { pointermove: onPointerMove, pointerup: onPointerUp, pointercancel: finish });
  // Captured, since a scroll inside an element does not bubble: the wheel moves the blocks under a pointer held still.
  const unlistenScroll = listen(doc, { scroll: follow }, true);
  const unlistenBlur = listen(view, { blur: finish });
  const unlistenKeys = listen(view, { keydown: onKeyDown }, true);
  return finish;
}

/**
 * Follows a press on a drag handle. It stays a click until the pointer travels 4 px, then drags the handle's block, and
 * the blocks selected with it, to the drop line. Returns what cancels it.
 */
export function pressDragHandle(press: HandlePress): () => void {
  const root = press.controller.root;
  const view = press.handle.ownerDocument.defaultView;
  return root === null || view === null ? () => {} : followPress(press, root, view);
}
