import { COLUMNS } from '../../engine/blocks/column-groups';
import type { MeasuredBlock } from './paginate-blocks';
import { PAGE_START } from './page-plugin';

export const PAGE_BREAK = 'PAGE_BREAK';

/** What a canvas lays out one under the other: its block shells, and the row each group of columns is drawn in. */
export const LAID_OUT = ':scope > [data-quoin-block], :scope > [data-quoin-columns]';

const inside = (row: HTMLElement) =>
  [...row.querySelectorAll<HTMLElement>('[data-quoin-block]')].map((shell) => ({
    id: shell.dataset.blockId ?? '',
    offset: shell.offsetTop - row.offsetTop,
  }));

/**
 * The blocks of a canvas as they would sit without pages, from where they sit with them: the margin a block that starts
 * a page was pushed down by is taken off it and every block after it. A group of columns is one block, its row.
 */
export function measuredBlocks(root: HTMLElement, top: number, splitBlocks: readonly string[]): MeasuredBlock[] {
  const view = root.ownerDocument.defaultView;
  const blocks: MeasuredBlock[] = [];
  let pushed = 0;
  let previous = '';
  for (const laid of root.querySelectorAll<HTMLElement>(LAID_OUT)) {
    if (view && laid.hasAttribute(PAGE_START)) pushed += parseFloat(view.getComputedStyle(laid).marginTop) || 0;
    const row = laid.dataset.quoinColumns;
    const type = row === undefined ? (laid.dataset.type ?? '') : COLUMNS;
    blocks.push({
      id: row ?? laid.dataset.blockId ?? '',
      top: laid.offsetTop - top - pushed,
      height: laid.offsetHeight,
      breakBefore: previous === PAGE_BREAK,
      splits: splitBlocks.includes(type),
      ...(row === undefined ? {} : { inner: inside(laid) }),
    });
    previous = type;
  }
  return blocks;
}
