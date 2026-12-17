import type { DocxStyle } from './docx-options';
import { langAttributes } from './direction';
import { CODE_CHAR_STYLE, CODE_STYLE } from './style-ids';
import { XML_DECLARATION, xmlElement } from './xml';

const MONO = '<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Consolas"/>';
const HEADING_SIZES = [36, 30, 26, 24, 22, 22];

type Style = { type: string; id: string; name: string; basedOn?: string; pPr?: string; rPr?: string; tblPr?: string };

function styleXml({ type, id, name, basedOn, pPr, rPr, tblPr }: Style): string {
  return xmlElement(
    'w:style',
    { 'w:type': type, 'w:styleId': id, 'w:default': id === 'Normal' ? 1 : undefined },
    xmlElement('w:name', { 'w:val': name }) +
      (basedOn ? xmlElement('w:basedOn', { 'w:val': basedOn }) : '') +
      (type === 'paragraph' ? xmlElement('w:next', { 'w:val': 'Normal' }) : '') +
      (pPr ? xmlElement('w:pPr', {}, pPr) : '') +
      (rPr ? xmlElement('w:rPr', {}, rPr) : '') +
      (tblPr ? xmlElement('w:tblPr', {}, tblPr) : ''),
  );
}

// Word draws right to left text with the complex script properties, so a style's bold and italic need theirs too.
const bold = (rtl: boolean) => (rtl ? '<w:b/><w:bCs/>' : '<w:b/>');
const italic = (rtl: boolean) => (rtl ? '<w:i/><w:iCs/>' : '<w:i/>');

const headings = (rtl: boolean): Style[] => HEADING_SIZES.map((size, at) => ({
  type: 'paragraph',
  id: `Heading${at + 1}`,
  name: `heading ${at + 1}`,
  basedOn: 'Normal',
  pPr: `<w:keepNext/><w:spacing w:before="${at < 2 ? 360 : 240}" w:after="120"/><w:outlineLvl w:val="${at}"/>`,
  rPr: `${bold(rtl)}<w:sz w:val="${size}"/><w:szCs w:val="${size}"/>`,
}));

const border = (color: string) => (side: string) =>
  xmlElement(`w:${side}`, { 'w:val': 'single', 'w:sz': 4, 'w:space': 0, 'w:color': color });

// Word reads a right to left paragraph's indent from its start but draws its borders on the side they name.
const quoteBar = (rtl: boolean) => `<w:pBdr><w:${rtl ? 'right' : 'left'} w:val="single" w:sz="18" w:space="8" w:color="BFBFBF"/></w:pBdr>`;

const styles = (tableBorder: string, rtl: boolean): Style[] => [
  { type: 'paragraph', id: 'Normal', name: 'Normal', pPr: `${rtl ? '<w:bidi/>' : ''}<w:spacing w:after="120" w:line="276" w:lineRule="auto"/>` },
  ...headings(rtl),
  {
    type: 'paragraph',
    id: 'Quote',
    name: 'Quote',
    basedOn: 'Normal',
    pPr: `${quoteBar(rtl)}<w:ind w:left="240"/>`,
    rPr: `${italic(rtl)}<w:color w:val="595959"/>`,
  },
  {
    type: 'paragraph',
    id: CODE_STYLE,
    name: 'Code',
    basedOn: 'Normal',
    pPr: '<w:shd w:val="clear" w:color="auto" w:fill="F0F0F0"/><w:spacing w:after="120" w:line="240" w:lineRule="auto"/>',
    rPr: `${MONO}<w:sz w:val="20"/>`,
  },
  {
    type: 'paragraph',
    id: 'Caption',
    name: 'caption',
    basedOn: 'Normal',
    rPr: `${italic(rtl)}<w:color w:val="595959"/><w:sz w:val="18"/>`,
  },
  {
    type: 'character',
    id: CODE_CHAR_STYLE,
    name: 'Code Char',
    rPr: `${MONO}<w:shd w:val="clear" w:color="auto" w:fill="F0F0F0"/>`,
  },
  { type: 'character', id: 'Hyperlink', name: 'Hyperlink', rPr: '<w:color w:val="0A71B1"/><w:u w:val="single"/>' },
  {
    type: 'table',
    id: 'TableGrid',
    name: 'Table Grid',
    tblPr: `<w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(border(tableBorder)).join('')}</w:tblBorders>`,
  },
];

const halfPoints = (points: number) => Math.round(points * 2);

const defaults = ({ font = 'Calibri', complexFont = 'Calibri', size = 11, complexSize = 11 }: DocxStyle, lang?: string) =>
  '<w:docDefaults><w:rPrDefault><w:rPr>' +
  xmlElement('w:rFonts', { 'w:ascii': font, 'w:hAnsi': font, 'w:eastAsia': font, 'w:cs': complexFont }) +
  xmlElement('w:sz', { 'w:val': halfPoints(size) }) +
  xmlElement('w:szCs', { 'w:val': halfPoints(complexSize) }) +
  xmlElement('w:lang', lang ? { 'w:val': langAttributes(lang).val, 'w:bidi': langAttributes(lang).bidi } : { 'w:val': 'en-US' }) +
  '</w:rPr></w:rPrDefault><w:pPrDefault/></w:docDefaults>';

/** The styles part: the paragraph, character and table styles the body names. */
export const stylesXml = (style: DocxStyle = {}, rtl = false, lang?: string): string =>
  XML_DECLARATION +
  xmlElement(
    'w:styles',
    { 'xmlns:w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main' },
    defaults(style, lang) + styles(style.tableBorder ?? 'BFBFBF', rtl).map(styleXml).join(''),
  );
