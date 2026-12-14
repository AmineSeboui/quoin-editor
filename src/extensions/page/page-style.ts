import { pageRule, PX_PER_PT, type PageGeometry } from '../../page/page-geometry';
import type { PageLayout, SheetSize } from './paginate-blocks';
import { PAGE_START } from './page-plugin';

/** The space between two pages on screen, in pixels. */
export const SHEET_GAP = 24;

/** The paper and its margins in pixels. */
export type Paper = { width: number; height: number; top: number; right: number; bottom: number; left: number };

const pixels = (points: number) => Math.round(points * PX_PER_PT * 100) / 100;

export const paperOf = ({ width, height, margin }: PageGeometry): Paper => ({
  width: pixels(width),
  height: pixels(height),
  top: pixels(margin.top),
  right: pixels(margin.right),
  bottom: pixels(margin.bottom),
  left: pixels(margin.left),
});

export const sheetSize = (paper: Paper): SheetSize => ({
  pitch: paper.height + SHEET_GAP,
  content: paper.height - paper.top - paper.bottom,
});

/**
 * The style of a canvas in pages: as wide as the paper, its text inside the margins, each block that starts a page
 * pushed down to that page's text, and printed with a break before each such block, so the printed pages are these.
 */
export function pageCss(scope: string, geometry: PageGeometry, { starts, pages }: PageLayout): string {
  const paper = paperOf(geometry);
  const root = `.quoin-editor[data-quoin-page="${scope}"]`;
  const height = pages * (paper.height + SHEET_GAP) - SHEET_GAP;
  return [
    `${root}{box-sizing:border-box;width:${paper.width}px;padding:${paper.top}px ${paper.right}px 0 ${paper.left}px;`,
    `min-height:${height}px;isolation:isolate}`,
    ...starts.map(({ page, shift }) => `${root}>[${PAGE_START}="${page}"]{margin-block-start:${shift}px}`),
    pageRule(geometry),
    `@media print{body{margin:0}${root}{min-height:0}${root}>[${PAGE_START}]{break-before:page;margin-block-start:${paper.top}px}}`,
  ].join('');
}
