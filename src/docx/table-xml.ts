import { str } from '../engine/blocks/data-fields';
import type { EngineBlock } from '../engine/model/types';
import { tableCells } from '../engine/render/table-cells';
import { type DocxContext, TWIPS_PER_PIXEL } from './docx-context';
import { calloutFill } from '../export/callout-fill';
import { indentOf, paragraphXml } from './paragraph-xml';
import { runsXml, textRunXml } from './runs-xml';
import { xmlElement } from './xml';

export const NO_BORDERS = xmlElement(
  'w:tblBorders',
  {},
  ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((side) => xmlElement(`w:${side}`, { 'w:val': 'nil' })).join(''),
);

type Shell = { readonly ctx: DocxContext; readonly bidiVisual?: boolean; readonly cols: number; readonly indent: number; readonly style?: string; readonly rows: readonly string[] };

// A deep indent in a narrow column takes at most the room there is, so no width goes below zero.
function tableShell({ ctx, bidiVisual = ctx.rtl, cols, indent, style, rows }: Shell): string {
  const room = Math.round(ctx.width * TWIPS_PER_PIXEL);
  const inset = Math.min(indentOf(indent), room);
  const width = Math.max(0, Math.floor((room - inset) / cols));
  const props =
    (style ? xmlElement('w:tblStyle', { 'w:val': style }) : '') +
    (bidiVisual ? xmlElement('w:bidiVisual') : '') +
    xmlElement('w:tblW', { 'w:w': width * cols, 'w:type': 'dxa' }) +
    (indent > 0 ? xmlElement('w:tblInd', { 'w:w': inset, 'w:type': 'dxa' }) : '') +
    (style ? '' : NO_BORDERS);
  const grid = Array.from({ length: cols }, () => xmlElement('w:gridCol', { 'w:w': width })).join('');
  return xmlElement('w:tbl', {}, xmlElement('w:tblPr', {}, props) + xmlElement('w:tblGrid', {}, grid) + rows.join(''));
}

const cellXml = (inner: string, cellProps = '') =>
  xmlElement('w:tc', {}, (cellProps && xmlElement('w:tcPr', {}, cellProps)) + inner);

/** A table, its first row repeated as a header on each page when the block has one. */
export function tableXml(block: EngineBlock, ctx: DocxContext): string {
  const rows = tableCells(block);
  const cols = rows[0]?.length ?? 0;
  if (rows.length === 0 || cols === 0) return '';
  const aligns: unknown[] = Array.isArray(block.attrs.align) ? block.attrs.align : [];
  const headed = block.attrs.header !== false;
  const rowXml = (cells: (typeof rows)[number], header: boolean) => {
    const base = header ? { bold: true } : {};
    const written = cells.map((cell, col) => cellXml(paragraphXml({ align: aligns[col], inheritsRtl: ctx.rtl }, runsXml(cell, ctx, base))));
    return xmlElement('w:tr', {}, (header ? '<w:trPr><w:tblHeader/></w:trPr>' : '') + written.join(''));
  };
  const written = rows.map((cells, row) => rowXml(cells, headed && row === 0));
  return tableShell({ ctx, cols, indent: block.indent, style: 'TableGrid', rows: written });
}

/** A callout as one shaded cell holding its icon and body. */
export function calloutXml(block: EngineBlock, ctx: DocxContext): string {
  const icon = str(block.attrs.icon);
  const fill = calloutFill(block.attrs.tone);
  const shade = xmlElement('w:shd', { 'w:val': 'clear', 'w:color': 'auto', 'w:fill': fill });
  const body = paragraphXml({}, (icon === '' ? '' : textRunXml(`${icon} `, ctx)) + runsXml(block.regions.body, ctx));
  return tableShell({ ctx, cols: 1, indent: block.indent, rows: [xmlElement('w:tr', {}, cellXml(body, shade))] });
}
