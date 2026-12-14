import type { InlineDirection } from '../ui/direction';

export type DropTarget = { index: number; indent: number; lineTop: number; lineStart: number };

/**
 * A drawn block, with `start` the x where its indent is measured from, on the side its lines start, and `hidesNested`
 * set where what is nested in it is not drawn, as under a closed toggle.
 */
export type DropCandidate = {
  id: string;
  top: number;
  bottom: number;
  start: number;
  indent: number;
  dragged: boolean;
  hidesNested: boolean;
};

export type DropTargetInput = {
  pointerX: number;
  pointerY: number;
  blocks: readonly DropCandidate[];
  indentStep: number;
  direction: InlineDirection;
  /** Where a drop lands in a lane, such as a column, when none of its blocks stays, and the indent its blocks start at. */
  origin?: { top: number; start: number; indent: number };
};

function gapY(blocks: readonly DropCandidate[], gap: number): number {
  if (gap === 0) return blocks[0].top;
  if (gap === blocks.length) return blocks[gap - 1].bottom;
  return (blocks[gap - 1].bottom + blocks[gap].top) / 2;
}

function nearestGap(blocks: readonly DropCandidate[], pointerY: number): number {
  let nearest = 0;
  for (let gap = 1; gap <= blocks.length; gap++) {
    if (Math.abs(gapY(blocks, gap) - pointerY) < Math.abs(gapY(blocks, nearest) - pointerY)) nearest = gap;
  }
  return nearest;
}

/**
 * The gap among the blocks not being dragged that a drop at the pointer lands in, and the indent it takes there: one
 * level for every step the pointer is past the start of the block above, rightwards or, on right-to-left lines, leftwards.
 * A drop never nests where it would not be drawn. Null when no block is drawn.
 */
export function computeDropTarget(input: DropTargetInput): DropTarget | null {
  const { pointerX, pointerY, blocks, indentStep, direction, origin } = input;
  const shallowest = origin?.indent ?? 0;
  const staying = blocks.filter((block) => !block.dragged);
  if (staying.length === 0 && origin !== undefined) {
    return { index: 0, indent: shallowest, lineTop: origin.top, lineStart: origin.start };
  }
  if (blocks.length === 0) return null;
  if (staying.length === 0) return { index: 0, indent: 0, lineTop: blocks[0].top, lineStart: blocks[0].start };
  const index = nearestGap(staying, pointerY);
  const lineTop = gapY(staying, index);
  if (index === 0) return { index, indent: shallowest, lineTop, lineStart: staying[0].start };
  const above = staying[index - 1];
  const step = direction === 'rtl' ? -indentStep : indentStep;
  const deepest = above.hidesNested ? above.indent : above.indent + 1;
  const indent = Math.min(Math.max(Math.round((pointerX - above.start) / step), shallowest), deepest);
  return { index, indent, lineTop, lineStart: above.start + (indent - shallowest) * step };
}
