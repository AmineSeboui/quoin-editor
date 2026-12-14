import { inlineLength, inlineText, sliceInline } from '../model/inline';
import type { BlockAttrs, Inline } from '../model/types';
import { parseStyle } from './html-styles';

const BALLOT_BOX = /^([☐☑☒])\s*/;
const UNCHECKED = '☐';
const BOXABLE = new Set(['paragraph', 'bullet', 'ordered']);

// A symbol font draws a picture in place of a plain letter: Wingdings draws an empty box for o, p, q, r and ¨, and a
// ticked or crossed one for x, ý and þ.
const SYMBOL_FONT_BOXES: ReadonlyMap<string, { empty: string; ticked: string }> = new Map([
  ['wingdings', { empty: 'opqr\u00a8', ticked: 'x\u00fd\u00fe' }],
  ['wingdings 2', { empty: '*\u00a3', ticked: 'QRST' }],
]);

/** A line that opens with a ballot box, as a checkbox of Word, Pages or a typed list writes it, read as a task. */
export function boxedTask(attrs: BlockAttrs, content: Inline): { attrs: BlockAttrs; content: Inline } {
  const box = BOXABLE.has(String(attrs.kind)) ? BALLOT_BOX.exec(inlineText(content)) : null;
  if (box === null) return { attrs, content };
  return {
    attrs: { kind: 'task', checked: box[1] !== UNCHECKED },
    content: sliceInline(content, box[0].length, inlineLength(content)),
  };
}

function fontFamily(element: Element): string {
  for (let at: Element | null = element; at !== null; at = at.parentElement) {
    const family = parseStyle(at.getAttribute('style')).get('font-family');
    if (family !== undefined) return family.split(',')[0].trim().replace(/^["']|["']$/g, '');
  }
  return '';
}

/** Whether the marker Word drew for a list item is a ticked box, an empty one, or no box at all. */
export function markerBox(marker: Element): boolean | null {
  const glyph = (marker.textContent ?? '').replace(/\s+/g, '');
  if (glyph.length !== 1) return null;
  if (BALLOT_BOX.test(glyph)) return glyph !== UNCHECKED;
  const boxes = SYMBOL_FONT_BOXES.get(fontFamily(marker));
  if (boxes?.ticked.includes(glyph)) return true;
  return boxes?.empty.includes(glyph) ? false : null;
}
