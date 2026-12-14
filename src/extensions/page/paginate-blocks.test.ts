import { describe, expect, it } from 'vitest';
import { paginateBlocks, type MeasuredBlock } from './paginate-blocks';

const sheet = { pitch: 1000, content: 800 };

const block = (id: string, top: number, height: number, extra: Partial<MeasuredBlock> = {}): MeasuredBlock => ({
  id,
  top,
  height,
  breakBefore: false,
  splits: false,
  ...extra,
});

describe('paginateBlocks', () => {
  it('keeps every block on the first page while they fit', () => {
    expect(paginateBlocks([block('a', 0, 400), block('b', 400, 400)], sheet)).toEqual({
      starts: [],
      pages: 1,
      placed: new Map([
        ['a', { page: 0, y: 0 }],
        ['b', { page: 0, y: 400 }],
      ]),
    });
  });

  it('moves a block that would cross the foot of its page to the top of the next, and the blocks after it with it', () => {
    const layout = paginateBlocks([block('a', 0, 500), block('b', 500, 400), block('c', 900, 100)], sheet);
    expect(layout.starts).toEqual([{ id: 'b', page: 1, shift: 500 }]);
    expect(layout.placed.get('c')).toEqual({ page: 1, y: 400 });
    expect(layout.pages).toBe(2);
  });

  it('moves a group of columns whole, and places the blocks in it on its page, level with where they sit in it', () => {
    const inner = [
      { id: 'b', offset: 0 },
      { id: 'c', offset: 130 },
    ];
    const layout = paginateBlocks([block('a', 0, 600), block('g', 600, 300, { inner })], sheet);
    expect(layout.starts).toEqual([{ id: 'g', page: 1, shift: 400 }]);
    expect(layout.placed.get('b')).toEqual({ page: 1, y: 0 });
    expect(layout.placed.get('c')).toEqual({ page: 1, y: 130 });
  });

  it('starts a new page after a page break, though the block would fit', () => {
    const layout = paginateBlocks([block('a', 0, 100), block('break', 100, 20), block('b', 120, 100, { breakBefore: true })], sheet);
    expect(layout.starts).toEqual([{ id: 'b', page: 1, shift: 880 }]);
    expect(layout.pages).toBe(2);
  });

  it('lets a block that may split run on over the foot of its page, and goes on where it ends', () => {
    const layout = paginateBlocks([block('a', 0, 500), block('code', 500, 700, { splits: true }), block('d', 1200, 100)], sheet);
    expect(layout.starts).toEqual([]);
    expect(layout.placed.get('d')).toEqual({ page: 1, y: 200 });
    expect(layout.pages).toBe(2);
  });

  it('leaves a block taller than a page where it starts a page, and moves the next one on', () => {
    const first = paginateBlocks([block('big', 0, 900), block('b', 900, 50)], sheet);
    expect(first.starts).toEqual([{ id: 'b', page: 1, shift: 100 }]);
    const later = paginateBlocks([block('a', 0, 100), block('big', 100, 900), block('c', 1000, 50)], sheet);
    expect(later.starts).toEqual([
      { id: 'big', page: 1, shift: 900 },
      { id: 'c', page: 2, shift: 100 },
    ]);
    expect(later.pages).toBe(3);
  });

  it('leaves a block where it is when it already starts on the text of a later page', () => {
    const layout = paginateBlocks([block('big', 0, 990), block('b', 1010, 50)], sheet);
    expect(layout.starts).toEqual([]);
    expect(layout.placed.get('b')).toEqual({ page: 1, y: 10 });
  });

  it('pushes a block down by whole pixels, so measuring it again finds the same pages', () => {
    const layout = paginateBlocks([block('a', 0, 500), block('b', 500, 500)], { pitch: 1146.52, content: 930.52 });
    expect(layout.starts).toEqual([{ id: 'b', page: 1, shift: 647 }]);
  });

  it('counts one page for an empty document', () => {
    expect(paginateBlocks([], sheet).pages).toBe(1);
  });
});
