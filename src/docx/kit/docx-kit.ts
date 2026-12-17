import { parseInline } from '../../engine/markdown/inline/parse-inline';
import type { Inline } from '../../engine/model/types';
import type { DocxContext } from '../docx-context';
import { paragraphXml, type ParagraphProps } from '../paragraph-xml';
import type { RunProps } from '../run-properties';
import { runsXml, runXml } from '../runs-xml';
import { CODE_CHAR_STYLE } from '../style-ids';
import { kitPicture } from './kit-picture';
import { kitTable } from './kit-table';
import { type DocxKit, type DocxParagraphStyle, type DocxRunStyle, inlineWrites, type KitScope, newInline, newPart, partWrites } from './kit-types';
import { flag, halfPoints, hexColor, oneOf, text, twips } from './kit-values';

function runProps(style: DocxRunStyle = {}): RunProps {
  const props: RunProps = {
    bold: flag(style.bold),
    italic: flag(style.italic),
    underline: oneOf(style.underline, ['single', 'dotted'], 'underline'),
    size: halfPoints(style.size),
    color: hexColor(style.color, 'color'),
  };
  return Object.fromEntries(Object.entries(props).filter(([, value]) => value !== undefined));
}

const paragraphProps = (style: DocxParagraphStyle = {}): ParagraphProps => ({
  align: oneOf(style.align, ['start', 'center', 'end'], 'align'),
  indent: twips(style.indent, 'indent'),
  before: twips(style.before, 'before'),
  after: twips(style.after, 'after'),
  keepNext: flag(style.keepNext),
});

// A part's relationship ids are those of the export whose relationships it was made with, and only valid there.
const ownerOf = (ctx: DocxContext): object => ctx.relationships;

/** The kit a host writer builds the parts of a block with, bound to `ctx`. */
export function createKit(ctx: DocxContext): DocxKit {
  const owner = ownerOf(ctx);
  const runs = (inline: Inline, style?: DocxRunStyle) => {
    const over = runProps(style);
    return newInline(owner, (scope) => runsXml(inline, ctx, {}, over, scope.direction === 'rtl'));
  };
  return {
    width: ctx.width,
    run: (value, style) => runs([{ kind: 'text', text: text(value, 'text'), marks: [] }], style),
    text: (markdown, style) => runs(parseInline(text(markdown, 'markdown')), style),
    math(latex) {
      const source = text(latex, 'latex');
      const xml = ctx.equation(source, false) ?? runXml(source, { style: CODE_CHAR_STYLE });
      return newInline(owner, () => xml);
    },
    picture: (picture) => kitPicture(picture, ctx, owner),
    paragraph(inlines, style) {
      const writes = inlineWrites(inlines, owner);
      const props = paragraphProps(style);
      return newPart(owner, (scope) => paragraphXml({ ...props, direction: scope.direction }, writes.map((write) => write(scope)).join('')));
    },
    table: (rows, style) => kitTable(rows, style, ctx, owner),
  };
}

/** Where a block's parts are written: in the direction of the document, if it states one, and at the block's width. */
export const blockScope = (ctx: DocxContext): KitScope => ({ direction: ctx.rtl ? 'rtl' : undefined, width: ctx.width });

/** The parts a host writer gave, written at the top of the block; throws when one is no part of this export's kit. */
export function partsXml(parts: unknown, ctx: DocxContext): string {
  const scope = blockScope(ctx);
  return partWrites(parts, ownerOf(ctx))
    .map((write) => write(scope))
    .join('');
}
