// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { DocxKit, DocxOptions, DocxPart } from '../index';
import { FIXTURE_PNG } from '../../../e2e/app/fixture-png';
import { KATEX_FIXTURES } from '../omml/katex-fixtures';
import { exportDocument } from '../test-support/word-document';

const mathml = (latex: string) => KATEX_FIXTURES[latex] ?? `<math><mi>${latex}</mi></math>`;

const quiz = (write: (docx: DocxKit) => readonly DocxPart[], options: DocxOptions = {}) =>
  exportDocument([{ id: 'q', type: 'QUIZ', data: {} }], { ...options, blocks: { QUIZ: (_block, docx) => write(docx) } });

const tags = (root: Element, name: string) => [...root.getElementsByTagName(name)];
const kids = (element: Element | undefined) => [...(element?.children ?? [])].map(({ tagName }) => tagName);
const child = (element: Element, name: string) => [...element.children].find(({ tagName }) => tagName === name);
const attr = (element: Element | undefined, name: string) => element?.getAttribute(name) ?? null;

describe('the paragraphs and runs of the kit', () => {
  it('write a paragraph of runs, formatted text and an equation', async () => {
    const doc = await quiz(
      (docx) => [docx.paragraph([docx.run('Q', { bold: true }), docx.text('**a** $x$')], { align: 'center', keepNext: true })],
      { mathml },
    );
    expect(doc.paragraphs).toHaveLength(1);
    expect(doc.xml).toContain('<w:pPr><w:keepNext/><w:jc w:val="center"/></w:pPr>');
    expect(doc.run('Q').props).toEqual({ b: '' });
    expect(doc.run('a').props).toEqual({ b: '' });
    expect(tags(doc.paragraphs[0].element, 'm:oMath')).toHaveLength(1);
  });

  it('write the size in half points, the color and the underline of a run, in the schema order', async () => {
    const doc = await quiz((docx) => [docx.paragraph([docx.run('x', { size: 14, color: 'b3261e', underline: 'dotted', italic: true })])]);
    expect(doc.run('x').props).toEqual({ i: '', color: 'b3261e', sz: '28', szCs: '28', u: 'dotted' });
    expect(doc.xml).toContain('<w:rPr><w:i/><w:color w:val="b3261e"/><w:sz w:val="28"/><w:szCs w:val="28"/><w:u w:val="dotted"/></w:rPr>');
  });

  it('lay the style of text over every run its marks give', async () => {
    const doc = await quiz((docx) => [
      docx.paragraph([docx.text('**a** _b_', { color: '111111', underline: 'single' })]),
      docx.paragraph([docx.text('**c**', { bold: false })]),
    ]);
    expect(doc.run('a').props).toEqual({ b: '', color: '111111', u: 'single' });
    expect(doc.run('b').props).toEqual({ i: '', color: '111111', u: 'single' });
    expect(doc.run('c').props).toEqual({});
  });

  it('write a formula as an equation, or as its LaTeX in the code style without mathml', async () => {
    const write = (docx: DocxKit) => [docx.paragraph([docx.math('x_n')])];
    const equation = await quiz(write, { mathml });
    expect(tags(equation.body, 'm:oMath')).toHaveLength(1);
    const code = await quiz(write);
    expect(code.run('x_n').props).toEqual({ rStyle: 'QuoinCodeChar' });
  });

  it('write the indent and the space before and after in twips, in the schema order', async () => {
    const doc = await quiz((docx) => [docx.paragraph([docx.run('p')], { indent: 16, before: 4, after: 0, align: 'end', keepNext: true })], {
      direction: 'rtl',
    });
    expect(doc.xml).toContain(
      '<w:pPr><w:keepNext/><w:bidi/><w:spacing w:before="60" w:after="0"/><w:ind w:left="240"/><w:jc w:val="right"/></w:pPr>',
    );
  });

  it('give the text width of the page in px at the top level', async () => {
    const widths: number[] = [];
    const write = (docx: DocxKit) => {
      widths.push(docx.width);
      return [];
    };
    await quiz(write);
    await quiz(write, { page: { margins: { top: 14, right: 14, bottom: 12, left: 14 } } });
    expect(widths).toEqual([9026 / 15, 10318 / 15]);
  });
});

describe('the tables of the kit', () => {
  it('write the widths, spans, borders, alignment and rows asked', async () => {
    const doc = await quiz((docx) => {
      const cell = (text: string) => ({ parts: [docx.paragraph([docx.run(text)])] });
      const wide = { ...cell('wide'), span: 2, valign: 'bottom' as const, borders: { top: true as const, end: '111111' } };
      return [docx.table([{ cells: [wide], minHeight: 84, keepTogether: true }, { cells: [cell('left'), cell('right')] }], { widths: [3, 1], width: 400 })];
    });
    const [table] = tags(doc.body, 'w:tbl');
    const tblPr = child(table, 'w:tblPr')!;
    expect(kids(tblPr)).toEqual(['w:tblW', 'w:tblBorders', 'w:tblLayout']);
    expect(attr(child(tblPr, 'w:tblW'), 'w:w')).toBe('6000');
    expect(tags(table, 'w:gridCol').map((col) => attr(col, 'w:w'))).toEqual(['4500', '1500']);
    const [first, second] = tags(table, 'w:tr');
    expect(kids(child(first, 'w:trPr'))).toEqual(['w:cantSplit', 'w:trHeight']);
    const height = child(child(first, 'w:trPr')!, 'w:trHeight');
    expect([attr(height, 'w:val'), attr(height, 'w:hRule')]).toEqual(['1260', 'atLeast']);
    const tcPr = child(child(first, 'w:tc')!, 'w:tcPr')!;
    expect(kids(tcPr)).toEqual(['w:tcW', 'w:gridSpan', 'w:tcBorders', 'w:vAlign']);
    expect(attr(child(tcPr, 'w:tcW'), 'w:w')).toBe('6000');
    expect(attr(child(tcPr, 'w:gridSpan'), 'w:val')).toBe('2');
    expect(attr(child(tcPr, 'w:vAlign'), 'w:val')).toBe('bottom');
    const borders = child(tcPr, 'w:tcBorders')!;
    expect(kids(borders)).toEqual(['w:top', 'w:right']);
    expect([...borders.children].map((side) => ['w:val', 'w:sz', 'w:color'].map((name) => attr(side, name)))).toEqual([
      ['single', '8', 'auto'],
      ['single', '8', '111111'],
    ]);
    expect(child(second, 'w:trPr')).toBeUndefined();
    expect(tags(second, 'w:tcW').map((width) => attr(width, 'w:w'))).toEqual(['4500', '1500']);
    expect(tags(second, 'w:gridSpan')).toEqual([]);
  });

  it('take the width of the kit when none is given or a wider one is', async () => {
    const doc = await quiz((docx) => [
      docx.table([{ cells: [] }], { widths: [1] }),
      docx.table([{ cells: [] }], { widths: [1], width: 5000, align: 'center' }),
    ]);
    expect(tags(doc.body, 'w:tblW').map((width) => attr(width, 'w:w'))).toEqual(['9026', '9026']);
    expect(attr(tags(doc.body, 'w:tblPr')[1].getElementsByTagName('w:jc')[0], 'w:val')).toBe('center');
  });

  it('fill a short row with an empty cell to the end of the grid and an empty cell with a paragraph', async () => {
    const doc = await quiz((docx) => [docx.table([{ cells: [{ parts: [] }] }], { widths: [1, 1, 2] })]);
    const cells = tags(doc.body, 'w:tc');
    expect(cells).toHaveLength(2);
    expect(attr(cells[1].getElementsByTagName('w:gridSpan')[0], 'w:val')).toBe('2');
    expect(cells.map((cell) => kids(cell))).toEqual([
      ['w:tcPr', 'w:p'],
      ['w:tcPr', 'w:p'],
    ]);
  });

  it('write a table inside a cell, which then ends with a paragraph, and part two tables that touch', async () => {
    const doc = await quiz((docx) => {
      const inner = () => docx.table([{ cells: [{ parts: [docx.paragraph([docx.run('inner')])] }] }], { widths: [1] });
      return [docx.table([{ cells: [{ parts: [docx.paragraph([docx.run('outer')]), inner(), inner()] }] }], { widths: [1], width: 300 })];
    });
    const [outer, inner] = tags(doc.body, 'w:tbl');
    expect(inner.parentElement?.tagName).toBe('w:tc');
    expect(kids(inner.parentElement!)).toEqual(['w:tcPr', 'w:p', 'w:tbl', 'w:p', 'w:tbl', 'w:p']);
    expect(attr(outer.getElementsByTagName('w:tblW')[0], 'w:w')).toBe('4500');
    expect(attr(inner.getElementsByTagName('w:tblW')[0], 'w:w')).toBe(String(4500 - 216));
  });

  it('run right to left in a right to left document, but for a table that says left to right and the tables in it', async () => {
    const doc = await quiz(
      (docx) => {
        const line = (text: string) => docx.paragraph([docx.run(text)], { align: 'start' });
        const inner = docx.table([{ cells: [{ parts: [line('inner')], borders: { start: true } }] }], { widths: [1] });
        return [
          line('top'),
          docx.table([{ cells: [{ parts: [line('rtl')], borders: { start: true } }] }], { widths: [1] }),
          docx.table([{ cells: [{ parts: [line('ltr'), inner], borders: { end: true } }] }], { widths: [1], direction: 'ltr' }),
        ];
      },
      { direction: 'rtl' },
    );
    const bidi = (text: string) => {
      const [element] = doc.paragraph(text).element.getElementsByTagName('w:bidi');
      return element ? (attr(element, 'w:val') ?? 'on') : 'none';
    };
    expect(['top', 'rtl', 'ltr', 'inner'].map(bidi)).toEqual(['on', 'on', '0', '0']);
    expect(['top', 'rtl', 'ltr', 'inner'].map((text) => doc.paragraph(text).align)).toEqual(['left', 'left', 'left', 'left']);
    const tables = tags(doc.body, 'w:tbl');
    expect(tables.map((table) => kids(child(table, 'w:tblPr')).includes('w:bidiVisual'))).toEqual([true, false, false]);
    expect(tables.map((table) => kids(table.getElementsByTagName('w:tcBorders')[0]))).toEqual([['w:left'], ['w:right'], ['w:left']]);
  });

  it('write no direction in a left to right document but for a table that says right to left', async () => {
    const doc = await quiz((docx) => {
      const line = (text: string) => docx.paragraph([docx.run(text)], { align: 'start' });
      return [
        line('top'),
        docx.table([{ cells: [{ parts: [line('ltr')], borders: { start: true } }] }], { widths: [1], direction: 'ltr' }),
        docx.table([{ cells: [{ parts: [line('rtl')], borders: { start: true } }] }], { widths: [1], direction: 'rtl', align: 'start' }),
      ];
    });
    expect(['top', 'ltr', 'rtl'].map((text) => doc.paragraph(text).element.getElementsByTagName('w:bidi').length)).toEqual([0, 0, 1]);
    const [ltr, rtl] = tags(doc.body, 'w:tbl');
    expect(kids(child(ltr, 'w:tblPr'))).not.toContain('w:bidiVisual');
    expect(kids(child(rtl, 'w:tblPr'))).toEqual(['w:bidiVisual', 'w:tblW', 'w:jc', 'w:tblBorders', 'w:tblLayout']);
    expect(attr(child(child(rtl, 'w:tblPr')!, 'w:jc'), 'w:val')).toBe('left');
    expect([ltr, rtl].map((table) => kids(table.getElementsByTagName('w:tcBorders')[0]))).toEqual([['w:left'], ['w:left']]);
  });
});

describe('the start and end of the kit in a right to left document', () => {
  it('write a start border as left and an end border as right in every table, as Word reads them', async () => {
    const doc = await quiz(
      (docx) =>
        (['rtl', 'ltr'] as const).map((direction) => docx.table([{ cells: [{ parts: [], borders: { start: true, end: true } }] }], { widths: [1], direction })),
      { direction: 'rtl' },
    );
    expect(tags(doc.body, 'w:tcBorders').map(kids)).toEqual([
      ['w:left', 'w:right'],
      ['w:left', 'w:right'],
    ]);
  });

  it('align a table by its own direction, start as left and end as right', async () => {
    const doc = await quiz(
      (docx) =>
        (['rtl', 'ltr'] as const).flatMap((direction) =>
          (['start', 'end'] as const).map((align) => docx.table([{ cells: [] }], { widths: [1], width: 100, align, direction })),
        ),
      { direction: 'rtl' },
    );
    expect(tags(doc.body, 'w:tblPr').map((props) => attr(child(props, 'w:jc'), 'w:val'))).toEqual(['left', 'right', 'left', 'right']);
  });
});

const EMU_PER_PIXEL = 9525;

function png(width: number, height: number): Uint8Array {
  const bytes = Uint8Array.from(Buffer.from(FIXTURE_PNG.base64, 'base64')).slice(0, 33);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return bytes;
}

const extents = (xml: string) => [...xml.matchAll(/<wp:extent cx="(\d+)" cy="(\d+)"\/>/g)].map(([, cx, cy]) => [Number(cx), Number(cy)]);

describe('the pictures of the kit', () => {
  it('draw a picture at the size asked, scaled down to the width of the kit, its bytes stored once', async () => {
    const data = png(1, 1);
    let width = 0;
    const doc = await quiz((docx) => {
      width = docx.width;
      const picture = (size: number) => docx.picture({ data, type: 'image/png', width: size, height: size / 2, alt: 'A chart' });
      return [docx.paragraph([picture(200)]), docx.paragraph([picture(2000)])];
    });
    const cx = Math.round(width * EMU_PER_PIXEL);
    expect(extents(doc.xml)).toEqual([
      [1905000, 952500],
      [cx, Math.round(cx / 2)],
    ]);
    expect([...doc.entries.keys()].filter((name) => name.startsWith('word/media/'))).toEqual(['word/media/image1.png']);
    const [rel] = doc.relationships.filter((item) => item.getAttribute('Target') === 'media/image1.png');
    expect(tags(doc.body, 'a:blip').map((blip) => attr(blip, 'r:embed'))).toEqual([rel.getAttribute('Id'), rel.getAttribute('Id')]);
    expect(tags(doc.body, 'wp:docPr').map((pr) => [attr(pr, 'id'), attr(pr, 'descr')])).toEqual([
      ['1', 'A chart'],
      ['2', 'A chart'],
    ]);
  });

  it('scale a picture in a cell down to the text width of the cell', async () => {
    const doc = await quiz((docx) => {
      const picture = docx.picture({ data: png(1, 1), type: 'image/png', width: 2000, height: 1000 });
      return [docx.table([{ cells: [{ parts: [docx.paragraph([picture])] }] }], { widths: [1], width: 300 })];
    });
    const cx = Math.round(((4500 - 216) / 15) * EMU_PER_PIXEL);
    expect(extents(doc.xml)).toEqual([[cx, Math.round(cx / 2)]]);
  });

  it('store a JPEG as a JPEG and write the alt text for bytes that are no PNG or JPEG', async () => {
    const doc = await quiz((docx) => [
      docx.paragraph([docx.picture({ data: Uint8Array.from([0xff, 0xd8, 0xff, 0xd9]), type: 'image/jpeg', width: 10, height: 10 })]),
      docx.paragraph([docx.picture({ data: Uint8Array.from([1, 2, 3]), type: 'image/png', width: 10, height: 10, alt: 'Broken' })]),
    ]);
    expect([...doc.entries.keys()].filter((name) => name.startsWith('word/media/'))).toEqual(['word/media/image1.jpeg']);
    expect(doc.paragraphs.map(({ text }) => text)).toEqual(['', 'Broken']);
  });
});
