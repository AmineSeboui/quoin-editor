// @vitest-environment node
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { QuoinView } from './QuoinView';

const blocks = [
  { id: 'p', type: 'MARKDOWN', data: { markdown: 'نعتبر الدالة $f(x)=2x-1$' } },
  { id: 'm', type: 'MATH', data: { latex: '\\frac{a}{b}' } },
];
const renderMath = (latex: string) => `<k>${latex}</k>`;
const drawn = (html: string) => [...html.matchAll(/<(span|div|pre)[^>]*>/g)].map(([tag]) => tag);

describe('math in QuoinView on a right to left page', () => {
  it('runs every formula left to right, isolated from the words around it', () => {
    const html = renderToStaticMarkup(
      <div dir="rtl">
        <QuoinView blocks={blocks} renderMath={renderMath} />
      </div>,
    );
    expect(drawn(html).filter((tag) => tag.includes('data-math'))).toEqual([
      '<span data-math="" dir="ltr">',
      '<div data-math="" dir="ltr">',
    ]);
  });

  it('shows LaTeX source left to right when there is no renderer', () => {
    const html = renderToStaticMarkup(<QuoinView blocks={blocks} />);
    expect(html).toContain('<span data-math="" dir="ltr">f(x)=2x-1</span>');
    expect(html).toContain('<pre dir="ltr">\\frac{a}{b}</pre>');
  });
});
