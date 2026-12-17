import { describe, expect, it } from 'vitest';
import { all, childOf, first, kids, mathText, parseOmml, runTexts, valOf } from '../test-support/omml';
import { mathmlToOmml } from './mathml-to-omml';

function written(inner: string): Element {
  const xml = mathmlToOmml(`<math><mrow>${inner}</mrow></math>`);
  if (xml === null) throw new Error(`no OMML for ${inner}`);
  return parseOmml(xml);
}

const fence = '<mo fence="true">';
const big = '<mo fence="false" stretchy="true" minsize="1.2em" maxsize="1.2em">';
const chars = (delimiter: Element) => [valOf(delimiter, 'm:begChr'), valOf(delimiter, 'm:endChr')];
const parts = (delimiter: Element) => [...delimiter.children].filter((child) => child.tagName === 'm:e').map(mathText);

const cell = (inner: string) => `<mtd><mstyle scriptlevel="0" displaystyle="false">${inner}</mstyle></mtd>`;
const row = (cells: string[]) => `<mtr>${cells.map(cell).join('')}</mtr>`;
const table = (rows: string[][], attrs = '') => `<mtable${attrs}>${rows.map(row).join('')}</mtable>`;

describe('fences', () => {
  it('split a fence at its middle delimiters when they are all the same', () => {
    const delimiter = first(written(`${fence}(</mo><mi>a</mi>${fence}|</mo><mi>b</mi>${fence})</mo>`), 'm:d');
    expect(kids(childOf(delimiter, 'm:dPr'))).toEqual(['m:begChr', 'm:sepChr', 'm:endChr']);
    expect([valOf(delimiter, 'm:sepChr'), parts(delimiter)]).toEqual(['|', ['a', 'b']]);
  });

  it('keep different middle delimiters as text inside one part', () => {
    const middles = `<mi>a</mi>${fence}|</mo><mi>b</mi>${fence}/</mo><mi>c</mi>`;
    const delimiter = first(written(`${fence}(</mo>${middles}${fence})</mo>`), 'm:d');
    expect(all(delimiter, 'm:sepChr')).toEqual([]);
    expect(parts(delimiter)).toEqual(['a|b/c']);
  });

  it('pair big delimiters, writing the bars Word stretches', () => {
    expect(chars(first(written(`${big}∣</mo><mi>x</mi>${big}∣</mo>`), 'm:d'))).toEqual(['|', '|']);
    expect(chars(first(written(`${fence}∥</mo><mi>u</mi>${fence}∥</mo>`), 'm:d'))).toEqual(['\u2016', '\u2016']);
    expect(chars(first(written(`${fence}⟨</mo><mi>u</mi>${fence}⟩</mo>`), 'm:d'))).toEqual(['⟨', '⟩']);
  });

  it('pair delimiters in the middle of a row and nest them', () => {
    const formula = written(`<mi>a</mi>${big}(</mo><mi>b</mi>${big}[</mo><mi>c</mi>${big}]</mo>${big})</mo><mi>d</mi>`);
    expect(kids(formula)).toEqual(['m:r', 'm:d', 'm:r']);
    const outer = childOf(formula, 'm:d');
    const inner = first(childOf(outer, 'm:e'), 'm:d');
    expect([chars(outer), chars(inner), parts(inner)]).toEqual([['(', ')'], ['[', ']'], ['c']]);
    expect(mathText(formula)).toBe('abcd');
  });

  it('pair a bar in the middle of a row with the next one', () => {
    const formula = written(`<mi>a</mi>${big}∣</mo><mi>x</mi>${big}∣</mo><mo>+</mo><mi>b</mi>`);
    expect(kids(formula)).toEqual(['m:r', 'm:d', 'm:r', 'm:r']);
  });

  it('write a lone bar in the middle of a row as text', () => {
    const formula = written(`<mi>P</mi><mo stretchy="false">(</mo><mi>A</mi>${big}∣</mo><mi>B</mi><mo stretchy="false">)</mo>`);
    expect(all(formula, 'm:d')).toEqual([]);
    expect(runTexts(formula)).toEqual(['P', '(', 'A', '∣', 'B', ')']);
  });

  it('read a French interval written with fences from its ends', () => {
    const interval = first(written(`${fence}]</mo><mi>a</mi><mo separator="true">;</mo><mi>b</mi>${fence}[</mo>`), 'm:d');
    expect([chars(interval), parts(interval)]).toEqual([[']', '['], ['a;b']]);
  });

  it('leave an empty side for a missing delimiter', () => {
    expect(chars(first(written(`<mi>x</mi>${fence}∣</mo>`), 'm:d'))).toEqual(['', '|']);
    expect(chars(first(written(`<mi>a</mi>${big}(</mo><mi>x</mi>`), 'm:d'))).toEqual(['(', '']);
  });

  it('write a closing delimiter with nothing to close as text', () => {
    const formula = written(`<mi>a</mi>${big})</mo><mi>b</mi>`);
    expect(all(formula, 'm:d')).toEqual([]);
    expect(runTexts(formula)).toEqual(['a', ')', 'b']);
  });

  it('read an empty fence as a missing delimiter and keep a fence of several characters as text', () => {
    expect(chars(first(written(`${fence}</mo><mi>x</mi>${fence})</mo>`), 'm:d'))).toEqual(['', ')']);
    const formula = written(`${fence}((</mo><mi>x</mi>${fence})</mo>`);
    expect(runTexts(formula)[0]).toBe('((');
    expect(chars(first(formula, 'm:d'))).toEqual(['', ')']);
  });

  it('keep plain parentheses as text', () => {
    const formula = written('<mi>f</mi><mo stretchy="false">(</mo><mi>x</mi><mo stretchy="false">)</mo>');
    expect(all(formula, 'm:d')).toEqual([]);
  });

  it('hold an n-ary operator and its body inside', () => {
    const delimiter = first(written(`${fence}(</mo><msub><mo>∑</mo><mi>k</mi></msub><mi>a</mi>${fence})</mo>`), 'm:d');
    expect(mathText(childOf(childOf(childOf(delimiter, 'm:e'), 'm:nary'), 'm:e'))).toBe('a');
  });
});

describe('tables', () => {
  it('write a system closed on the right as an equation array', () => {
    const system = first(written(`${table([['a'], ['b']].map((row) => row.map((x) => `<mi>${x}</mi>`)))}${fence}}</mo>`), 'm:d');
    expect(chars(system)).toEqual(['', '}']);
    expect(kids(childOf(childOf(system, 'm:e'), 'm:eqArr'))).toEqual(['m:e', 'm:e']);
  });

  it('write a system with conditions as a matrix with its columns aligned left', () => {
    const rows = [
      ['<mi>x</mi>', '<mtext>si </mtext><mi>x</mi>'],
      ['<mn>0</mn>', '<mtext>sinon</mtext>'],
    ];
    const system = first(written(`${fence}{</mo>${table(rows, ' columnalign="left left"')}`), 'm:d');
    const matrix = childOf(childOf(system, 'm:e'), 'm:m');
    expect(kids(matrix)).toEqual(['m:mPr', 'm:mr', 'm:mr']);
    const columns = all(childOf(matrix, 'm:mPr'), 'm:mc');
    expect(columns.map((column) => kids(childOf(column, 'm:mcPr')))).toEqual([
      ['m:count', 'm:mcJc'],
      ['m:count', 'm:mcJc'],
    ]);
    expect(columns.map((column) => [valOf(column, 'm:count'), valOf(column, 'm:mcJc')])).toEqual([
      ['1', 'left'],
      ['1', 'left'],
    ]);
  });

  it('repeat the last column alignment and write centred columns with no properties', () => {
    const aligned = first(written(table([['<mi>x</mi>', '<mn>1</mn>', '<mn>2</mn>']], ' columnalign="right left"')), 'm:m');
    expect(all(aligned, 'm:mcJc').map((jc) => jc.getAttribute('m:val'))).toEqual(['right', 'left', 'left']);
    expect(kids(first(written(table([['<mn>1</mn>']], ' columnalign="center"')), 'm:m'))).toEqual(['m:mr']);
  });

  it('pad short rows to the widest one', () => {
    const matrix = first(written(table([['<mn>1</mn>', '<mn>2</mn>'], ['<mn>3</mn>']])), 'm:m');
    expect([...matrix.children].map((row) => [...row.children].map(mathText))).toEqual([
      ['1', '2'],
      ['3', ''],
    ]);
  });

  it('give null for a labelled row, a row that is not a table row and a table with no rows', () => {
    expect(mathmlToOmml('<math><mtable><mlabeledtr><mtd><mn>1</mn></mtd></mlabeledtr></mtable></math>')).toBeNull();
    expect(mathmlToOmml('<math><mtable><mtr><mi>x</mi></mtr></mtable></math>')).toBeNull();
    expect(mathmlToOmml('<math><mtable></mtable></math>')).toBeNull();
    expect(mathmlToOmml('<math><mtr><mtd><mn>1</mn></mtd></mtr></math>')).toBeNull();
  });
});
