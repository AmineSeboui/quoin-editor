import { describe, expect, it } from 'vitest';
import type { QuoinBlock } from '../engine/model/quoin-block';
import { textOf } from './test-support/unzip';
import { exportDocument } from './test-support/word-document';
import { isRtlText, langAttributes } from './direction';
import { paragraphXml } from './paragraph-xml';
import { stylesXml } from './styles-xml';

describe('isRtlText', () => {
  it('reads Arabic and Hebrew as right to left and formulas and Latin text as left to right', () => {
    expect(isRtlText('الدالّة')).toBe(true);
    expect(isRtlText('שלום')).toBe(true);
    expect(isRtlText('ﻻ')).toBe(true);
    expect(isRtlText('f(x)')).toBe(false);
    expect(isRtlText('x = ')).toBe(false);
  });
});

describe('langAttributes', () => {
  it('sends a right to left language to the bidi attribute and any other to val', () => {
    expect(langAttributes('ar-TN')).toEqual({ bidi: 'ar-TN' });
    expect(langAttributes('he')).toEqual({ bidi: 'he' });
    expect(langAttributes('fr-FR')).toEqual({ val: 'fr-FR' });
    expect(langAttributes()).toEqual({});
  });
});

const blocks: QuoinBlock[] = [
  { id: 'm', type: 'MARKDOWN', data: { markdown: 'نعتبر الدالّة `f(x)`' }, indent: 0 },
  { id: 't', type: 'TABLE', data: { rows: [['a', 'b']], header: false }, indent: 0 },
];

describe('right to left documents', () => {
  it('mark the styles, the section, the table and the Arabic runs', async () => {
    const doc = await exportDocument(blocks, { direction: 'rtl', lang: 'ar-TN' });
    const styles = textOf(doc.entries, 'word/styles.xml');
    expect(styles).toMatch(/w:styleId="Normal"[^]*?<w:pPr><w:bidi\/><w:spacing/);
    expect(styles).toContain('<w:lang w:bidi="ar-TN"/>');
    expect(doc.xml).toMatch(/<w:pgMar[^>]*\/><w:bidi\/><\/w:sectPr>/);
    expect(doc.xml).toContain('<w:tblStyle w:val="TableGrid"/><w:bidiVisual/><w:tblW');
    expect(doc.run('نعتبر الدالّة ').props).toHaveProperty('rtl');
    expect(doc.run('f(x)').props).not.toHaveProperty('rtl');
  });

  it('write none of it for a left to right document', async () => {
    for (const options of [{ direction: 'ltr' as const }, {}]) {
      const doc = await exportDocument(blocks, options);
      const styles = textOf(doc.entries, 'word/styles.xml');
      expect(styles + doc.xml).not.toMatch(/w:bidi|w:rtl/);
    }
  });

  it('write a left to right language as val whatever the direction', async () => {
    const doc = await exportDocument(blocks, { lang: 'fr-FR' });
    expect(textOf(doc.entries, 'word/styles.xml')).toContain('<w:lang w:val="fr-FR"/>');
  });
});

describe('start and end alignment', () => {
  it('map to left and right in either direction, which Word reads as start and end in a right to left paragraph', () => {
    const jc = (align: 'start' | 'end', direction: 'ltr' | 'rtl') =>
      paragraphXml({ align, direction }, '').match(/w:jc w:val="(\w+)"/)?.[1];
    expect([jc('start', 'ltr'), jc('end', 'ltr')]).toEqual(['left', 'right']);
    expect([jc('start', 'rtl'), jc('end', 'rtl')]).toEqual(['left', 'right']);
  });
});

describe('paragraph direction', () => {
  it('writes its own bidi at its place', () => {
    expect(paragraphXml({ direction: 'ltr', align: 'start' }, '')).toBe('<w:p><w:pPr><w:bidi w:val="0"/><w:jc w:val="left"/></w:pPr></w:p>');
    expect(paragraphXml({ direction: 'rtl', align: 'start' }, '')).toBe('<w:p><w:pPr><w:bidi/><w:jc w:val="left"/></w:pPr></w:p>');
    expect(paragraphXml({ shade: 'AA', direction: 'rtl', indent: 720 }, '')).toMatch(/<w:shd[^>]*\/><w:bidi\/><w:ind/);
    expect(paragraphXml({ align: 'start' }, '')).toBe('<w:p><w:pPr><w:jc w:val="left"/></w:pPr></w:p>');
  });
});

describe('the bar of a quote', () => {
  const quoteStyle = async (options: { direction?: 'ltr' | 'rtl' }) => {
    const doc = await exportDocument([{ id: 'q', type: 'MARKDOWN', data: { markdown: '> quoted' } }], options);
    return textOf(doc.entries, 'word/styles.xml').match(/<w:style [^>]*w:styleId="Quote"[^]*?<\/w:style>/)?.[0] ?? '';
  };

  it('stands at the start of its lines, on the right of a right to left page, since Word draws a border on the side it names', async () => {
    const bar = '<w:pBdr><w:%s w:val="single" w:sz="18" w:space="8" w:color="BFBFBF"/></w:pBdr><w:ind w:left="240"/>';
    expect(await quoteStyle({ direction: 'rtl' })).toContain(bar.replace('%s', 'right'));
    expect(await quoteStyle({})).toContain(bar.replace('%s', 'left'));
    expect(await quoteStyle({ direction: 'ltr' })).toContain(bar.replace('%s', 'left'));
  });
});

describe('core alignment on a right to left page', () => {
  const aligned: QuoinBlock[] = [
    { id: 'r', type: 'MARKDOWN', data: { markdown: 'right', align: 'right' } },
    { id: 'l', type: 'MARKDOWN', data: { markdown: 'left', align: 'left' } },
    { id: 'c', type: 'MARKDOWN', data: { markdown: 'center', align: 'center' } },
    { id: 'j', type: 'MARKDOWN', data: { markdown: 'justify', align: 'justify' } },
    { id: 'i', type: 'IMAGE', data: { url: 'https://quoin.dev/a.png', alt: 'image right', align: 'right' } },
    { id: 't', type: 'TABLE', data: { rows: [['cell left', 'cell right']], header: false, align: ['left', 'right'] } },
    { id: 'g', type: 'COLUMNS', data: {} },
    { id: 'n', type: 'MARKDOWN', data: { markdown: 'column right', align: 'right' } },
    { id: 'e', type: 'COLUMNS_END', data: {} },
  ];
  const texts = ['right', 'left', 'center', 'justify', 'image right', 'cell left', 'cell right', 'column right'];
  const alignedDocument = (direction: 'ltr' | 'rtl') =>
    exportDocument(aligned, { direction, columns: 'side-by-side', fetchAsset: () => Promise.reject(new Error('offline')) });

  it('write the side Word draws, right as left and left as right, at the top, in tables and in columns', async () => {
    const doc = await alignedDocument('rtl');
    expect(texts.map((text) => doc.paragraph(text).align)).toEqual(['left', 'right', 'center', 'both', 'left', 'right', 'left', 'left']);
  });

  it('keep left and right on a left to right page', async () => {
    const doc = await alignedDocument('ltr');
    expect(texts.map((text) => doc.paragraph(text).align)).toEqual(['right', 'left', 'center', 'both', 'right', 'left', 'right', 'right']);
  });

  it('keep left as left in a paragraph that states it runs left to right', () => {
    const jc = (props: Parameters<typeof paragraphXml>[0]) => paragraphXml(props, '').match(/w:jc w:val="(\w+)"/)?.[1];
    expect(jc({ align: 'left', inheritsRtl: true })).toBe('right');
    expect(jc({ align: 'left', direction: 'rtl' })).toBe('right');
    expect(jc({ align: 'left', direction: 'ltr', inheritsRtl: true })).toBe('left');
    expect(jc({ align: 'left' })).toBe('left');
  });
});

describe('complex script emphasis', () => {
  const emphasised: QuoinBlock[] = [
    { id: 'a', type: 'MARKDOWN', data: { markdown: '**عريض** *مائل* **bold** *italic*' }, indent: 0 },
  ];

  it('adds bCs and iCs to right to left runs only', async () => {
    const doc = await exportDocument(emphasised, { direction: 'rtl' });
    expect(doc.run('عريض').props).toHaveProperty('bCs');
    expect(doc.run('مائل').props).toHaveProperty('iCs');
    expect(doc.run('bold').props).not.toHaveProperty('bCs');
    expect(doc.run('italic').props).not.toHaveProperty('iCs');
    expect(doc.xml).toContain('<w:b/><w:bCs/>');
    expect(doc.xml).toContain('<w:i/><w:iCs/>');
  });

  it('reach the bold of headings and the italic of quotes and captions in a right to left document', () => {
    const rPr = (rtl: boolean, id: string) => stylesXml({}, rtl).match(new RegExp(`w:styleId="${id}"[^]*?<w:rPr>(.*?)</w:rPr>`))?.[1];
    for (const level of [1, 2, 3, 4, 5, 6]) {
      expect(rPr(true, `Heading${level}`)).toMatch(/^<w:b\/><w:bCs\/><w:sz /);
      expect(rPr(false, `Heading${level}`)).toMatch(/^<w:b\/><w:sz /);
    }
    expect(rPr(true, 'Quote')).toBe('<w:i/><w:iCs/><w:color w:val="595959"/>');
    expect(rPr(true, 'Caption')).toBe('<w:i/><w:iCs/><w:color w:val="595959"/><w:sz w:val="18"/>');
    expect(rPr(false, 'Quote')).toBe('<w:i/><w:color w:val="595959"/>');
    expect(rPr(false, 'Caption')).toBe('<w:i/><w:color w:val="595959"/><w:sz w:val="18"/>');
  });
});
