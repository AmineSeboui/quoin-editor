// @vitest-environment node
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { card, quiz, quizBlock } from '../blocks/test-support/quiz';
import { toHTML } from '../engine/render/to-html';
import { QuoinView } from './QuoinView';

const renderMath = (latex: string) => `<i>${latex}</i>`;

describe('QuoinView and a block whose definition declares regions', () => {
  it('gives its preview a Region that draws the markdown of each region', () => {
    const blocks = [quizBlock('q', 'Which is **bold**?', ['$x^2$', 'b'])];
    const html = renderToStaticMarkup(<QuoinView blocks={blocks} blockTypes={[quiz]} renderMath={renderMath} />);
    expect(html).toContain('<div>Which is <strong>bold</strong>?</div>');
    expect(html).toContain('<ul aria-label="Options"><li><div>');
    expect(html).toContain('<span data-math="" dir="ltr"><i>x^2</i></span>');
    expect(html).toContain('<li><div>b</div></li>');
  });

  it('draws the regions one under the other for a definition with no preview', () => {
    const blocks = [{ id: 'c', type: 'CARD', data: { title: 'Title', body: 'Some *body*' } }];
    const html = renderToStaticMarkup(<QuoinView blocks={blocks} blockTypes={[card]} />);
    expect(html).toContain('<div><div>Title</div><div>Some <em>body</em></div></div>');
  });

  it('leaves toHTML, which has no definitions, drawing the block as an empty element', () => {
    expect(toHTML([quizBlock('q', 'Which?', ['a', 'b'])])).toBe('<div data-type="QUIZ"></div>');
  });
});
