const RIGHT_TO_LEFT = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFE]/u;

const BIDI_LANGUAGES = new Set(['ar', 'he', 'fa', 'ur', 'ps', 'yi']);

/** Whether `text` holds a character of a right to left script: Hebrew, Arabic, Syriac, Thaana, N'Ko or an Arabic presentation form. */
export const isRtlText = (text: string): boolean => RIGHT_TO_LEFT.test(text);

/** The `w:lang` attributes of a language tag: a right to left language goes to `bidi`, any other to `val`. */
export function langAttributes(lang?: string): { val?: string; bidi?: string } {
  if (!lang) return {};
  const primary = lang.split('-')[0].toLowerCase();
  return BIDI_LANGUAGES.has(primary) ? { bidi: lang } : { val: lang };
}
