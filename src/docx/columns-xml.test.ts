// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { FIXTURE_PNG } from '../../e2e/app/fixture-png';
import type { QuoinBlock } from '../engine/model/quoin-block';
import type { DocxOptions } from './index';
import { pageSetup } from './page-setup';
import { exportDocument } from './test-support/word-document';

const md = (id: string, markdown: string): QuoinBlock => ({ id, type: 'MARKDOWN', data: { markdown } });

const blocks: QuoinBlock[] = [
  { id: 'c', type: 'COLUMNS', data: { widths: [2, 1] } },
  md('l', 'Left'),
  { id: 'b', type: 'COLUMN_BREAK', data: {} },
  { id: 'q', type: 'QUIZ', data: {} },
  { id: 'e', type: 'COLUMNS_END', data: {} },
  md('a', 'After'),
];

const quiz: DocxOptions['blocks'] = { QUIZ: (_block, docx) => [docx.paragraph([docx.run(String(docx.width))])] };

const tags = (root: Element, name: string) => [...root.getElementsByTagName(name)];
const kids = (element: Element) => [...element.children].map(({ tagName }) => tagName);
const widthOf = (element: Element) => Number(element.getElementsByTagName('w:tcW')[0].getAttribute('w:w'));

const CELL_MARGINS = 216;
const EMU_PER_PIXEL = 9525;
const { textWidth } = pageSetup({});
const TWO_THIRDS = Math.round((textWidth * 2) / 3);
const SECOND_COLUMN_PX = String((textWidth - TWO_THIRDS - CELL_MARGINS) / 15);

describe('columns side by side', () => {
  it('write a group as a table with no borders, a cell per column at its share of the text width', async () => {
    const doc = await exportDocument(blocks, { columns: 'side-by-side', blocks: quiz });
    const [table] = tags(doc.body, 'w:tbl');
    expect(tags(doc.body, 'w:tbl')).toHaveLength(1);
    expect(table.parentElement?.tagName).toBe('w:body');
    const borders = tags(table, 'w:tblBorders')[0];
    expect([...borders.children].every((side) => side.getAttribute('w:val') === 'nil')).toBe(true);
    const cells = tags(table, 'w:tc');
    expect(cells.map(widthOf)).toEqual([TWO_THIRDS, textWidth - TWO_THIRDS]);
    expect(doc.paragraph('Left').element.parentElement).toBe(cells[0]);
    expect(doc.paragraph(SECOND_COLUMN_PX).element.parentElement).toBe(cells[1]);
    expect(table.nextElementSibling).toBe(doc.paragraph('After').element);
  });

  it('keep a group on one page, as a printed sheet moves it whole', async () => {
    const doc = await exportDocument(blocks, { columns: 'side-by-side', blocks: quiz });
    const rows = tags(doc.body, 'w:tr');
    expect(rows).toHaveLength(1);
    expect(kids(rows[0].getElementsByTagName('w:trPr')[0])).toEqual(['w:cantSplit']);
  });

  it('size the tables and pictures of a column to the width of its cell', async () => {
    const png = () => Promise.resolve(Uint8Array.from(Buffer.from(FIXTURE_PNG.base64, 'base64')));
    const doc = await exportDocument(
      [
        { id: 'c', type: 'COLUMNS', data: { widths: [1, 1] } },
        { id: 't', type: 'TABLE', data: { rows: [['a', 'b']] } },
        { id: 'b', type: 'COLUMN_BREAK', data: {} },
        { id: 'i', type: 'IMAGE', data: { url: 'https://quoin.dev/a.png', widthPercent: 100 } },
        { id: 'e', type: 'COLUMNS_END', data: {} },
      ],
      { columns: 'side-by-side', fetchAsset: png },
    );
    const first = Math.round(textWidth / 2);
    const [left, right] = [first, textWidth - first].map((width) => width - CELL_MARGINS);
    const [, inner] = tags(doc.body, 'w:tbl');
    expect(inner.getElementsByTagName('w:tblW')[0].getAttribute('w:w')).toBe(String(Math.floor(left / 2) * 2));
    expect(kids(inner.parentElement!)).toEqual(['w:tcPr', 'w:tbl', 'w:p']);
    expect(tags(doc.body, 'wp:extent')[0].getAttribute('cx')).toBe(String(Math.round((right / 15) * EMU_PER_PIXEL)));
  });

  it('run the columns right to left in a right to left document, their paragraphs keeping its direction', async () => {
    const doc = await exportDocument(blocks, { columns: 'side-by-side', blocks: quiz, direction: 'rtl' });
    const [table] = tags(doc.body, 'w:tbl');
    expect(kids(table.getElementsByTagName('w:tblPr')[0])).toContain('w:bidiVisual');
    const bidi = (text: string) => tags(doc.paragraph(text).element, 'w:bidi').map((element) => element.getAttribute('w:val'));
    expect(bidi('Left')).toEqual([]);
    expect(bidi(SECOND_COLUMN_PX)).toEqual([null]);
  });

  it('write the columns one after the other by default, as when stacked, the writer having the text width', async () => {
    const doc = await exportDocument(blocks, { blocks: quiz });
    expect(tags(doc.body, 'w:tbl')).toHaveLength(0);
    expect(doc.paragraphs.map(({ text }) => text)).toEqual(['Left', String(textWidth / 15), 'After']);
    expect((await exportDocument(blocks, { blocks: quiz, columns: 'stacked' })).xml).toBe(doc.xml);
  });
});
