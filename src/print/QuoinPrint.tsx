import { createElement, type ReactNode } from 'react';
import { documentNodes } from '../engine/render/document-nodes';
import type { HtmlElement } from '../engine/render/html-node';
import { PageBand } from '../page/page-band';
import { pageGeometry, pageRule, type PageMargin, type PageSize } from '../page/page-geometry';
import type { PageSlot } from '../page/page-slot';
import { reactNodes } from '../view-static/html-to-react';
import type { QuoinViewProps } from '../view-static/QuoinView';
import { printedRows, printRenderer } from './print-renderer';

export type QuoinPrintProps = QuoinViewProps & {
  /** The paper, A4 by default, as `toPdf` takes it. */
  pageSize?: PageSize;
  /** In points, an inch on every side by default, as `toPdf` takes it. */
  margin?: PageMargin;
  /** Drawn in the top margin. */
  header?: PageSlot;
  /** Drawn in the bottom margin. */
  footer?: PageSlot;
  /** The direction of the document, inherited by default. */
  dir?: 'ltr' | 'rtl';
  /**
   * The block types that may break across two pages, such as a long `CODE` or `TABLE`, and `COLUMNS` for a group of
   * columns; every other block, and every other group, moves whole.
   */
  splitBlocks?: readonly string[];
};

const pt = (points: number) => `${points}pt`;

const spacer = (height: number) => (
  <tr>
    <td style={{ height: pt(height) }} />
  </tr>
);

/**
 * A document laid out on paper for the browser to print, as `window.print()` or a headless browser's PDF export does:
 * the page size and margins, a header and footer on each page, and the text shaped, set right to left and its math
 * drawn by the browser. It sets the size of every printed page and drops the margin of the body when printing, so
 * print it on a page of its own. Like QuoinView it uses no hook, so it renders on a server.
 */
export function QuoinPrint({
  blocks,
  blockTypes,
  highlight,
  className,
  pageSize,
  margin,
  header,
  footer,
  dir,
  splitBlocks = [],
  ...options
}: QuoinPrintProps) {
  const geometry = pageGeometry(pageSize, margin);
  const slots = new Map<HtmlElement, ReactNode>();
  const nodes = printedRows(documentNodes(blocks, options, printRenderer({ blockTypes, highlight }, splitBlocks, slots)), splitBlocks);
  return (
    <div
      className={className ? `quoin-print ${className}` : 'quoin-print'}
      dir={dir}
      data-page={pageSize ?? 'a4'}
      style={{ width: pt(geometry.width) }}
    >
      <style dangerouslySetInnerHTML={{ __html: `${pageRule(geometry)}@media print{body{margin:0}}` }} />
      <PageBand kind="header" slot={header} geometry={geometry} />
      <table className="quoin-print-sheet" role="presentation">
        <thead aria-hidden="true">{spacer(geometry.margin.top)}</thead>
        <tfoot aria-hidden="true">{spacer(geometry.margin.bottom)}</tfoot>
        <tbody>
          <tr>
            <td
              // physical: a sheet of paper has a left and a right margin whichever way its lines run.
              style={{ paddingLeft: pt(geometry.margin.left), paddingRight: pt(geometry.margin.right) }}
            >
              {createElement('div', { className: 'quoin-view' }, ...reactNodes(nodes, slots))}
            </td>
          </tr>
        </tbody>
      </table>
      <PageBand kind="footer" slot={footer} geometry={geometry} />
    </div>
  );
}
