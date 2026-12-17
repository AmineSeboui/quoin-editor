import { escapeXml, xmlElement } from '../xml';
import { isElement, mathVal, tokenText, type MathElement, type Write } from './omml-parts';

type Look = { readonly scr?: string; readonly sty: string };

const LOOKS: ReadonlyMap<string, Look> = new Map([
  ['normal', { sty: 'p' }],
  ['bold', { sty: 'b' }],
  ['italic', { sty: 'i' }],
  ['bold-italic', { sty: 'bi' }],
  ['double-struck', { scr: 'double-struck', sty: 'p' }],
  ['script', { scr: 'script', sty: 'p' }],
  ['bold-script', { scr: 'script', sty: 'b' }],
  ['fraktur', { scr: 'fraktur', sty: 'p' }],
  ['bold-fraktur', { scr: 'fraktur', sty: 'b' }],
  ['sans-serif', { scr: 'sans-serif', sty: 'p' }],
  ['bold-sans-serif', { scr: 'sans-serif', sty: 'b' }],
  ['sans-serif-italic', { scr: 'sans-serif', sty: 'i' }],
  ['sans-serif-bold-italic', { scr: 'sans-serif', sty: 'bi' }],
  ['monospace', { scr: 'monospace', sty: 'p' }],
]);

const TEXT_LOOKS: ReadonlyMap<string, string> = new Map([
  ['bold', '<w:b/>'],
  ['italic', '<w:i/>'],
  ['bold-italic', '<w:b/><w:i/>'],
]);

const LETTER = /\p{L}/u;
const EM = /^(\d*\.?\d+)em$/;

function runXml(text: string, mathLook: string, wordLook = ''): string {
  if (text === '') return '';
  const space = /^\s|\s$/u.test(text) ? { 'xml:space': 'preserve' } : {};
  const props = (mathLook && xmlElement('m:rPr', {}, mathLook)) + (wordLook && xmlElement('w:rPr', {}, wordLook));
  return xmlElement('m:r', {}, props + xmlElement('m:t', space, escapeXml(text)));
}

function mathProps(token: MathElement, text: string): string | null {
  const variant = token.attrs.mathvariant;
  if (variant === undefined) {
    const italic = token.name === 'mi' && [...text].length === 1;
    return italic || !LETTER.test(text) ? '' : mathVal('sty', 'p');
  }
  const look = LOOKS.get(variant);
  if (!look) return null;
  if (!look.scr && look.sty === 'p' && !LETTER.test(text)) return '';
  return (look.scr ? mathVal('scr', look.scr) : '') + mathVal('sty', look.sty);
}

/** An `mi`, `mn`, `mo`, `mtext` or `ms` as a run; a token holding only elements as their row. */
export function tokenXml(token: MathElement, write: Write): string | null {
  if (token.children.length > 0 && token.children.every(isElement)) return write.row(token.children);
  const text = tokenText(token);
  if (text === null) return null;
  if (token.name === 'mtext' || token.name === 'ms') {
    const shown = token.name === 'ms' ? `${token.attrs.lquote ?? '"'}${text}${token.attrs.rquote ?? '"'}` : text;
    return runXml(shown, xmlElement('m:nor'), TEXT_LOOKS.get(token.attrs.mathvariant ?? ''));
  }
  const props = mathProps(token, text);
  return props === null ? null : runXml(text, props);
}

/** A space wider than 0.2em as em and en spaces, a narrower one as nothing; null for a line break. */
export function spaceXml(space: MathElement): string | null {
  if (space.attrs.linebreak?.endsWith('newline')) return null;
  const width = Number(EM.exec(space.attrs.width ?? '')?.[1] ?? 0);
  if (width <= 0.2) return '';
  const halves = Math.max(1, Math.round(width * 2));
  return runXml('\u2003'.repeat(Math.floor(halves / 2)) + (halves % 2 === 1 ? '\u2002' : ''), '');
}
