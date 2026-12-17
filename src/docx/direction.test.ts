import { describe, expect, it } from 'vitest';
import type { QuoinBlock } from '../engine/model/quoin-block';
import { textOf } from './test-support/unzip';
import { exportDocument } from './test-support/word-document';
import { isRtlText, langAttributes } from './direction';
import { paragraphXml } from './paragraph-xml';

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
  it('map to left and right in a left to right paragraph and the other way round in a right to left one', () => {
    const jc = (align: 'start' | 'end', direction: 'ltr' | 'rtl') =>
      paragraphXml({ align, direction }, '').match(/w:jc w:val="(\w+)"/)?.[1];
    expect([jc('start', 'ltr'), jc('end', 'ltr')]).toEqual(['left', 'right']);
    expect([jc('start', 'rtl'), jc('end', 'rtl')]).toEqual(['right', 'left']);
  });
});

describe('paragraph direction', () => {
  it('writes its own bidi at its place and maps start and end by it', () => {
    expect(paragraphXml({ direction: 'ltr', align: 'start' }, '')).toBe('<w:p><w:pPr><w:bidi w:val="0"/><w:jc w:val="left"/></w:pPr></w:p>');
    expect(paragraphXml({ direction: 'rtl', align: 'start' }, '')).toBe('<w:p><w:pPr><w:bidi/><w:jc w:val="right"/></w:pPr></w:p>');
    expect(paragraphXml({ shade: 'AA', direction: 'rtl', indent: 720 }, '')).toMatch(/<w:shd[^>]*\/><w:bidi\/><w:ind/);
    expect(paragraphXml({ align: 'start' }, '')).toBe('<w:p><w:pPr><w:jc w:val="left"/></w:pPr></w:p>');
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
});
