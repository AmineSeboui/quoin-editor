import { expect, test, type Page } from '@playwright/test';
import { rightToLeft } from '../../support/direction';
import { pageHolding, printedPages } from '../../support/printed-pdf';

// A4 at 96 pixels an inch, with the default margin of an inch.
const MARGIN = 96;

type Laid = {
  sheets: { top: number; bottom: number; header: string | null; footer: string | null }[];
  blocks: { id: string; top: number; bottom: number }[];
  aside: { top: number; left: number; right: number } | null;
  root: { left: number; right: number };
};

async function openPages(page: Page) {
  await page.goto(`/page.html${rightToLeft() ? '?dir=rtl' : ''}`);
  await expect(page.locator('.quoin-page-sheet').nth(1)).toBeVisible();
}

const laidOut = (page: Page) =>
  page.evaluate((): Laid => {
    const root = document.querySelector<HTMLElement>('.quoin-editor')!;
    const origin = root.getBoundingClientRect();
    const box = (element: Element) => {
      const rect = element.getBoundingClientRect();
      return { top: rect.top - origin.top, bottom: rect.bottom - origin.top, left: rect.left, right: rect.right };
    };
    const aside = root.querySelector('.quoin-page-aside');
    return {
      sheets: [...root.querySelectorAll('.quoin-page-sheet')].map((sheet) => ({
        ...box(sheet),
        header: sheet.querySelector('.quoin-page-header')?.textContent ?? null,
        footer: sheet.querySelector('.quoin-page-footer')?.textContent ?? null,
      })),
      blocks: [...root.querySelectorAll<HTMLElement>(':scope > [data-quoin-block]')].map((shell) => ({
        id: shell.dataset.blockId!,
        ...box(shell),
      })),
      aside: aside && box(aside),
      root: { left: origin.left, right: origin.right },
    };
  });

const sheetOf = ({ sheets }: Laid, top: number) => sheets.findIndex((sheet) => top >= sheet.top && top < sheet.bottom);

function expectInsideTheText(laid: Laid) {
  for (const block of laid.blocks) {
    const sheet = laid.sheets[sheetOf(laid, block.top)];
    expect(block.top, block.id).toBeGreaterThanOrEqual(sheet.top + MARGIN - 1);
    expect(block.bottom, block.id).toBeLessThanOrEqual(sheet.bottom - MARGIN + 1);
  }
}

test('lays the document out on sheets, each block inside the text of one, a page break ending its page', async ({ page }) => {
  await openPages(page);
  const laid = await laidOut(page);
  expect(laid.sheets.length).toBeGreaterThan(2);
  expectInsideTheText(laid);
  const after = laid.blocks.find(({ id }) => id === 'p3')!;
  expect(sheetOf(laid, after.top)).toBe(1);
  expect(after.top).toBeCloseTo(laid.sheets[1].top + MARGIN, 0);
  expect(laid.sheets.map(({ header }) => header)).toEqual(laid.sheets.map(() => 'Running head'));
  expect(laid.sheets.map(({ footer }) => footer)).toEqual(laid.sheets.map((_, at) => (at === 0 ? 'First foot' : null)));
  const noted = laid.blocks.find(({ id }) => id === 'p5')!;
  expect(laid.aside!.top).toBeCloseTo(noted.top, 0);
  if (rightToLeft()) expect(laid.aside!.right).toBeLessThanOrEqual(laid.root.left + MARGIN + 1);
  else expect(laid.aside!.left).toBeGreaterThanOrEqual(laid.root.right - MARGIN - 1);
});

test('lays the pages out again as the text grows', async ({ page }) => {
  await openPages(page);
  const before = await laidOut(page);
  await page.locator('[data-block-id="p4"] [data-quoin-host]').click();
  for (let line = 0; line < 12; line++) await page.keyboard.press('Enter');
  await expect.poll(async () => (await laidOut(page)).blocks.length).toBe(before.blocks.length + 12);
  await expect.poll(async () => sheetOf(await laidOut(page), (await laidOut(page)).blocks.at(-1)!.top)).toBeGreaterThanOrEqual(
    sheetOf(before, before.blocks.at(-1)!.top),
  );
  expectInsideTheText(await laidOut(page));
});

test('prints the pages it shows', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chromium prints a page to PDF for a test to read');
  await openPages(page);
  const laid = await laidOut(page);
  const printed = await printedPages(page);
  expect(printed).toHaveLength(laid.sheets.length);
  for (const block of laid.blocks.filter(({ id }) => /^p\d+$/.test(id))) {
    const at = block.id.slice(1);
    expect(pageHolding(printed, `Start${at}x`), block.id).toBe(sheetOf(laid, block.top));
    expect(pageHolding(printed, `End${at}x`), block.id).toBe(sheetOf(laid, block.top));
  }
  for (const sheet of printed) {
    expect(sheet.at('Running head')!.top).toBeLessThan(72);
    expect(Math.min(...sheet.tops.filter((top) => top > 72))).toBeLessThan(72 + 30);
  }
  expect(pageHolding(printed, 'First foot')).toBe(0);
  expect(pageHolding(printed, 'Note')).toBe(pageHolding(printed, 'Start5x'));
});
