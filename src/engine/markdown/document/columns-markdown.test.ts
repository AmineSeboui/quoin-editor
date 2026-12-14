import { describe, expect, it } from 'vitest';
import { fromMarkdown } from '../block/from-markdown';
import { toMarkdown } from './to-markdown';

const strip = (blocks: { id: string }[]) => blocks.map(({ id: _id, ...rest }) => rest);

const columns = [
  { id: 'p', type: 'MARKDOWN', data: { markdown: 'Before' } },
  { id: 's', type: 'COLUMNS', data: { widths: [0.4, 0.6] } },
  { id: 'i', type: 'IMAGE', data: { storageKey: '', alt: 'Figure', url: 'https://x.test/f.png' } },
  { id: 'b', type: 'COLUMN_BREAK', data: {} },
  { id: 'l1', type: 'MARKDOWN', data: { markdown: '1. First' } },
  { id: 'l2', type: 'MARKDOWN', data: { markdown: '2. Second' } },
  { id: 'e', type: 'COLUMNS_END', data: {} },
  { id: 'q', type: 'MARKDOWN', data: { markdown: 'After' } },
];

describe('columns in markdown', () => {
  it('writes the columns one after the other between marker comments', () => {
    expect(toMarkdown(columns)).toBe(
      [
        'Before',
        '<!-- quoin:COLUMNS {"data":{"widths":[0.4,0.6]}} -->',
        '![Figure](https://x.test/f.png)',
        '<!-- quoin:COLUMN_BREAK {"data":{}} -->',
        '1. First\n2. Second',
        '<!-- quoin:COLUMNS_END {"data":{}} -->',
        'After',
      ].join('\n\n') + '\n',
    );
  });

  it.each([false, true])('reads the columns back from what it writes, lossless %s', (lossless) => {
    const markdown = toMarkdown(columns, { lossless });
    expect(strip(fromMarkdown(markdown)), markdown).toEqual(strip(columns));
  });

  it('closes an open list or toggle before a marker', () => {
    const blocks = [
      { id: 't', type: 'TOGGLE', data: { markdown: 'More', open: true } },
      { id: 'n', type: 'MARKDOWN', data: { markdown: 'inside' }, indent: 1 },
      { id: 's', type: 'COLUMNS', data: {} },
      { id: 'a', type: 'MARKDOWN', data: { markdown: '- item' } },
      { id: 'b', type: 'COLUMN_BREAK', data: {} },
      { id: 'c', type: 'MARKDOWN', data: { markdown: 'C' } },
      { id: 'e', type: 'COLUMNS_END', data: {} },
    ];
    expect(strip(fromMarkdown(toMarkdown(blocks)))).toEqual(strip(blocks));
  });
});
