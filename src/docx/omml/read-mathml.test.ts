import { describe, expect, it } from 'vitest'
import { readMathml } from './read-mathml'

describe('readMathml', () => {
  it('reads a token', () => {
    expect(readMathml('<math><mi>x</mi></math>')).toEqual({
      name: 'math',
      attrs: {},
      children: [{ name: 'mi', attrs: {}, children: [{ text: 'x' }] }],
    })
  })

  it('reads attributes in both quote styles', () => {
    const node = readMathml(`<math xmlns="http://www.w3.org/1998/Math/MathML" display='block'><mi>x</mi></math>`)
    expect(node).toMatchObject({
      attrs: { xmlns: 'http://www.w3.org/1998/Math/MathML', display: 'block' },
    })
  })

  it('decodes entities', () => {
    const node = readMathml('<math><mo>&lt;&gt;&amp;&quot;&#x2192;&#8594;</mo></math>')
    expect(node).toMatchObject({ children: [{ children: [{ text: '<>&"→→' }] }] })
  })

  it('refuses an unknown entity', () => {
    expect(readMathml('<math><mo>&nope;</mo></math>')).toBeNull()
  })

  it('drops whitespace between elements and keeps it in tokens', () => {
    const node = readMathml('<math>\n  <mrow> <mtext> a  b </mtext> </mrow>\n</math>')
    expect(node).toEqual({
      name: 'math',
      attrs: {},
      children: [
        {
          name: 'mrow',
          attrs: {},
          children: [{ name: 'mtext', attrs: {}, children: [{ text: ' a  b ' }] }],
        },
      ],
    })
  })

  it('keeps invisible operators and non breaking spaces as text', () => {
    const node = readMathml('<math><mo>&#x2061;</mo><mtext>&#xa0;</mtext></math>')
    expect(node).toMatchObject({
      children: [{ children: [{ text: '⁡' }] }, { children: [{ text: ' ' }] }],
    })
  })

  it('keeps semantics and drops annotation', () => {
    const node = readMathml(
      '<math><semantics><mrow><mi>x</mi></mrow><annotation encoding="application/x-tex">x</annotation></semantics></math>',
    )
    expect(node).toEqual({
      name: 'math',
      attrs: {},
      children: [
        {
          name: 'semantics',
          attrs: {},
          children: [
            { name: 'mrow', attrs: {}, children: [{ name: 'mi', attrs: {}, children: [{ text: 'x' }] }] },
          ],
        },
      ],
    })
  })

  it('reads self closing elements', () => {
    expect(readMathml('<math><mspace width="1em"/></math>')).toMatchObject({
      children: [{ name: 'mspace', attrs: { width: '1em' }, children: [] }],
    })
  })

  it('refuses malformed input', () => {
    expect(readMathml('<math><mi>x</math>')).toBeNull()
    expect(readMathml('<math><mi>x</mo></math>')).toBeNull()
    expect(readMathml('<math><mi>x</mi>')).toBeNull()
    expect(readMathml('<math><mi x>x</mi></math>')).toBeNull()
  })

  it('refuses text outside math and other roots', () => {
    expect(readMathml('hi<math><mi>x</mi></math>')).toBeNull()
    expect(readMathml('<math><mi>x</mi></math>tail')).toBeNull()
    expect(readMathml('<span><math><mi>x</mi></math></span>')).toBeNull()
    expect(readMathml('')).toBeNull()
  })

  it('refuses text directly inside a layout element', () => {
    expect(readMathml('<math><mrow>x</mrow></math>')).toBeNull()
  })
})
