import type { MeasuredBlock } from './paginate-blocks';
import { PAGE_START } from './page-plugin';

export const PAGE_BREAK = 'PAGE_BREAK';

/**
 * The blocks of a canvas as they would sit without pages, from where they sit with them: the margin a block that starts
 * a page was pushed down by is taken off it and every block after it.
 */
export function measuredBlocks(root: HTMLElement, top: number, splitBlocks: readonly string[]): MeasuredBlock[] {
  const style = root.ownerDocument.defaultView?.getComputedStyle;
  const blocks: MeasuredBlock[] = [];
  let pushed = 0;
  let previous = '';
  for (const shell of root.querySelectorAll<HTMLElement>(':scope > [data-quoin-block]')) {
    if (style && shell.hasAttribute(PAGE_START)) pushed += parseFloat(style(shell).marginTop) || 0;
    const type = shell.dataset.type ?? '';
    blocks.push({
      id: shell.dataset.blockId ?? '',
      top: shell.offsetTop - top - pushed,
      height: shell.offsetHeight,
      breakBefore: previous === PAGE_BREAK,
      splits: splitBlocks.includes(type),
    });
    previous = type;
  }
  return blocks;
}
