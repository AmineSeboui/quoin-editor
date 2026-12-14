// @vitest-environment node
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ListTodo } from '../icons';
import { defineBlock } from '../registry';
import { QuoinView } from '../view-static/QuoinView';
import { QuoinPrint } from './QuoinPrint';

const REGIONS = { title: {}, body: {} };
const blocks = [{ id: 'c', type: 'CARD', data: { title: 'Title', body: 'Some *body*' } }];
const DRAWN = '<div>Title</div><div>Some <em>body</em></div>';

const printed = defineBlock({
  type: 'CARD',
  label: 'Card',
  icon: ListTodo,
  regions: REGIONS,
  preview: () => <p>On screen</p>,
  print: ({ Region }) => (
    <section>
      <Region name="title" />
      <Region name="body" />
    </section>
  ),
});

const previewed = defineBlock({
  type: 'CARD',
  label: 'Card',
  icon: ListTodo,
  regions: REGIONS,
  preview: ({ Region }) => (
    <article>
      <Region name="title" />
      <Region name="body" />
    </article>
  ),
});

const bare = defineBlock({ type: 'CARD', label: 'Card', icon: ListTodo, regions: REGIONS });

const print = (definition: typeof bare) =>
  renderToStaticMarkup(<QuoinPrint blocks={blocks} blockTypes={[definition]} />);

describe('QuoinPrint and a block whose definition declares regions', () => {
  it('gives its print component a Region, in place of its preview', () => {
    const html = print(printed);
    expect(html).toContain(`<section>${DRAWN}</section>`);
    expect(html).not.toContain('On screen');
  });

  it('gives its preview a Region when it has no print component, as QuoinView does', () => {
    expect(print(previewed)).toContain(`<article>${DRAWN}</article>`);
    expect(renderToStaticMarkup(<QuoinView blocks={blocks} blockTypes={[previewed]} />)).toContain(
      `<article>${DRAWN}</article>`,
    );
  });

  it('draws its regions one under the other when it has neither', () => {
    expect(print(bare)).toContain(`<div>${DRAWN}</div>`);
  });

  it('marks the block to stay whole across a page break, as every block is', () => {
    expect(print(previewed)).toMatch(/<div data-type="CARD" data-quoin-print="whole">/);
  });
});
