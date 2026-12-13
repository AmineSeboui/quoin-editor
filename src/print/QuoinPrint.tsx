import { createElement, type CSSProperties, type ReactNode } from 'react';
import { documentNodes } from '../engine/render/document-nodes';
import type { HtmlElement } from '../engine/render/html-node';
import { pageGeometry, pageRule, type PageGeometry, type PageMargin, type PageSize } from '../page/page-geometry';
import type { PageSlot } from '../page/page-slot';
import { reactNodes } from '../view-static/html-to-react';
import type { QuoinViewProps } from '../view-static/QuoinView';
import { printRenderer } from './print-renderer';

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
  /** The block types that may break across two pages, such as a long `CODE` or `TABLE`; every other block moves whole. */
  splitBlocks?: readonly string[];
};

const pt = (points: number) => `${points}pt`;

function band(kind: 'header' | 'footer', slot: PageSlot | undefined, { height, margin }: PageGeometry) {
  if (!slot) return null;
  const pages = slot.pages ?? 'every';
  const style: CSSProperties = {
    height: pt(kind === 'header' ? margin.top : margin.bottom),
    paddingLeft: pt(margin.left),
    paddingRight: pt(margin.right),
  };
  if (kind === 'footer' && pages === 'first') style.top = pt(height - margin.bottom);
  return (
    <div className={`quoin-print-${kind}`} data-pages={pages} style={style}>
      {slot.content}
    </div>
  );
}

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
  const nodes = documentNodes(blocks, options, printRenderer({ blockTypes, highlight }, splitBlocks, slots));
  return (
    <div
      className={className ? `quoin-print ${className}` : 'quoin-print'}
      dir={dir}
      data-page={pageSize ?? 'a4'}
      style={{ width: pt(geometry.width) }}
    >
      <style dangerouslySetInnerHTML={{ __html: `${pageRule(geometry)}@media print{body{margin:0}}` }} />
      {band('header', header, geometry)}
      <table className="quoin-print-sheet" role="presentation">
        <thead aria-hidden="true">{spacer(geometry.margin.top)}</thead>
        <tfoot aria-hidden="true">{spacer(geometry.margin.bottom)}</tfoot>
        <tbody>
          <tr>
            <td style={{ paddingLeft: pt(geometry.margin.left), paddingRight: pt(geometry.margin.right) }}>
              {createElement('div', { className: 'quoin-view' }, ...reactNodes(nodes, slots))}
            </td>
          </tr>
        </tbody>
      </table>
      {band('footer', footer, geometry)}
    </div>
  );
}
