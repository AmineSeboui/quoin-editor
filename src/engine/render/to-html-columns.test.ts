import { describe, expect, it } from 'vitest';
import type { QuoinBlock } from '../model/quoin-block';
import { toHTML } from './to-html';

const md = (id: string, markdown: string): QuoinBlock => ({ id, type: 'MARKDOWN', data: { markdown } });
const marker = (id: string, type: string, data: Record<string, unknown> = {}): QuoinBlock => ({ id, type, data });
const column = (width: number, html: string) =>
  `<div data-column="" style="flex:${width} 1 calc((var(--quoin-columns-stack, 30rem) - 100%) * 999);min-width:0">${html}</div>`;
const row = (count: number, html: string) =>
  `<div data-columns="${count}" style="display:flex;flex-wrap:wrap;column-gap:2rem;row-gap:1rem">${html}</div>`;

describe('toHTML columns', () => {
  it('draws the columns of a group side by side, each as wide as its stored fraction', () => {
    const blocks = [
      md('p', 'Before'),
      marker('s', 'COLUMNS', { widths: [1, 2] }),
      md('a', 'Left'),
      marker('b', 'COLUMN_BREAK'),
      md('l1', '- one'),
      md('l2', '- two'),
      marker('e', 'COLUMNS_END'),
      md('q', 'After'),
    ];
    expect(toHTML(blocks)).toBe(
      '<p>Before</p>' +
        row(2, column(0.3333, '<p>Left</p>') + column(0.6667, '<ul><li>one</li><li>two</li></ul>')) +
        '<p>After</p>',
    );
  });

  it('draws a marker outside a whole group as nothing, and the blocks of a group whose end is gone in the flow', () => {
    const blocks = [md('a', 'A'), marker('b', 'COLUMN_BREAK'), marker('s', 'COLUMNS'), md('c', 'C'), marker('x', 'COLUMN_BREAK'), md('d', 'D')];
    expect(toHTML(blocks)).toBe('<p>A</p><p>C</p><p>D</p>');
  });
});
