import type { Inline, InlineNode, Mark } from '../engine/model/types';
import type { DocxContext } from './docx-context';
import { isRtlText } from './direction';
import { propsOf, runPropertiesXml, type RunProps } from './run-properties';
import { CODE_CHAR_STYLE } from './style-ids';
import { linkTarget } from '../export/link-target';
import { escapeXml, xmlElement } from './xml';

const pieceXml = (piece: string) => (piece === '' ? '' : xmlElement('w:t', { 'xml:space': 'preserve' }, escapeXml(piece)));

const lineXml = (line: string) => line.split('\t').map(pieceXml).join('<w:tab/>');

const textXml = (text: string) => text.split(/\r\n|\r|\n/).map(lineXml).join('<w:br/>');

/** One run of `text`, its line breaks and tabs written as breaks and tabs; nothing for no text. */
export const runXml = (text: string, props: RunProps = {}): string =>
  text === '' ? '' : xmlElement('w:r', {}, runPropertiesXml(props) + textXml(text));

function linkOf(marks: readonly Mark[], baseUrl: string | undefined): string | null {
  const link = marks.find((mark) => mark.type === 'link');
  return link ? linkTarget(link.attrs?.href ?? '', baseUrl) : null;
}

const directed = (props: RunProps, text: string, ctx: DocxContext): RunProps =>
  ctx.rtl && isRtlText(text) ? { ...props, rtl: true } : props;

function nodeRun(node: InlineNode, ctx: DocxContext, base: RunProps, over: RunProps, linked: boolean): string {
  const props = { ...propsOf(node.marks, base, linked), ...over };
  if (node.kind === 'text') return runXml(node.text, directed(props, node.text, ctx));
  const equation = node.type === 'math' ? ctx.equation(String(node.attrs.latex ?? ''), false) : null;
  if (equation !== null) return equation;
  const text = ctx.schema.atoms.get(node.type)?.plainText(node.attrs) ?? '';
  return runXml(text, node.type === 'math' ? { ...props, style: CODE_CHAR_STYLE } : directed(props, text, ctx));
}

/** The runs of an inline region, those under one safe link gathered in a hyperlink to it; `over` wins over the marks. */
export function runsXml(inline: Inline | undefined, ctx: DocxContext, base: RunProps = {}, over: RunProps = {}): string {
  let out = '';
  let open: string | null = null;
  let runs = '';
  const flush = () => {
    out += open === null || runs === '' ? runs : xmlElement('w:hyperlink', { 'r:id': ctx.link(open) }, runs);
    runs = '';
  };
  for (const node of inline ?? []) {
    const href = linkOf(node.marks, ctx.baseUrl);
    if (href !== open) {
      flush();
      open = href;
    }
    runs += nodeRun(node, ctx, base, over, href !== null);
  }
  flush();
  return out;
}
