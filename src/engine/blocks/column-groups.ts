import type { EngineBlock } from '../model/types';

export const COLUMNS = 'COLUMNS';
export const COLUMN_BREAK = 'COLUMN_BREAK';
export const COLUMNS_END = 'COLUMNS_END';
export const MAX_COLUMNS = 3;

const MARKERS: ReadonlySet<string> = new Set([COLUMNS, COLUMN_BREAK, COLUMNS_END]);

/** A run of blocks drawn side by side: `columns` holds the [from, to) indexes of each column's blocks. */
export type ColumnGroup = {
  readonly start: number;
  readonly end: number;
  readonly widths: readonly number[];
  readonly columns: readonly (readonly [number, number])[];
};

export const isColumnMarker = (block: EngineBlock): boolean => MARKERS.has(block.type);

/** The width of each of `count` columns as a fraction of the row, from what a group stores. */
export function columnWidths(stored: unknown, count: number): number[] {
  const valid =
    Array.isArray(stored) &&
    stored.length === count &&
    stored.every((width) => typeof width === 'number' && Number.isFinite(width) && width > 0);
  if (!valid) return Array.from({ length: count }, () => 1 / count);
  const total = (stored as number[]).reduce((sum, width) => sum + width, 0);
  return (stored as number[]).map((width) => width / total);
}

type Open = { start: number; from: number; columns: [number, number][] };

// Read leniently, so that any order of markers a merge, an undo, a paste or a partial delete leaves still draws: a group
// is drawn only from its start marker to its end marker, a break past the last column stays in it, and a marker outside
// a whole group draws nothing, so its blocks stay in the flow.
export function columnGroups(blocks: readonly EngineBlock[]): ColumnGroup[] {
  const groups: ColumnGroup[] = [];
  let open: Open | null = null;
  for (const [at, block] of blocks.entries()) {
    if (block.type === COLUMNS) {
      open = { start: at, from: at + 1, columns: [] };
    } else if (open !== null && block.type === COLUMN_BREAK && open.columns.length < MAX_COLUMNS - 1) {
      open.columns.push([open.from, at]);
      open.from = at + 1;
    } else if (open !== null && block.type === COLUMNS_END) {
      const columns = [...open.columns, [open.from, at] as const];
      groups.push({ start: open.start, end: at + 1, widths: columnWidths(blocks[open.start].attrs.widths, columns.length), columns });
      open = null;
    }
  }
  return groups;
}

/** The range of blocks grown to take in the markers of each group whose blocks it covers all of. */
export function withWholeGroups(blocks: readonly EngineBlock[], range: { start: number; end: number }) {
  let { start, end } = range;
  for (const group of columnGroups(blocks)) {
    if (start > group.start + 1 || end < group.end - 1 || start >= group.end || end <= group.start) continue;
    start = Math.min(start, group.start);
    end = Math.max(end, group.end);
  }
  return { start, end };
}
