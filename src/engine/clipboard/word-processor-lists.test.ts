// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { fromHTML } from './from-html';

const markdownOf = (html: string) => {
  let n = 0;
  return fromHTML(html, { newId: () => `d${++n}` }).map(
    (block) => '  '.repeat(block.indent ?? 0) + (block.type === 'MARKDOWN' ? block.data.markdown : `<${block.type}>`),
  );
};

describe('fromHTML task boxes', () => {
  it('reads a line that opens with a ballot box as a task', () => {
    expect(markdownOf('<p>☐ a</p><p><span style="font-family:\'MS Gothic\'">☒</span> <b>b</b></p><ul><li>☑c</li></ul><ol><li>☐ d</li></ol>')).toEqual([
      '- [ ] a',
      '- [x] **b**',
      '- [x] c',
      '- [ ] d',
    ]);
  });

  it('leaves a box inside a line, in a heading or in a quote', () => {
    expect(markdownOf('<p>a ☐ b</p><h2>☐ c</h2><blockquote>☐ d</blockquote>')).toEqual(['a ☐ b', '## ☐ c', '> ☐ d']);
  });

  it.each(['checkbox', 'case à cocher'])('reads the checklists of Google Docs, whose box is a %s', (role) => {
    const item = (checked: boolean) =>
      `<li role="checkbox" aria-checked="${checked}"><img src="data:image/png;base64,AA" aria-roledescription="${role}"><p role="presentation">${checked}</p></li>`;
    expect(markdownOf(`<ul>${item(false)}${item(true)}</ul>`)).toEqual(['- [ ] false', '- [x] true']);
  });

  it('reads an item that opens with the brackets of a markdown task as a task', () => {
    expect(markdownOf('<ul><li>[ ]  a</li><li>[x]  <b>b</b></li><li>[X] c</li></ul><p>[ ] d</p>')).toEqual([
      '- [ ] a',
      '- [x] **b**',
      '- [x] c',
      '- [ ] d',
    ]);
  });

  it('leaves brackets inside a line or around other words', () => {
    expect(markdownOf('<ul><li>a [ ] b</li><li>[y] c</li><li>[] d</li></ul>')).toEqual([
      '- a \\[ \\] b',
      '- \\[y\\] c',
      '- \\[\\] d',
    ]);
  });
});

describe('fromHTML Word lists with box bullets', () => {
  const item = (font: string, marker: string, text: string) =>
    `<p class=MsoListParagraph style='mso-list:l0 level1 lfo1'><span style='font-family:${font}'>` +
    `<span style='mso-list:Ignore'>${marker}<span style='font:7.0pt "Times New Roman"'>&nbsp; </span></span></span>${text}</p>`;

  it.each([
    ['Wingdings', 'o', false],
    ['Wingdings', 'p', false],
    ['Wingdings', 'q', false],
    ['Wingdings', 'r', false],
    ['Wingdings', '¨', false],
    ['Wingdings', 'x', true],
    ['Wingdings', 'ý', true],
    ['Wingdings', 'þ', true],
    ['"Wingdings 2"', '*', false],
    ['"Wingdings 2"', '£', false],
    ['"Wingdings 2"', 'Q', true],
    ['"Wingdings 2"', 'R', true],
    ['"Wingdings 2"', 'S', true],
    ['"Wingdings 2"', 'T', true],
    ['"Segoe UI Symbol",sans-serif', '☐', false],
    ['"MS Gothic"', '☒', true],
    ['Arial', '☑', true],
  ])('reads a bullet of %s drawn as %s as a task', (font, marker, checked) => {
    expect(markdownOf(item(font, marker, 'a'))).toEqual([checked ? '- [x] a' : '- [ ] a']);
  });

  it('keeps every other bullet of those fonts a bullet', () => {
    const others = [
      item('Wingdings', 'n', 'a'),
      item('Wingdings', '§', 'b'),
      item('Wingdings', 'ü', 'c'),
      item('"Wingdings 2"', 'q', 'd'),
      item('"Courier New"', 'o', 'e'),
      item('Symbol', '·', 'f'),
    ];
    expect(markdownOf(others.join(''))).toEqual(['- a', '- b', '- c', '- d', '- e', '- f']);
  });
});

describe('fromHTML lists of Word on the web', () => {
  it('nests an item by its level', () => {
    const item = (level: string, text: string) => `<div><ul><li data-aria-level="${level}"><p>${text}</p></li></ul></div>`;
    expect(markdownOf(item('1', 'a') + item('2', 'b') + item('3', 'c') + item('x', 'd') + item('40', 'e'))).toEqual([
      '- a',
      '  - b',
      '    - c',
      '- d',
      '                - e',
    ]);
  });
});
