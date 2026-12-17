import { describe, expect, it } from 'vitest';
import { all, childOf, first, kids, mathText, parseOmml, runTexts, valOf, wrapOmml } from '../test-support/omml';
import { xmlError } from '../test-support/word-document';
import { KATEX_FIXTURES } from './katex-fixtures';
import { mathmlToOmml } from './mathml-to-omml';

function katexXml(latex: string): string {
  const fixture = KATEX_FIXTURES[latex];
  if (fixture === undefined) throw new Error(`no fixture for ${latex}`);
  const xml = mathmlToOmml(fixture);
  if (xml === null) throw new Error(`no OMML for ${latex}`);
  return xml;
}

const katex = (latex: string): Element => parseOmml(katexXml(latex));

const arg = (element: Element, name: string) => mathText(childOf(element, name));

describe('mathmlToOmml on every KaTeX fixture', () => {
  it.each(Object.entries(KATEX_FIXTURES))('writes %s as well-formed OMML with no m:oMath of its own', (_latex, mathml) => {
    const xml = mathmlToOmml(mathml);
    expect(xml).not.toBeNull();
    expect(xml).not.toBe('');
    expect(xmlError(wrapOmml(xml ?? ''))).toBeNull();
    expect(xml).not.toContain('oMath');
  });
});

describe('mathmlToOmml on KaTeX output', () => {
  it('writes fractions with their numerator and denominator', () => {
    const half = first(katex('\\frac{1}{2}'), 'm:f');
    expect(kids(half)).toEqual(['m:num', 'm:den']);
    expect([arg(half, 'm:num'), arg(half, 'm:den')]).toEqual(['1', '2']);
    const display = first(katex('\\dfrac{a+b}{c}'), 'm:f');
    expect([arg(display, 'm:num'), arg(display, 'm:den')]).toEqual(['a+b', 'c']);
  });

  it('writes powers and indices', () => {
    const square = katex('x^2-4=0');
    expect([arg(first(square, 'm:sSup'), 'm:e'), arg(first(square, 'm:sSup'), 'm:sup')]).toEqual(['x', '2']);
    expect(mathText(square)).toBe('x2\u22124=0');
    expect([arg(first(katex('x_n'), 'm:sSub'), 'm:e'), arg(first(katex('x_n'), 'm:sSub'), 'm:sub')]).toEqual(['x', 'n']);
    expect(arg(first(katex('u_{n+1}'), 'm:sSub'), 'm:sub')).toBe('n+1');
    const both = first(katex('x_1^2'), 'm:sSubSup');
    expect(kids(both)).toEqual(['m:e', 'm:sub', 'm:sup']);
    expect([arg(both, 'm:e'), arg(both, 'm:sub'), arg(both, 'm:sup')]).toEqual(['x', '1', '2']);
    expect(arg(first(katex('10^{-3}'), 'm:sSup'), 'm:sup')).toBe('\u22123');
    const prime = katex("f'(x)");
    expect([arg(first(prime, 'm:sSup'), 'm:e'), arg(first(prime, 'm:sSup'), 'm:sup')]).toEqual(['f', '\u2032']);
    expect(mathText(prime)).toBe('f\u2032(x)');
  });

  it('writes square roots with the degree hidden and other roots with it', () => {
    expect(katexXml('\\sqrt{x}')).toContain('<m:radPr><m:degHide m:val="1"/></m:radPr>');
    const square = first(katex('\\sqrt{x}'), 'm:rad');
    expect(kids(square)).toEqual(['m:radPr', 'm:deg', 'm:e']);
    expect([arg(square, 'm:deg'), arg(square, 'm:e')]).toEqual(['', 'x']);
    const cube = first(katex('\\sqrt[3]{x}'), 'm:rad');
    expect(kids(cube)).toEqual(['m:deg', 'm:e']);
    expect([arg(cube, 'm:deg'), arg(cube, 'm:e')]).toEqual(['3', 'x']);
  });

  it('writes vectors and angles as accents', () => {
    for (const [latex, base, chr] of [
      ['\\vec{u}', 'u', '\u20D7'],
      ['\\overrightarrow{AB}', 'AB', '\u20D7'],
      ['\\widehat{ABC}', 'ABC', '\u0302'],
    ]) {
      const accent = first(katex(latex), 'm:acc');
      expect(kids(accent)).toEqual(['m:accPr', 'm:e']);
      expect(valOf(accent, 'm:chr')).toBe(chr);
      expect(arg(accent, 'm:e')).toBe(base);
    }
  });

  it('writes sums and integrals as n-ary operators holding their limits and body', () => {
    const sum = first(katex('\\sum_{k=1}^{n} k'), 'm:nary');
    expect(kids(sum)).toEqual(['m:naryPr', 'm:sub', 'm:sup', 'm:e']);
    expect(valOf(sum, 'm:chr')).toBe('∑');
    expect([arg(sum, 'm:sub'), arg(sum, 'm:sup'), arg(sum, 'm:e')]).toEqual(['k=1', 'n', 'k']);
    const integral = first(katex('\\int_0^1 f(x)\\,dx'), 'm:nary');
    expect(valOf(integral, 'm:chr')).toBe('∫');
    expect([arg(integral, 'm:sub'), arg(integral, 'm:sup'), arg(integral, 'm:e')]).toEqual(['0', '1', 'f(x)\u2009dx']);
  });

  it('places the limits of an n-ary operator where KaTeX drew them, right after its character', () => {
    const display = first(katex('\\displaystyle\\sum_{k=1}^{n} k'), 'm:nary');
    expect(kids(childOf(display, 'm:naryPr'))).toEqual(['m:chr', 'm:limLoc']);
    expect(valOf(display, 'm:limLoc')).toBe('undOvr');
    expect([arg(display, 'm:sub'), arg(display, 'm:sup'), arg(display, 'm:e')]).toEqual(['k=1', 'n', 'k']);
    for (const latex of ['\\sum_{k=1}^{n} k', '\\int_0^1 f(x)\\,dx']) {
      const inline = first(katex(latex), 'm:nary');
      expect(kids(childOf(inline, 'm:naryPr'))).toEqual(['m:chr', 'm:limLoc']);
      expect(valOf(inline, 'm:limLoc')).toBe('subSup');
    }
  });

  it('writes a limit as lim with its limit below, the function after it', () => {
    const formula = katex('\\lim_{x \\to +\\infty} f(x)');
    const limit = first(formula, 'm:limLow');
    expect(kids(limit)).toEqual(['m:e', 'm:lim']);
    expect([arg(limit, 'm:e'), arg(limit, 'm:lim')]).toEqual(['lim', 'x→+∞']);
    expect(katexXml('\\lim_{x \\to +\\infty} f(x)')).toContain(
      '<m:limLow><m:e><m:r><m:rPr><m:sty m:val="p"/></m:rPr><m:t>lim</m:t></m:r></m:e><m:lim>',
    );
    expect(mathText(formula)).toBe('limx→+∞f(x)');
  });

  it('writes left and right fences as a delimiter', () => {
    const fence = first(katex('\\left( x+1 \\right)'), 'm:d');
    expect(kids(fence)).toEqual(['m:dPr', 'm:e']);
    expect(kids(childOf(fence, 'm:dPr'))).toEqual(['m:begChr', 'm:endChr']);
    expect([valOf(fence, 'm:begChr'), valOf(fence, 'm:endChr'), arg(fence, 'm:e')]).toEqual(['(', ')', 'x+1']);
  });

  it('keeps the brackets of an interval as plain characters in order', () => {
    const interval = katex(']-\\infty;2]');
    expect(all(interval, 'm:d')).toEqual([]);
    expect(runTexts(interval)).toEqual([']', '\u2212', '∞', ';', '2', ']']);
  });

  it('writes a system as an equation array in an open brace', () => {
    const system = first(katex('\\begin{cases} x+y=1 \\\\ x-y=3 \\end{cases}'), 'm:d');
    expect([valOf(system, 'm:begChr'), valOf(system, 'm:endChr')]).toEqual(['{', '']);
    const rows = childOf(childOf(system, 'm:e'), 'm:eqArr');
    expect(kids(rows)).toEqual(['m:e', 'm:e']);
    expect([...rows.children].map(mathText)).toEqual(['x+y=1', 'x\u2212y=3']);
  });

  it('writes a matrix in parentheses', () => {
    const fence = first(katex('\\begin{pmatrix} 1 & 2 \\\\ 3 & 4 \\end{pmatrix}'), 'm:d');
    expect([valOf(fence, 'm:begChr'), valOf(fence, 'm:endChr')]).toEqual(['(', ')']);
    const matrix = childOf(childOf(fence, 'm:e'), 'm:m');
    expect(kids(matrix)).toEqual(['m:mr', 'm:mr']);
    expect([...matrix.children].map((row) => [...row.children].map(mathText))).toEqual([
      ['1', '2'],
      ['3', '4'],
    ]);
  });

  it('writes double-struck letters and text', () => {
    expect(katexXml('x \\in \\mathbb{R}')).toContain('<m:r><m:rPr><m:scr m:val="double-struck"/>');
    const real = all(katex('x \\in \\mathbb{R}'), 'm:r').find((run) => mathText(run) === 'R');
    expect(real && valOf(real, 'm:scr')).toBe('double-struck');
    const length = katex('2{,}5\\,\\text{cm}');
    expect(mathText(length).startsWith('2,5')).toBe(true);
    expect(runTexts(length)).toEqual(['2,5', '\u2009', 'cm']);
    expect(katexXml('2{,}5\\,\\text{cm}')).toContain('<m:r><m:rPr><m:nor/></m:rPr><m:t>cm</m:t></m:r>');
  });

  it('writes operators, upright Greek letters and the slashes of parallel lines', () => {
    expect(mathText(katex('a \\times b \\leq c'))).toBe('a×b≤c');
    expect(katexXml('\\Delta = b^2 - 4ac')).toMatch(/^<m:r><m:rPr><m:sty m:val="p"\/><\/m:rPr><m:t>Δ<\/m:t><\/m:r>/);
    expect(mathText(katex('(MN) /\\!/ (BC)'))).toBe('(MN)//(BC)');
  });
});

describe('mathmlToOmml input', () => {
  it('takes a bare math element', () => {
    expect(mathmlToOmml('<math><mi>x</mi></math>')).toBe('<m:r><m:t>x</m:t></m:r>');
  });

  it('writes an empty formula as nothing', () => {
    expect(mathmlToOmml('<math><semantics><mrow></mrow></semantics></math>')).toBe('');
  });

  it('gives null for an element it does not write', () => {
    expect(mathmlToOmml('<math><mfoo/></math>')).toBeNull();
    expect(mathmlToOmml('<math><mrow><mi>x</mi><mmultiscripts><mi>y</mi></mmultiscripts></mrow></math>')).toBeNull();
  });

  it('gives null without a math element or for one it cannot read', () => {
    expect(mathmlToOmml('<span class="katex-error" title="ParseError">\\tag{1} x</span>')).toBeNull();
    expect(mathmlToOmml('')).toBeNull();
    expect(mathmlToOmml('<math><mi>x</math>')).toBeNull();
    expect(mathmlToOmml('</math><math>')).toBeNull();
  });
});
