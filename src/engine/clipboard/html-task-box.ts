import { inlineLength, inlineText, sliceInline } from '../model/inline';
import type { BlockAttrs, Inline } from '../model/types';

const BALLOT_BOX = /^(?:(☐|\[ \])|[☑☒]|\[[xX]\])\s*/;
const BOXABLE = new Set(['paragraph', 'bullet', 'ordered']);

// A symbol font draws a picture in place of a plain letter. Before the space are the letters each font draws as an
// empty box, after it those it draws as a ticked or crossed one.
const SYMBOL_FONT_BOXES = new Map([
  ['Wingdings', 'opqr\u00a8 x\u00fd\u00fe'],
  ['Wingdings 2', '*\u00a3 QRST'],
]);
const FONT_FAMILY = /font-family:"?([^";]+)/;

/**
 * A line that opens with a ballot box, as a checkbox of Word, Pages or a typed list writes it, or with the brackets of a
 * markdown task, as Notion writes a to-do, read as a task.
 */
export function boxedTask(attrs: BlockAttrs, content: Inline): { attrs: BlockAttrs; content: Inline } {
  const box = BOXABLE.has(String(attrs.kind)) ? BALLOT_BOX.exec(inlineText(content)) : null;
  if (box === null) return { attrs, content };
  return {
    attrs: { kind: 'task', checked: !box[1] },
    content: sliceInline(content, box[0].length, inlineLength(content)),
  };
}

/**
 * Whether a list marker of Word is a ticked box, an empty one, or neither: `glyph` drawn in the font of the span Word
 * wraps `marker` in, or in any other font when it is a ballot box.
 */
export function markerBox(glyph: string, marker: Element): boolean | null {
  const font = FONT_FAMILY.exec(marker.parentElement?.getAttribute('style') ?? '')?.[1] ?? '';
  const glyphs = SYMBOL_FONT_BOXES.get(font) ?? '☐ ☑☒';
  const at = glyph.length === 1 ? glyphs.indexOf(glyph) : -1;
  return at < 0 ? null : at > glyphs.indexOf(' ');
}
