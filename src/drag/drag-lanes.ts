import { columnGroups } from '../engine/blocks/column-groups';
import type { EngineDoc } from '../engine';
import type { DropCandidate } from './drop-target';

export type Box = { left: number; right: number; top: number; bottom: number };

/** A drawn block, with `end` the x its box reaches on the side its lines end. */
export type DrawnCandidate = DropCandidate & { end: number };

/**
 * A run of blocks a drop lands among: the document's own flow, where a group of columns counts as one block, or one
 * column. `toIndex` is the index among the blocks that stay that a drop in a gap between the lane's blocks moves to.
 */
export type DragLane = {
  readonly blocks: readonly DropCandidate[];
  /** The x the lane reaches on the side its lines end, where the drop line ends. */
  readonly end: number;
  /** Set for a column: where a drop lands when none of its blocks stays, and the indent its blocks start at. */
  readonly origin?: { top: number; start: number; indent: number };
  /** Set for a column: its own box, and the box of the row of columns it is drawn in. */
  readonly box?: Box;
  readonly row?: Box;
  toIndex(gap: number): number;
};

export type LaneInput = {
  doc: EngineDoc;
  root: HTMLElement;
  /** The drawn blocks, in document order. */
  drawn: readonly DrawnCandidate[];
  moved: ReadonlySet<string>;
  /** The index of each block that stays among them. */
  restIndex: ReadonlyMap<string, number>;
  restLength: number;
  /** An element's box relative to the root's padding box. */
  boxOf(element: Element): Box;
  rtl: boolean;
};

const edges = (box: Box, rtl: boolean) => (rtl ? { start: box.right, end: box.left } : { start: box.left, end: box.right });

const furthest = (blocks: readonly DrawnCandidate[], rtl: boolean) =>
  blocks.reduce((end, block) => (rtl ? Math.min(end, block.end) : Math.max(end, block.end)), blocks[0]?.end ?? 0);

// A gap before a block that stays drops before it; the gap after the last drops before `closer`.
const gapsBefore = (blocks: readonly DropCandidate[], restIndex: ReadonlyMap<string, number>, closer: number) => {
  const staying = blocks.filter((block) => !block.dragged);
  return (gap: number) => (gap < staying.length ? (restIndex.get(staying[gap].id) ?? closer) : closer);
};

/** The lanes of a drag: the document's flow first, then each column of the groups drawn that are not being dragged. */
export function dragLanes({ doc, root, drawn, moved, restIndex, restLength, boxOf, rtl }: LaneInput): DragLane[] {
  const indexOf = (block: DropCandidate) => doc.index.get(block.id) ?? -1;
  let flow = [...drawn];
  const columns: DragLane[] = [];
  for (const { start, end, columns: spans } of columnGroups(doc.blocks)) {
    const { id, indent } = doc.blocks[start];
    const element = root.querySelector(`[data-quoin-columns="${CSS.escape(id)}"]`);
    const inside = (block: DropCandidate) => indexOf(block) > start && indexOf(block) < end;
    if (element === null) continue;
    const row = boxOf(element);
    const at = flow.findIndex((block) => indexOf(block) > start);
    const item = { id, ...row, ...edges(row, rtl), indent, dragged: moved.has(id), hidesNested: true };
    flow = [...flow.slice(0, at < 0 ? flow.length : at), item, ...flow.slice(at < 0 ? flow.length : at)].filter(
      (block) => !inside(block),
    );
    if (item.dragged) continue;
    const elements = Array.from(element.children).filter((child) => child.hasAttribute('data-quoin-column'));
    spans.forEach(([from, to], column) => {
      if (elements[column] === undefined) return;
      const box = boxOf(elements[column]);
      const blocks = drawn.filter((block) => indexOf(block) >= from && indexOf(block) < to);
      const closer = restIndex.get(doc.blocks[to].id) ?? restLength;
      const { start: origin, end: reach } = edges(box, rtl);
      columns.push({
        blocks,
        end: reach,
        origin: { top: box.top, start: origin, indent },
        box,
        row,
        toIndex: gapsBefore(blocks, restIndex, closer),
      });
    });
  }
  return [{ blocks: flow, end: furthest(flow, rtl), toIndex: gapsBefore(flow, restIndex, restLength) }, ...columns];
}

const distance = (box: Box, x: number, y: number) =>
  Math.hypot(Math.max(box.left - x, 0, x - box.right), Math.max(box.top - y, 0, y - box.bottom));

/** The lane a pointer drops into: inside a row of columns, the column nearest it, and otherwise the document's flow. */
export function laneAt(lanes: readonly DragLane[], x: number, y: number): DragLane {
  let nearest = lanes[0];
  let best = Infinity;
  for (const lane of lanes.slice(1)) {
    const { box, row } = lane;
    if (box === undefined || row === undefined || y < row.top || y > row.bottom) continue;
    const away = distance(box, x, y);
    if (away < best) [nearest, best] = [lane, away];
  }
  return nearest;
}
