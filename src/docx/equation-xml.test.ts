// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import type { QuoinBlock } from '../engine/model/quoin-block';
import type { DocxRunStyle } from './index';
import { KATEX_FIXTURES } from './omml/katex-fixtures';
import { exportDocument } from './test-support/word-document';

const mathml = (latex: string) => KATEX_FIXTURES[latex];
const math = (latex: string): QuoinBlock => ({ id: 'm', type: 'MATH', data: { latex } });
const tags = (root: Element, name: string) => [...root.getElementsByTagName(name)];
const line = (markdown: string): QuoinBlock => ({ id: 'l', type: 'MARKDOWN', data: { markdown } });

describe('formulas as Word equations', () => {
  it('write a MATH block as a display equation in its paragraph', async () => {
    const doc = await exportDocument([math('\\frac{1}{2}')], { mathml });
    expect(doc.xml).toContain('xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"');
    const [para] = tags(doc.body, 'm:oMathPara');
    expect(para.parentElement?.tagName).toBe('w:p');
    expect(tags(para.children[0], 'm:f')).toHaveLength(1);
  });

  it('write a math atom as an equation between the runs of its paragraph', async () => {
    const doc = await exportDocument([line('Solve $x^2-4=0$ now')], { mathml });
    const kinds = [...tags(doc.body, 'w:p')[0].children].map(({ tagName }) => tagName);
    expect(kinds).toEqual(['w:r', 'm:oMath', 'w:r']);
  });

  it('write a formula in a table cell', async () => {
    const table: QuoinBlock = { id: 't', type: 'TABLE', data: { rows: [['$\\sqrt{x}$']], header: false } };
    const doc = await exportDocument([table], { mathml });
    const [equation] = tags(doc.body, 'm:oMath');
    expect(equation.parentElement?.parentElement?.tagName).toBe('w:tc');
    expect(tags(equation, 'm:rad')).toHaveLength(1);
  });

  it('write the LaTeX in the code style when the host throws or the formula is not read', async () => {
    const throwing = await exportDocument([math('x')], {
      mathml: () => {
        throw new Error('no');
      },
    });
    expect(throwing.run('x').props).toEqual({ rStyle: 'QuoinCodeChar' });
    const unread = await exportDocument([line('$y$')], { mathml: () => '<math><mfoo/></math>' });
    expect(unread.run('y').props).toEqual({ rStyle: 'QuoinCodeChar' });
    expect(unread.xml).not.toContain('<m:oMath');
  });

  it('write the LaTeX when the formula is empty', async () => {
    const doc = await exportDocument([math('x')], { mathml: () => '<math></math>' });
    expect(doc.run('x').props).toEqual({ rStyle: 'QuoinCodeChar' });
  });

  it('ask the host once for a formula used twice', async () => {
    const host = vi.fn(mathml);
    await exportDocument([line('$x_n$ and $x_n$')], { mathml: host });
    expect(host).toHaveBeenCalledTimes(1);
    expect(host).toHaveBeenCalledWith('x_n', false);
  });

  it('declare no math namespace without mathml', async () => {
    const doc = await exportDocument([math('\\frac{1}{2}')]);
    expect(doc.xml).not.toContain('xmlns:m=');
    expect(doc.run('\\frac{1}{2}').props).toEqual({ rStyle: 'QuoinCodeChar' });
  });
});

describe('formulas in the kit text', () => {
  const kitText = (style?: DocxRunStyle) =>
    exportDocument([{ id: 'q', type: 'QUIZ', data: {} }], { mathml, blocks: { QUIZ: (_block, docx) => [docx.paragraph([docx.text('a $x^2-4=0$ b', style)])] } });

  it('take the color of the text on every run, after its math properties and before its text', async () => {
    const doc = await kitText({ color: 'b3261e', bold: true, underline: 'dotted' });
    const runs = tags(doc.body, 'm:r');
    expect(runs.length).toBeGreaterThan(1);
    for (const run of runs) {
      const kinds = [...run.children].map(({ tagName }) => tagName);
      expect(kinds.slice(-2)).toEqual(['w:rPr', 'm:t']);
      expect(kinds.slice(0, -2).every((kind) => kind === 'm:rPr')).toBe(true);
      expect([...run.children[kinds.length - 2].children].map((prop) => `${prop.tagName} ${prop.getAttribute('w:val')}`)).toEqual(['w:color b3261e']);
    }
  });

  it('add the color after the bold of a bold text in a formula', async () => {
    const bold = () => '<math><mtext mathvariant="bold">cm</mtext></math>';
    const doc = await exportDocument([{ id: 'q', type: 'QUIZ', data: {} }], {
      mathml: bold,
      blocks: { QUIZ: (_block, docx) => [docx.paragraph([docx.text('$x$', { color: 'b3261e' })])] },
    });
    const [run] = tags(doc.body, 'm:r');
    expect([...run.children].map(({ tagName }) => tagName)).toEqual(['m:rPr', 'w:rPr', 'm:t']);
    expect([...run.children[1].children].map((prop) => `${prop.tagName} ${prop.getAttribute('w:val') ?? ''}`)).toEqual(['w:b ', 'w:color b3261e']);
  });

  it('write no Word properties in a formula of a text with no color', async () => {
    const doc = await kitText({ bold: true });
    expect(tags(doc.body, 'm:r').length).toBeGreaterThan(1);
    expect(tags(tags(doc.body, 'm:oMath')[0], 'w:rPr')).toHaveLength(0);
  });
});
