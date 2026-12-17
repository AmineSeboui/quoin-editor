import { describe, expect, it } from 'vitest';
import { mathmlToOmml } from './mathml-to-omml';

const omml = (inner: string) => mathmlToOmml(`<math>${inner}</math>`);
const run = (props: string, text: string) => `<m:r>${props === '' ? '' : `<m:rPr>${props}</m:rPr>`}<m:t>${text}</m:t></m:r>`;

describe('token runs', () => {
  it('leaves a single letter in the default italic and sets multi letter names upright', () => {
    expect(omml('<mi>x</mi>')).toBe(run('', 'x'));
    expect(omml('<mi>sin</mi>')).toBe(run('<m:sty m:val="p"/>', 'sin'));
  });

  it('sets letters upright in numbers and operators, and nothing on digits and symbols', () => {
    expect(omml('<mn>12</mn><mo>+</mo><mi mathvariant="normal">\u221E</mi>')).toBe(
      run('', '12') + run('', '+') + run('', '\u221E'),
    );
    expect(omml('<mo>mod</mo>')).toBe(run('<m:sty m:val="p"/>', 'mod'));
  });

  it.each([
    ['normal', '<m:sty m:val="p"/>'],
    ['bold', '<m:sty m:val="b"/>'],
    ['italic', '<m:sty m:val="i"/>'],
    ['bold-italic', '<m:sty m:val="bi"/>'],
    ['double-struck', '<m:scr m:val="double-struck"/><m:sty m:val="p"/>'],
    ['script', '<m:scr m:val="script"/><m:sty m:val="p"/>'],
    ['bold-script', '<m:scr m:val="script"/><m:sty m:val="b"/>'],
    ['fraktur', '<m:scr m:val="fraktur"/><m:sty m:val="p"/>'],
    ['bold-fraktur', '<m:scr m:val="fraktur"/><m:sty m:val="b"/>'],
    ['sans-serif', '<m:scr m:val="sans-serif"/><m:sty m:val="p"/>'],
    ['bold-sans-serif', '<m:scr m:val="sans-serif"/><m:sty m:val="b"/>'],
    ['sans-serif-italic', '<m:scr m:val="sans-serif"/><m:sty m:val="i"/>'],
    ['sans-serif-bold-italic', '<m:scr m:val="sans-serif"/><m:sty m:val="bi"/>'],
    ['monospace', '<m:scr m:val="monospace"/><m:sty m:val="p"/>'],
  ])('writes the %s variant with the script before the style', (variant, props) => {
    expect(omml(`<mi mathvariant="${variant}">R</mi>`)).toBe(run(props, 'R'));
  });

  it('gives null for a variant it does not write', () => {
    expect(omml('<mi mathvariant="initial">x</mi>')).toBeNull();
  });

  it('writes text as normal text, bold and italic as Word run properties after the math ones', () => {
    expect(omml('<mtext>si</mtext>')).toBe(run('<m:nor/>', 'si'));
    expect(omml('<mtext mathvariant="bold">cm</mtext>')).toBe(
      '<m:r><m:rPr><m:nor/></m:rPr><w:rPr><w:b/></w:rPr><m:t>cm</m:t></m:r>',
    );
    expect(omml('<mtext mathvariant="bold-italic">a</mtext>')).toContain('<w:rPr><w:b/><w:i/></w:rPr>');
    expect(omml('<mtext mathvariant="italic">a</mtext>')).toContain('<w:rPr><w:i/></w:rPr>');
  });

  it('writes a string literal between its quotes', () => {
    expect(omml('<ms>ab</ms>')).toBe(run('<m:nor/>', '&quot;ab&quot;'));
    expect(omml('<ms lquote="(" rquote=")">ab</ms>')).toBe(run('<m:nor/>', '(ab)'));
  });

  it('preserves leading and trailing spaces, and only then', () => {
    expect(omml('<mtext> et </mtext>')).toBe('<m:r><m:rPr><m:nor/></m:rPr><m:t xml:space="preserve"> et </m:t></m:r>');
    expect(omml('<mtext>si </mtext>')).toContain('<m:t xml:space="preserve">si </m:t>');
    expect(omml('<mtext> si</mtext>')).toContain('<m:t xml:space="preserve"> si</m:t>');
    expect(omml('<mtext>a b</mtext>')).toBe(run('<m:nor/>', 'a b'));
  });

  it('escapes the text', () => {
    expect(omml('<mo>&lt;</mo><mo>&amp;</mo>')).toBe(run('', '&lt;') + run('', '&amp;'));
  });

  it('joins the text pieces of one token', () => {
    expect(omml('<mi>a<!-- c -->b</mi>')).toBe(run('<m:sty m:val="p"/>', 'ab'));
  });

  it('drops invisible operators and the negative spaces KaTeX writes, keeping other spaces', () => {
    expect(omml('<mi>f</mi><mo>&#x2061;</mo><mo>&#x2062;</mo><mtext>&#x2009;&#x2063;</mtext>')).toBe(run('', 'f'));
    expect(omml('<mtext>&#x2009;</mtext>')).toBe('<m:r><m:rPr><m:nor/></m:rPr><m:t xml:space="preserve">\u2009</m:t></m:r>');
  });

  it('writes a token holding only elements as their row, and gives null when it mixes text and elements', () => {
    expect(omml('<mo><mo>=</mo></mo>')).toBe(run('', '='));
    expect(omml('<mo>a<mi>b</mi></mo>')).toBeNull();
  });
});

describe('spaces and phantoms', () => {
  it.each([
    ['0.1667em', ''],
    ['0.2em', ''],
    ['-1em', ''],
    ['3px', ''],
    ['0.3em', '\u2002'],
    ['0.5em', '\u2002'],
    ['1em', '\u2003'],
    ['0.8536em', '\u2003'],
    ['2em', '\u2003\u2003'],
  ])('writes a space of %s as %j', (width, text) => {
    expect(omml(`<mspace width="${width}"/>`)).toBe(text === '' ? '' : `<m:r><m:t xml:space="preserve">${text}</m:t></m:r>`);
  });

  it('writes nothing for a space with no width and gives null for a line break', () => {
    expect(omml('<mspace/>')).toBe('');
    expect(omml('<mi>x</mi><mspace linebreak="newline"></mspace><mi>y</mi>')).toBeNull();
  });

  it('writes nothing for a phantom', () => {
    expect(omml('<mi>a</mi><mphantom><mi>x</mi></mphantom>')).toBe(run('', 'a'));
  });

  it('passes styles, padding, enclosures and rows through', () => {
    const wrapped = '<mstyle mathcolor="red"><mpadded><menclose notation="box"><mrow><mi>z</mi></mrow></menclose></mpadded></mstyle>';
    expect(omml(wrapped)).toBe(run('', 'z'));
  });
});
