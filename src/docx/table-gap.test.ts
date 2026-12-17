// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { DocxKit, DocxOptions, DocxPart } from './index';
import { exportDocument } from './test-support/word-document';

const quiz = (write: (docx: DocxKit) => readonly DocxPart[], options: DocxOptions = {}) =>
  exportDocument([{ id: 'q', type: 'QUIZ', data: {} }], { ...options, blocks: { QUIZ: (_block, docx) => write(docx) } });

const tags = (root: Element, name: string) => [...root.getElementsByTagName(name)];
const kids = (element: Element | undefined) => [...(element?.children ?? [])].map(({ tagName }) => tagName);
const props = (paragraph: Element) =>
  [...(paragraph.getElementsByTagName('w:pPr')[0]?.children ?? [])].map((prop) =>
    [prop.tagName, ...[...prop.attributes].map(({ name, value }) => `${name}=${value}`)].join(' '),
  );

const COLLAPSED = ['w:spacing w:before=0 w:after=0 w:line=20 w:lineRule=exact', 'w:rPr'];

const titled = (docx: DocxKit, title: string) =>
  docx.table([{ cells: [{ parts: [docx.paragraph([docx.run(title)], { keepNext: true })] }] }], { widths: [1] });

const bodyParagraphs = (body: Element) => [...body.children].filter(({ tagName }) => tagName === 'w:p');

describe('the paragraphs Word needs around tables', () => {
  it('close a kit cell that holds only a table, or nothing, with a paragraph of no height to speak of', async () => {
    const doc = await quiz((docx) => {
      const inner = docx.table([{ cells: [{ parts: [docx.paragraph([docx.run('inner')])] }] }], { widths: [1] });
      return [docx.table([{ cells: [{ parts: [inner] }, { parts: [] }] }], { widths: [1, 1] })];
    });
    const [outer, inner] = tags(doc.body, 'w:tbl');
    const [first, empty] = [...outer.getElementsByTagName('w:tr')[0].children].filter(({ tagName }) => tagName === 'w:tc');
    expect(kids(first)).toEqual(['w:tcPr', 'w:tbl', 'w:p']);
    expect(first.children[1]).toBe(inner);
    expect(props(first.children[2])).toEqual(COLLAPSED);
    expect(kids(empty)).toEqual(['w:tcPr', 'w:p']);
    expect(props(empty.children[1])).toEqual(COLLAPSED);
  });

  it('part two tables that touch, and close the body after a table, with the gap asked for, kept with the next', async () => {
    const doc = await quiz((docx) => [titled(docx, 'Exercice 1'), titled(docx, 'Exercice 2')], { style: { tableGap: 1 } });
    expect(kids(doc.body)).toEqual(['w:tbl', 'w:p', 'w:tbl', 'w:p', 'w:sectPr']);
    const gap = ['w:keepNext', ...COLLAPSED];
    expect(bodyParagraphs(doc.body).map(props)).toEqual([gap, gap]);
    const taller = await quiz((docx) => [titled(docx, 'Exercice 1')], { style: { tableGap: 2.5 } });
    expect(props(bodyParagraphs(taller.body)[0])[1]).toBe('w:spacing w:before=0 w:after=0 w:line=50 w:lineRule=exact');
  });

  it('keep an empty paragraph there without the gap, as before', async () => {
    for (const style of [{}, { tableGap: 0 }]) {
      const doc = await quiz((docx) => [titled(docx, 'Exercice 1'), titled(docx, 'Exercice 2')], { style });
      expect(doc.xml).toContain('</w:tbl><w:p/><w:tbl>');
      expect(doc.xml).toContain('</w:tbl><w:p/><w:sectPr>');
    }
  });
});
