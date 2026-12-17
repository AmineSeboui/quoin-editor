import { describe, expect, it } from 'vitest';
import { childOf, first, kids, mathText, parseOmml, valOf } from '../test-support/omml';
import { mathmlToOmml } from './mathml-to-omml';

function written(inner: string): Element {
  const xml = mathmlToOmml(`<math><mrow>${inner}</mrow></math>`);
  if (xml === null) throw new Error(`no OMML for ${inner}`);
  return parseOmml(xml);
}

const arg = (element: Element, name: string) => mathText(childOf(element, name));
const props = (element: Element, name: string) => kids(childOf(element, name));

describe('n-ary operators', () => {
  it('take the rest of the row as their body, up to a relation', () => {
    const sum = '<msubsup><mo>∑</mo><mi>k</mi><mi>n</mi></msubsup>';
    const formula = written(`${sum}<msub><mi>u</mi><mi>k</mi></msub><mo>=</mo><mi>S</mi>`);
    expect(arg(first(formula, 'm:nary'), 'm:e')).toBe('uk');
    expect(kids(formula)).toEqual(['m:nary', 'm:r', 'm:r']);
    expect(mathText(formula)).toBe('knuk=S');
  });

  it('nest when one is the body of another', () => {
    const outer = first(written('<msub><mo>∑</mo><mi>i</mi></msub><msub><mo>∑</mo><mi>j</mi></msub><mi>a</mi>'), 'm:nary');
    const inner = childOf(childOf(outer, 'm:e'), 'm:nary');
    expect([arg(outer, 'm:sub'), arg(inner, 'm:sub'), arg(inner, 'm:e')]).toEqual(['i', 'j', 'a']);
  });

  it('hide the limits they do not have, keeping their empty places', () => {
    const integral = first(written('<mo>∫</mo><mi>f</mi>'), 'm:nary');
    expect(props(integral, 'm:naryPr')).toEqual(['m:chr', 'm:limLoc', 'm:subHide', 'm:supHide']);
    expect([valOf(integral, 'm:subHide'), valOf(integral, 'm:supHide')]).toEqual(['1', '1']);
    expect(kids(integral)).toEqual(['m:naryPr', 'm:sub', 'm:sup', 'm:e']);
    expect([arg(integral, 'm:sub'), arg(integral, 'm:sup'), arg(integral, 'm:e')]).toEqual(['', '', 'f']);
    const below = first(written('<msub><mo>∬</mo><mi>D</mi></msub><mi>f</mi>'), 'm:nary');
    expect(props(below, 'm:naryPr')).toEqual(['m:chr', 'm:limLoc', 'm:supHide']);
  });

  it('place their limits beside for scripts and above and below for under and over scripts', () => {
    expect(valOf(written('<msubsup><mo>∑</mo><mi>k</mi><mi>n</mi></msubsup>'), 'm:limLoc')).toBe('subSup');
    const display = written('<munderover><mo>∑</mo><mi>k</mi><mi>n</mi></munderover><mi>k</mi>');
    expect(valOf(display, 'm:limLoc')).toBe('undOvr');
    expect([arg(first(display, 'm:nary'), 'm:sub'), arg(first(display, 'm:nary'), 'm:sup')]).toEqual(['k', 'n']);
    expect(props(first(written('<mover><mo>∏</mo><mi>n</mi></mover>'), 'm:nary'), 'm:naryPr')).toContain('m:subHide');
  });

  it('keep an empty body when they stand alone', () => {
    const sum = first(written('<mfrac><msub><mo>∑</mo><mi>k</mi></msub><mi>n</mi></mfrac>'), 'm:nary');
    expect(arg(sum, 'm:e')).toBe('');
  });
});

describe('fractions and roots', () => {
  it('write a fraction with no bar for a zero line thickness', () => {
    const binomial = first(written('<mfrac linethickness="0px"><mi>n</mi><mi>k</mi></mfrac>'), 'm:f');
    expect(kids(binomial)).toEqual(['m:fPr', 'm:num', 'm:den']);
    expect(valOf(binomial, 'm:type')).toBe('noBar');
  });

  it('write the inferred row of a square root', () => {
    expect(arg(first(written('<msqrt><mi>x</mi><mo>+</mo><mn>1</mn></msqrt>'), 'm:rad'), 'm:e')).toBe('x+1');
  });

  it.each([
    '<mfrac><mn>1</mn></mfrac>',
    '<msub><mi>x</mi></msub>',
    '<msubsup><mi>x</mi><mn>1</mn></msubsup>',
    '<mroot><mi>x</mi></mroot>',
    '<munderover><mi>x</mi><mn>1</mn></munderover>',
  ])('give null for %s, which lacks a child', (inner) => {
    expect(mathmlToOmml(`<math>${inner}</math>`)).toBeNull();
  });
});

describe('over and under scripts', () => {
  it.each([
    ['^', '\u0302'],
    ['ˉ', '\u0305'],
    ['~', '\u0303'],
    ['˙', '\u0307'],
    ['¨', '\u0308'],
    ['ˇ', '\u030C'],
    ['˘', '\u0306'],
    ['ˊ', '\u0301'],
    ['ˋ', '\u0300'],
    ['˚', '\u030A'],
    ['←', '\u20D6'],
    ['↔', '\u20E1'],
    ['\u20D7', '\u20D7'],
  ])('write the accent %s as the combining character %j', (mark, chr) => {
    const accent = first(written(`<mover accent="true"><mi>x</mi><mo>${mark}</mo></mover>`), 'm:acc');
    expect(props(accent, 'm:accPr')).toEqual(['m:chr']);
    expect([valOf(accent, 'm:chr'), arg(accent, 'm:e')]).toEqual([chr, 'x']);
  });

  it('write an overline and an underline as bars', () => {
    const segment = '<mover accent="true"><mrow><mi>A</mi><mi>B</mi></mrow><mo stretchy="true">‾</mo></mover>';
    const over = first(written(segment), 'm:bar');
    expect([kids(over), valOf(over, 'm:pos'), arg(over, 'm:e')]).toEqual([['m:barPr', 'm:e'], 'top', 'AB']);
    const under = first(written('<munder accentunder="true"><mi>x</mi><mo stretchy="true">‾</mo></munder>'), 'm:bar');
    expect(valOf(under, 'm:pos')).toBe('bot');
  });

  it('write braces as group characters, their labels as limits', () => {
    const over = first(written('<mover><mover><mi>x</mi><mo stretchy="true">⏞</mo></mover><mi>n</mi></mover>'), 'm:limUpp');
    const brace = childOf(childOf(over, 'm:e'), 'm:groupChr');
    expect(props(brace, 'm:groupChrPr')).toEqual(['m:chr', 'm:pos', 'm:vertJc']);
    expect([valOf(brace, 'm:chr'), valOf(brace, 'm:pos'), valOf(brace, 'm:vertJc')]).toEqual(['⏞', 'top', 'bot']);
    expect(arg(over, 'm:lim')).toBe('n');
    const under = first(written('<munder><munder><mi>x</mi><mo stretchy="true">⏟</mo></munder><mi>n</mi></munder>'), 'm:limLow');
    const below = childOf(childOf(under, 'm:e'), 'm:groupChr');
    expect([valOf(below, 'm:chr'), valOf(below, 'm:pos'), valOf(below, 'm:vertJc')]).toEqual(['⏟', 'bot', 'top']);
  });

  it('write other over and under scripts as upper and lower limits', () => {
    const overset = first(written('<mo><mover><mo><mo>=</mo></mo><mi>a</mi></mover></mo>'), 'm:limUpp');
    expect([kids(overset), arg(overset, 'm:e'), arg(overset, 'm:lim')]).toEqual([['m:e', 'm:lim'], '=', 'a']);
    const arrow = first(written('<mover><mo stretchy="true">→</mo><mpadded><mi>f</mi></mpadded></mover>'), 'm:limUpp');
    expect([arg(arrow, 'm:e'), arg(arrow, 'm:lim')]).toEqual(['→', 'f']);
    expect(arg(first(written('<mover accent="true"><mi>x</mi><mo>★</mo></mover>'), 'm:limUpp'), 'm:lim')).toBe('★');
    expect(arg(first(written('<munder><mi>x</mi><mi>a</mi></munder>'), 'm:limLow'), 'm:lim')).toBe('a');
    const both = first(written('<munderover><mi>x</mi><mi>a</mi><mi>b</mi></munderover>'), 'm:limUpp');
    const lower = childOf(childOf(both, 'm:e'), 'm:limLow');
    expect([arg(lower, 'm:e'), arg(lower, 'm:lim'), arg(both, 'm:lim')]).toEqual(['x', 'a', 'b']);
  });

  it('write the limits of max and the other limit names below them, and other indices as indices', () => {
    const max = first(written('<msub><mrow><mi>max</mi><mo>&#x2061;</mo></mrow><mi>x</mi></msub><mi>f</mi>'), 'm:limLow');
    expect([arg(max, 'm:e'), arg(max, 'm:lim')]).toEqual(['max', 'x']);
    const limsup = written('<msub><mrow><mi mathvariant="normal">lim&#x2009;sup</mi><mo>&#x2061;</mo></mrow><mi>n</mi></msub>');
    expect(arg(first(limsup, 'm:limLow'), 'm:e')).toBe('lim\u2009sup');
    expect(arg(first(written('<msub><mrow><mi>sin</mi><mo>&#x2061;</mo></mrow><mi>x</mi></msub>'), 'm:sSub'), 'm:e')).toBe('sin');
  });
});
