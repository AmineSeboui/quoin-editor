// @vitest-environment node
import fc from 'fast-check';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { arbitraryBlocks } from '../engine/blocks/blocks-arbitrary';
import { QuoinView } from '../view-static/QuoinView';
import { QuoinPrint } from './QuoinPrint';

const content = (html: string) => html.slice(html.indexOf('<div class="quoin-view">'), html.lastIndexOf('</td></tr></tbody>'));
const unmarked = (html: string) => html.replace(/ data-quoin-print="(whole|split)"/g, '');

describe('QuoinPrint', () => {
  it('sizes the paper and sets its margins as space the table repeats on every page', () => {
    const html = renderToStaticMarkup(<QuoinPrint blocks={[]} />);
    expect(html).toContain('<style>@page{size:595.28pt 841.89pt;margin:0}@media print{body{margin:0}}</style>');
    expect(html).toContain('<thead aria-hidden="true"><tr><td style="height:72pt"></td></tr></thead>');
    expect(html).toContain('<tfoot aria-hidden="true"><tr><td style="height:72pt"></td></tr></tfoot>');
    expect(html).toMatch(/^<div class="quoin-print" data-page="a4" style="width:595.28pt">/);
    expect(html).toContain('<td style="padding-left:72pt;padding-right:72pt">');
  });

  it('takes the page size and margins of the PDF export', () => {
    const html = renderToStaticMarkup(<QuoinPrint blocks={[]} pageSize="letter" margin={{ top: 36, left: 50 }} />);
    expect(html).toContain('@page{size:612pt 792pt;margin:0}');
    expect(html).toContain('<thead aria-hidden="true"><tr><td style="height:36pt"></td></tr></thead>');
    expect(html).toContain('<td style="padding-left:50pt;padding-right:72pt">');
    expect(html).toContain('data-page="letter" style="width:612pt"');
  });

  it('draws a header and a footer in the margins, on every page or the first only', () => {
    const html = renderToStaticMarkup(
      <QuoinPrint blocks={[]} margin={40} header={{ content: <b>Title</b> }} footer={{ content: <i>End</i>, pages: 'first' }} />,
    );
    expect(html).toContain(
      '<div class="quoin-print-header" data-pages="every" style="height:40pt;padding-left:40pt;padding-right:40pt"><b>Title</b></div>',
    );
    expect(html).toContain(
      '<div class="quoin-print-footer" data-pages="first" style="height:40pt;padding-left:40pt;padding-right:40pt;top:801.89pt"><i>End</i></div>',
    );
  });

  it('keeps a group of columns whole across a page break unless COLUMNS may split', () => {
    const blocks = [
      { id: 'g', type: 'COLUMNS', data: {} },
      { id: 'a', type: 'MARKDOWN', data: { markdown: 'Left' } },
      { id: 'k', type: 'COLUMN_BREAK', data: {} },
      { id: 'b', type: 'MARKDOWN', data: { markdown: 'Right' } },
      { id: 'e', type: 'COLUMNS_END', data: {} },
    ];
    const row = (html: string) => content(html).match(/<div data-columns="2"[^>]*>/)?.[0];
    expect(row(renderToStaticMarkup(<QuoinPrint blocks={blocks} />))).toContain('data-quoin-print="whole"');
    expect(row(renderToStaticMarkup(<QuoinPrint blocks={blocks} splitBlocks={['COLUMNS']} />))).toContain('data-quoin-print="split"');
  });

  it('keeps each block whole across a page break unless its type may split', () => {
    const blocks = [
      { id: 'a', type: 'MARKDOWN', data: { markdown: 'One' } },
      { id: 'b', type: 'CODE', data: { language: '', code: 'x' } },
      { id: 'c', type: 'MARKDOWN', data: { markdown: '- item' } },
    ];
    const html = renderToStaticMarkup(<QuoinPrint blocks={blocks} splitBlocks={['CODE']} />);
    expect(content(html)).toBe(
      '<div class="quoin-view"><p data-quoin-print="whole">One</p><pre data-quoin-print="split"><code>x</code></pre>' +
        '<ul><li data-quoin-print="whole">item</li></ul></div>',
    );
  });

  it('draws the same document as QuoinView, with its direction', () => {
    fc.assert(
      fc.property(arbitraryBlocks({ extras: true }), (blocks) => {
        const html = renderToStaticMarkup(<QuoinPrint blocks={blocks} dir="rtl" />);
        expect(html).toContain('<div class="quoin-print" dir="rtl"');
        expect(unmarked(content(html))).toBe(renderToStaticMarkup(<QuoinView blocks={blocks} />));
      }),
      { numRuns: 100 },
    );
  });

  it('prints a custom block with its print component, or its preview without one', () => {
    const blocks = [{ id: 'chart', type: 'CHART', data: { points: [1, 2] } }];
    const preview = ({ data }: { data: Record<string, unknown> }) => <figure>{String(data.points)}</figure>;
    const print = ({ data, blockId }: { data: Record<string, unknown>; blockId?: string }) => <table data-id={blockId}>{String(data.points)}</table>;
    const drawn = (blockTypes: Parameters<typeof QuoinPrint>[0]['blockTypes']) =>
      content(renderToStaticMarkup(<QuoinPrint blocks={blocks} blockTypes={blockTypes} />));
    expect(drawn([{ type: 'CHART', label: 'Chart', icon: () => null, preview, print }])).toBe(
      '<div class="quoin-view"><div data-type="CHART" data-quoin-print="whole"><table data-id="chart">1,2</table></div></div>',
    );
    expect(drawn([{ type: 'CHART', label: 'Chart', icon: () => null, preview }])).toBe(
      '<div class="quoin-view"><div data-type="CHART" data-quoin-print="whole"><figure>1,2</figure></div></div>',
    );
  });

  it('calls no hook, so it renders as a server component outside any React renderer', () => {
    expect(typeof document).toBe('undefined');
    expect(() => QuoinPrint({ blocks: [{ id: 'a', type: 'MARKDOWN', data: { markdown: 'a' } }] })).not.toThrow();
  });
});

describe('the print entry', () => {
  it('exports QuoinPrint and defineBlock and nothing else at runtime', async () => {
    expect(Object.keys(await import('./index')).sort()).toEqual(['QuoinPrint', 'defineBlock']);
  });
});
