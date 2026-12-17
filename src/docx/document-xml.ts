import type { EngineBlock } from '../engine/model/types';
import { type Entry, type Group, groupBlocks } from '../engine/render/block-groups';
import { blockXml } from './block-xml';
import { columnsXml } from './columns-xml';
import type { DocxContext } from './docx-context';
import type { DocxOptions } from './docx-options';
import { gapXml } from './gap-xml';
import { XML_DECLARATION, xmlElement } from './xml';

const NAMESPACES = {
  'xmlns:w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
  'xmlns:r': 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  'xmlns:wp': 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing',
};

const MATH_NAMESPACE = { 'xmlns:m': 'http://schemas.openxmlformats.org/officeDocument/2006/math' };

const sectionXml = ({ page, rtl }: DocxContext) =>
  xmlElement(
    'w:sectPr',
    {},
    xmlElement('w:pgSz', { 'w:w': page.width, 'w:h': page.height }) +
      xmlElement('w:pgMar', {
        'w:top': page.margins.top,
        'w:right': page.margins.right,
        'w:bottom': page.margins.bottom,
        'w:left': page.margins.left,
        'w:header': 708,
        'w:footer': 708,
        'w:gutter': 0,
      }) +
      (rtl ? '<w:bidi/>' : ''),
  );

const LEVELS = 9;

function entryXml({ block, children }: Entry, ctx: DocxContext, numId?: number): string {
  return blockXml(block, ctx, numId) + groupsXml(children, ctx);
}

function groupXml(group: Group, ctx: DocxContext): string {
  if (group.kind === 'single') return entryXml(group.entry, ctx);
  if (group.kind === 'quote') return group.items.map((entry) => entryXml(entry, ctx)).join('');
  const first = group.items[0].block;
  const start = first.attrs.start;
  const numId =
    group.list === 'task'
      ? undefined
      : ctx.list(group.list === 'ordered', Math.min(first.indent, LEVELS - 1), Number.isInteger(start) ? Number(start) : 1);
  return group.items.map((entry) => entryXml(entry, ctx, numId)).join('');
}

const groupsXml = (groups: readonly Group[], ctx: DocxContext): string => groups.map((group) => groupXml(group, ctx)).join('');

const gapOf = (points: number | undefined): string =>
  typeof points === 'number' && Number.isFinite(points) && points > 0 ? gapXml(points, true) : '<w:p/>';

// Word joins two tables that touch and wants a paragraph after a table that ends the body.
const separateTables = (body: string, gap: string) =>
  body.replaceAll('</w:tbl><w:tbl>', `</w:tbl>${gap}<w:tbl>`).replace(/<\/w:tbl>$/, `</w:tbl>${gap}`);

const flowXml = (blocks: readonly EngineBlock[], ctx: DocxContext): string => groupsXml(groupBlocks(blocks), ctx);

/** The main part of a Word document: the blocks, their groups of columns side by side if asked, then the page set up. */
export function documentXml(blocks: readonly EngineBlock[], ctx: DocxContext, options: DocxOptions = {}): string {
  const flow = options.columns === 'side-by-side' ? columnsXml(blocks, ctx, flowXml) : flowXml(blocks, ctx);
  const body = separateTables(flow, gapOf(options.style?.tableGap)) || '<w:p/>';
  return XML_DECLARATION + xmlElement('w:document', ctx.equations ? { ...NAMESPACES, ...MATH_NAMESPACE } : NAMESPACES, xmlElement('w:body', {}, body + sectionXml(ctx)));
}
