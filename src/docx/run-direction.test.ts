// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { QuoinBlock } from '../engine/model/quoin-block';
import type { DocxKit, DocxOptions, DocxPart } from './index';
import { exportDocument } from './test-support/word-document';

const ARABIC = 'نعتبر الدالّة';

const quiz = (write: (docx: DocxKit) => readonly DocxPart[], options: DocxOptions = {}) =>
  exportDocument([{ id: 'q', type: 'QUIZ', data: {} }], { ...options, blocks: { QUIZ: (_block, docx) => write(docx) } });

const numbered = (docx: DocxKit, number: string) => docx.paragraph([docx.run(number, { bold: true }), docx.text(ARABIC)]);

describe('the direction of a run with no letter', () => {
  it('is right to left in a right to left paragraph of the kit, bold for complex scripts too', async () => {
    const doc = await quiz((docx) => [numbered(docx, '1. '), docx.paragraph([docx.text(ARABIC), docx.run(' ...... [0,5]')])], { direction: 'rtl' });
    expect(doc.run('1. ').props).toEqual({ b: '', bCs: '', rtl: '' });
    expect(doc.run(' ...... [0,5]').props).toEqual({ rtl: '' });
    expect(doc.run(ARABIC).props).toEqual({ rtl: '' });
  });

  it('follows its paragraph, not the document: left to right in a left to right cell, right to left in a right to left one', async () => {
    const cell = (docx: DocxKit, number: string, direction: 'ltr' | 'rtl') =>
      docx.table([{ cells: [{ parts: [numbered(docx, number)] }] }], { widths: [1], direction });
    const arabic = await quiz((docx) => [cell(docx, '2. ', 'ltr')], { direction: 'rtl' });
    expect(arabic.run('2. ').props).toEqual({ b: '' });
    const french = await quiz((docx) => [cell(docx, '3. ', 'rtl'), numbered(docx, '4. ')]);
    expect(french.run('3. ').props).toEqual({ b: '', bCs: '', rtl: '' });
    expect(french.run('4. ').props).toEqual({ b: '' });
  });

  it('leaves a run with a Latin letter left to right in a right to left paragraph', async () => {
    const doc = await quiz((docx) => [docx.paragraph([docx.run('f(x)'), docx.text(` ${ARABIC} `), docx.run('g(1)')])], { direction: 'rtl' });
    expect(doc.run('f(x)').props).toEqual({});
    expect(doc.run('g(1)').props).toEqual({});
  });

  it('is right to left in a core paragraph of a right to left document, and only there', async () => {
    const blocks: QuoinBlock[] = [
      { id: 'p', type: 'MARKDOWN', data: { markdown: `1\\) **${ARABIC}**` } },
      { id: 't', type: 'MARKDOWN', data: { markdown: `- [ ] ${ARABIC}` } },
    ];
    const doc = await exportDocument(blocks, { direction: 'rtl' });
    expect(doc.run('1) ').props).toEqual({ rtl: '' });
    expect(doc.run('☐ ').props).toEqual({ rtl: '' });
    const ltr = await exportDocument(blocks);
    expect(ltr.run('1) ').props).toEqual({});
    expect(ltr.run('☐ ').props).toEqual({});
  });
});
