import { xmlElement } from './xml';

const TWIPS_PER_POINT = 20;

const TINY_FONT = '<w:rPr><w:sz w:val="2"/><w:szCs w:val="2"/></w:rPr>';

/** An empty paragraph exactly `points` high, in a font of 1 pt with no space around it, kept with the next if asked. */
export function gapXml(points: number, keepNext = false): string {
  const line = Math.max(1, Math.round(points * TWIPS_PER_POINT));
  const spacing = xmlElement('w:spacing', { 'w:before': 0, 'w:after': 0, 'w:line': line, 'w:lineRule': 'exact' });
  return xmlElement('w:p', {}, xmlElement('w:pPr', {}, (keepNext ? xmlElement('w:keepNext') : '') + spacing + TINY_FONT));
}
