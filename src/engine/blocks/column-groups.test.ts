import { describe, expect, it } from 'vitest';
import type { EngineBlock } from '../model/types';
import { para } from '../transform/step-fixtures';
import { columnGroups, columnWidths, isColumnMarker, withWholeGroups } from './column-groups';

const marker = (id: string, type: string, attrs: Record<string, unknown> = {}): EngineBlock => ({
  id,
  type,
  indent: 0,
  attrs,
  regions: {},
});
const start = (id = 's', widths?: number[]) => marker(id, 'COLUMNS', widths ? { widths } : {});
const cut = (id = 'b') => marker(id, 'COLUMN_BREAK');
const end = (id = 'e') => marker(id, 'COLUMNS_END');

describe('column groups', () => {
  it('reads two columns between the markers, with the blocks before and after left out', () => {
    const blocks = [para('p', 'before'), start('s', [0.25, 0.75]), para('a', 'A'), para('b', 'B'), cut(), para('c', 'C'), end(), para('q', 'after')];
    expect(columnGroups(blocks)).toEqual([{ start: 1, end: 7, widths: [0.25, 0.75], columns: [[2, 4], [5, 6]] }]);
  });

  it('reads three columns, and shares the width equally when none is stored', () => {
    const blocks = [start(), para('a', 'A'), cut('b1'), para('b', 'B'), cut('b2'), para('c', 'C'), end()];
    expect(columnGroups(blocks)).toEqual([{ start: 0, end: 7, widths: [1 / 3, 1 / 3, 1 / 3], columns: [[1, 2], [3, 4], [5, 6]] }]);
  });

  it('keeps a break past the third column in the last column', () => {
    const blocks = [start(), para('a', 'A'), cut('1'), para('b', 'B'), cut('2'), para('c', 'C'), cut('3'), para('d', 'D'), end()];
    expect(columnGroups(blocks)[0].columns).toEqual([[1, 2], [3, 4], [5, 8]]);
  });

  it('draws no group whose end marker is gone, so its blocks stay in the flow', () => {
    expect(columnGroups([start(), para('a', 'A'), cut(), para('c', 'C')])).toEqual([]);
  });

  it('drops a group that another starts inside before it ends', () => {
    const blocks = [start('s1'), para('a', 'A'), cut('b1'), para('b', 'B'), start('s2'), para('c', 'C'), cut('b2'), para('d', 'D'), end()];
    expect(columnGroups(blocks).map(({ start: at, end: to }) => [at, to])).toEqual([[4, 9]]);
  });

  it('ignores a break or an end outside any group', () => {
    expect(columnGroups([para('a', 'A'), cut(), para('b', 'B'), end()])).toEqual([]);
  });

  it('reads a group with no break as one column', () => {
    expect(columnGroups([start(), para('a', 'A'), end()])[0]).toMatchObject({ widths: [1], columns: [[1, 2]] });
  });

  it('knows the three markers', () => {
    expect([start(), cut(), end(), para('a', 'A')].map(isColumnMarker)).toEqual([true, true, true, false]);
  });
});

describe('column widths', () => {
  it('scales stored widths to add up to one', () => {
    expect(columnWidths([2, 1, 1], 3)).toEqual([0.5, 0.25, 0.25]);
  });

  it('shares the width equally when what is stored does not fit the columns', () => {
    expect(columnWidths([0.5, 0.5], 3)).toEqual([1 / 3, 1 / 3, 1 / 3]);
    expect(columnWidths([1, -1], 2)).toEqual([0.5, 0.5]);
    expect(columnWidths('wide', 2)).toEqual([0.5, 0.5]);
  });
});

describe('withWholeGroups', () => {
  const blocks = [para('p', 'P'), start(), para('a', 'A'), cut(), para('c', 'C'), end(), para('q', 'Q')];

  it('takes in the markers of a group whose blocks the range all covers', () => {
    expect(withWholeGroups(blocks, { start: 2, end: 5 })).toEqual({ start: 1, end: 6 });
    expect(withWholeGroups(blocks, { start: 0, end: 5 })).toEqual({ start: 0, end: 6 });
  });

  it('leaves a range inside one column, or one that misses the group, as it is', () => {
    expect(withWholeGroups(blocks, { start: 2, end: 3 })).toEqual({ start: 2, end: 3 });
    expect(withWholeGroups(blocks, { start: 6, end: 7 })).toEqual({ start: 6, end: 7 });
    expect(withWholeGroups(blocks, { start: 0, end: 1 })).toEqual({ start: 0, end: 1 });
  });
});
