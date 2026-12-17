import type { DocxStyle } from './docx-options';
import { optionError } from './option-error';

const SIX_HEX = /^[0-9a-f]{6}$/i;

function checkSize(value: unknown, name: string): void {
  if (value !== undefined && !(typeof value === 'number' && Number.isFinite(value) && value > 0)) {
    throw optionError(`style.${name}`, 'a number of points above 0', value);
  }
}

/** The style options as Word takes them, a leading `#` dropped from the table border; throws a TypeError naming the first that is not. */
export function checkedStyle(style: DocxStyle = {}): DocxStyle {
  checkSize(style.size, 'size');
  checkSize(style.complexSize, 'complexSize');
  const border: unknown = style.tableBorder;
  if (border === undefined) return style;
  const hex = typeof border === 'string' ? border.replace(/^#/, '') : null;
  if (hex === null || !SIX_HEX.test(hex)) throw optionError('style.tableBorder', 'six hex digits', border);
  return hex === border ? style : { ...style, tableBorder: hex };
}
