import { describe, expect, it } from 'vitest';
import { buildState } from '../engine/test-support/build-state';
import { dragLanes, laneAt, type Box, type DrawnCandidate } from './drag-lanes';

const marker = (type: string, data: Record<string, unknown> = {}) => ({ id: '', type, data });

// before, then two columns of 100 px side by side from y 30 to 90, then after.
const state = buildState(['before', marker('COLUMNS'), 'a1', 'a2', marker('COLUMN_BREAK'), 'b1', marker('COLUMNS_END'), 'after']);
const { doc } = state;
const id = (index: number) => doc.blocks[index].id;

function setUp(rtl = false) {
  const root = document.createElement('div');
  const row = root.appendChild(document.createElement('div'));
  row.dataset.quoinColumns = id(1);
  const boxes = new Map<Element, Box>([[row, { left: 0, right: 220, top: 30, bottom: 90 }]]);
  const [first, second] = rtl ? [120, 0] : [0, 120];
  for (const left of [first, second]) {
    const column = row.appendChild(document.createElement('div'));
    column.dataset.quoinColumn = '';
    boxes.set(column, { left, right: left + 100, top: 30, bottom: 90 });
  }
  const at = (index: number, top: number, left: number, width = 100): DrawnCandidate => ({
    id: id(index),
    top,
    bottom: top + 20,
    start: rtl ? left + width : left,
    end: rtl ? left : left + width,
    indent: 0,
    dragged: false,
    hidesNested: false,
  });
  const drawn = [at(0, 0, 0, 220), at(2, 30, first), at(3, 60, first), at(5, 30, second), at(7, 100, 0, 220)];
  return { root, boxOf: (element: Element) => boxes.get(element)!, drawn };
}

function lanesOf(moved: number[], rtl = false) {
  const { root, boxOf, drawn } = setUp(rtl);
  const movedIds = new Set(moved.map(id));
  const rest = doc.blocks.filter((block) => !movedIds.has(block.id));
  const restIndex = new Map(rest.map((block, index) => [block.id, index]));
  const marked = drawn.map((block) => ({ ...block, dragged: movedIds.has(block.id) }));
  return dragLanes({ doc, root, drawn: marked, moved: movedIds, restIndex, restLength: rest.length, boxOf, rtl });
}

describe('dragLanes', () => {
  it('draws a group of columns as one block of the flow, and each column as a lane of its own', () => {
    const [flow, left, right] = lanesOf([0]);
    expect(flow.blocks.map((block) => block.id)).toEqual([id(0), id(1), id(7)]);
    expect(left.blocks.map((block) => block.id)).toEqual([id(2), id(3)]);
    expect(right.blocks.map((block) => block.id)).toEqual([id(5)]);
    expect(right.origin).toEqual({ top: 30, start: 120, indent: 0 });
  });

  it('drops after the last block of a column before the marker that ends it, so the block stays in the column', () => {
    const [, left, right] = lanesOf([0]);
    expect(left.toIndex(2)).toBe(3);
    expect(right.toIndex(1)).toBe(5);
    expect(right.toIndex(0)).toBe(4);
  });

  it('drops before or after the whole group in the flow', () => {
    const [flow] = lanesOf([0]);
    expect(flow.toIndex(0)).toBe(0);
    expect(flow.toIndex(1)).toBe(6);
    expect(flow.toIndex(2)).toBe(7);
  });

  it('offers no column of a group being dragged', () => {
    expect(lanesOf([1, 2, 3, 4, 5, 6])).toHaveLength(1);
  });
});

describe('laneAt', () => {
  it('picks the column nearest the pointer inside the row, and the flow outside it', () => {
    const lanes = lanesOf([0]);
    expect(laneAt(lanes, 50, 40)).toBe(lanes[1]);
    expect(laneAt(lanes, 150, 80)).toBe(lanes[2]);
    expect(laneAt(lanes, 112, 60)).toBe(lanes[2]);
    expect(laneAt(lanes, 150, 10)).toBe(lanes[0]);
    expect(laneAt(lanes, 150, 120)).toBe(lanes[0]);
  });

  it('finds the first column on the right of a right-to-left page', () => {
    const lanes = lanesOf([0], true);
    expect(laneAt(lanes, 170, 40)).toBe(lanes[1]);
    expect(lanes[1].origin?.start).toBe(220);
  });
});
