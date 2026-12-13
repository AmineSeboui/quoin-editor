import { PAGE_START } from './page-plugin';

/**
 * Marks each row of columns that starts a page with that page, as the page decorations mark a block's shell: a group of
 * columns is drawn as a row, which no decoration reaches.
 */
export function markRowStarts(root: HTMLElement, starts: ReadonlyMap<string, number>): void {
  for (const row of root.querySelectorAll<HTMLElement>(':scope > [data-quoin-columns]')) {
    const page = starts.get(row.dataset.quoinColumns ?? '');
    if (page === undefined) row.removeAttribute(PAGE_START);
    else row.setAttribute(PAGE_START, String(page));
  }
}
