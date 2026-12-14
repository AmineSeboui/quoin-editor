import { expect, test, type Page } from '@playwright/test';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { QuoinPrint, type QuoinPrintProps } from '../../../src/print';
import { pageHolding, printedPages, printPage } from '../../support/printed-pdf';

const WORDS = Array.from({ length: 40 }, () => 'words').join(' ');
const paragraphs = (count: number) =>
  Array.from({ length: count }, (_, at) => ({ id: `p${at}`, type: 'MARKDOWN', data: { markdown: `Start${at}x ${WORDS} End${at}x` } }));

test.skip(({ browserName }) => browserName !== 'chromium', 'Only Chromium prints a page to PDF for a test to read');

async function printed(page: Page, props: QuoinPrintProps) {
  await page.goto('/');
  await page.setContent(printPage(renderToString(createElement(QuoinPrint, props))));
  return printedPages(page);
}

test('prints on A4 with its margins, the header and footer on every page, and each block whole on one page', async ({ page }) => {
  const pages = await printed(page, {
    blocks: paragraphs(30),
    header: { content: 'Running head' },
    footer: { content: 'Running foot' },
  });
  expect(pages.length).toBeGreaterThan(1);
  for (const sheet of pages) {
    expect([Math.round(sheet.width), Math.round(sheet.height)]).toEqual([595, 842]);
    expect(sheet.at('Running head')!.top).toBeLessThan(72);
    expect(sheet.at('Running foot')!.top).toBeGreaterThan(sheet.height - 72);
    const body = sheet.tops.filter((top) => top > 72 && top < sheet.height - 72);
    expect(sheet.tops.length - body.length).toBe(2);
    expect(Math.min(...body)).toBeLessThan(72 + 30);
  }
  for (let at = 0; at < 30; at++) expect(pageHolding(pages, `End${at}x`)).toBe(pageHolding(pages, `Start${at}x`));
  expect(pages[1].at('Start')!.x).toBeCloseTo(72, 0);
});

test('prints a header on the first page alone, on letter paper with the margins asked for', async ({ page }) => {
  const pages = await printed(page, {
    blocks: paragraphs(20),
    pageSize: 'letter',
    margin: 36,
    header: { content: 'Title page', pages: 'first' },
    footer: { content: 'Footnote', pages: 'first' },
  });
  expect(pages.length).toBeGreaterThan(1);
  expect([pages[0].width, pages[0].height]).toEqual([612, 792]);
  expect(pageHolding(pages, 'Title page')).toBe(0);
  expect(pageHolding(pages, 'Footnote')).toBe(0);
  expect(pages[0].at('Footnote')!.top).toBeGreaterThan(792 - 36);
  expect(pages[1].at('Start')!.x).toBeCloseTo(36, 0);
});

test('moves a block to the next page whole unless its type may split', async ({ page }) => {
  const code = { id: 'code', type: 'CODE', data: { language: '', code: Array.from({ length: 40 }, (_, at) => `line${at}`).join('\n') } };
  const blocks = [...paragraphs(6), code];
  const whole = await printed(page, { blocks });
  expect(pageHolding(whole, 'line0')).toBe(1);
  expect(pageHolding(whole, 'line39')).toBe(1);
  const split = await printed(page, { blocks, splitBlocks: ['CODE'] });
  expect(pageHolding(split, 'line0')).toBe(0);
  expect(pageHolding(split, 'line39')).toBe(1);
});

const inColumn = (at: number) => ({ id: `c${at}`, type: 'MARKDOWN', data: { markdown: `Col${at}x ${WORDS} Fin${at}x` } });

// Two columns of `count` paragraphs each.
const columns = (count: number) => [
  { id: 'g', type: 'COLUMNS', data: {} },
  ...Array.from({ length: count }, (_, at) => inColumn(at)),
  { id: 'k', type: 'COLUMN_BREAK', data: {} },
  ...Array.from({ length: count }, (_, at) => inColumn(count + at)),
  { id: 'e', type: 'COLUMNS_END', data: {} },
];

test('prints a group of columns side by side, whole on the next page unless COLUMNS may split', async ({ page }) => {
  const blocks = [...paragraphs(7), ...columns(3)];
  const whole = await printed(page, { blocks });
  const marks = ['Col0x', 'Fin2x', 'Col3x', 'Fin5x'];
  expect(marks.map((mark) => pageHolding(whole, mark))).toEqual([1, 1, 1, 1]);
  const [left, right] = [whole[1].at('Col0x')!, whole[1].at('Col3x')!];
  expect(Math.abs(left.top - right.top)).toBeLessThan(2);
  expect(right.x).toBeGreaterThan(left.x + 100);
  const split = await printed(page, { blocks, splitBlocks: ['COLUMNS'] });
  expect(pageHolding(split, 'Col0x')).toBe(0);
  expect(pageHolding(split, 'Fin5x')).toBe(1);
});

test('starts a new page after a page break', async ({ page }) => {
  const blocks = [...paragraphs(2), { id: 'break', type: 'PAGE_BREAK', data: {} }, ...paragraphs(1).map((block) => ({ ...block, id: 'last' }))];
  const pages = await printed(page, { blocks });
  expect(pages).toHaveLength(2);
  expect(pageHolding(pages, 'Start1x')).toBe(0);
  expect(pages[1].text).toContain('Start0x');
});

test('sets a right to left document from the right margin', async ({ page }) => {
  const pages = await printed(page, { blocks: [{ id: 'a', type: 'MARKDOWN', data: { markdown: 'Short' } }], dir: 'rtl' });
  const { x } = pages[0].at('Short')!;
  expect(x).toBeGreaterThan(pages[0].width / 2);
  expect(x).toBeLessThan(pages[0].width - 72);
});
