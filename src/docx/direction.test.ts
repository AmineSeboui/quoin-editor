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
    expect(doc.xml).toMatch(/<w:cols[^>]*\/><w:bidi\/>|<w:pgMar[^>]*\/><w:bidi\/>/);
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
    const jc = (align: 'start' | 'end', rtl: boolean) => paragraphXml({ align, rtl }, '').match(/w:jc w:val="(\w+)"/)?.[1];
    expect([jc('start', false), jc('end', false)]).toEqual(['left', 'right']);
    expect([jc('start', true), jc('end', true)]).toEqual(['right', 'left']);
  });
});
