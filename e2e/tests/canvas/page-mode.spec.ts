import { expect, test, type Page } from '@playwright/test';
import { rightToLeft } from '../../support/direction';
import { pageHolding, printedPages } from '../../support/printed-pdf';

// A4 at 96 pixels an inch, with the default margin of an inch.
const MARGIN = 96;

type Box = { top: number; bottom: number; left: number; right: number };

type Laid = {
  sheets: (Box & { header: string | null; footer: string | null })[];
  blocks: (Box & { id: string })[];
  inColumns: (Box & { id: string })[];
  asides: (Box & { block: string })[];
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
    return {
      sheets: [...root.querySelectorAll('.quoin-page-sheet')].map((sheet) => ({
        ...box(sheet),
        header: sheet.querySelector('.quoin-page-header')?.textContent ?? null,
        footer: sheet.querySelector('.quoin-page-footer')?.textContent ?? null,
      })),
      blocks: [...root.querySelectorAll<HTMLElement>(':scope > [data-quoin-block], :scope > [data-quoin-columns]')].map(
        (laid) => ({ id: laid.dataset.blockId ?? laid.dataset.quoinColumns!, ...box(laid) }),
      ),
      inColumns: [...root.querySelectorAll<HTMLElement>('[data-quoin-column] > [data-quoin-block]')].map((shell) => ({
        id: shell.dataset.blockId!,
        ...box(shell),
      })),
      asides: [...root.querySelectorAll<HTMLElement>('.quoin-page-aside')].map((aside) => ({
        block: aside.dataset.block!,
        ...box(aside),
      })),
      root: { left: origin.left, right: origin.right },
    };
  });

const sheetOf = ({ sheets }: Laid, top: number) => sheets.findIndex((sheet) => top >= sheet.top && top < sheet.bottom);

const outsideTheText = (laid: Laid) =>
  laid.blocks
    .filter(({ top, bottom }) => {
      const sheet: Laid['sheets'][number] | undefined = laid.sheets[sheetOf(laid, top)];
      return !sheet || top < sheet.top + MARGIN - 1 || bottom > sheet.bottom - MARGIN + 1;
    })
    .map(({ id }) => id);

test('lays the document out on sheets, each block inside the text of one, a page break ending its page', async ({ page }) => {
  await openPages(page);
  const laid = await laidOut(page);
  expect(laid.sheets.length).toBeGreaterThan(2);
  expect(outsideTheText(laid)).toEqual([]);
  const after = laid.blocks.find(({ id }) => id === 'p3')!;
  expect(sheetOf(laid, after.top)).toBe(1);
  expect(after.top).toBeCloseTo(laid.sheets[1].top + MARGIN, 0);
  expect(laid.sheets.map(({ header }) => header)).toEqual(laid.sheets.map(() => 'Running head'));
  expect(laid.sheets.map(({ footer }) => footer)).toEqual(laid.sheets.map((_, at) => (at === 0 ? 'First foot' : null)));
  const noted = laid.blocks.find(({ id }) => id === 'p5')!;
  const note = laid.asides.find(({ block }) => block === 'p5')!;
  expect(note.top).toBeCloseTo(noted.top, 0);
  if (rightToLeft()) expect(note.right).toBeLessThanOrEqual(laid.root.left + MARGIN + 1);
  else expect(note.left).toBeGreaterThanOrEqual(laid.root.right - MARGIN - 1);
});

test('moves a group of columns whole to the top of the next sheet, its columns side by side', async ({ page }) => {
  await openPages(page);
  const laid = await laidOut(page);
  expect(outsideTheText(laid)).toEqual([]);
  const at = laid.blocks.findIndex(({ id }) => id === 'columns');
  const [before, row] = laid.blocks.slice(at - 1, at + 1);
  expect(sheetOf(laid, row.top)).toBe(sheetOf(laid, before.top) + 1);
  expect(row.top).toBeCloseTo(laid.sheets[sheetOf(laid, row.top)].top + MARGIN, 0);
  const shell = (id: string) => laid.inColumns.find((block) => block.id === id)!;
  expect(shell('c0').top).toBeCloseTo(shell('c4').top, 0);
  expect(rightToLeft() ? shell('c4').right <= shell('c0').left : shell('c0').right <= shell('c4').left).toBe(true);
  expect(laid.inColumns.filter(({ top, bottom }) => top < row.top || bottom > row.bottom)).toEqual([]);
  expect(laid.asides.find(({ block }) => block === 'c5')!.top).toBeCloseTo(shell('c5').top, 0);
});

test('lays the pages out again as the text grows', async ({ page }) => {
  await openPages(page);
  const before = await laidOut(page);
  await page.locator('[data-block-id="p4"] [data-quoin-host]').click();
  for (let line = 0; line < 12; line++) await page.keyboard.press('Enter');
  await expect.poll(async () => (await laidOut(page)).blocks.length).toBe(before.blocks.length + 12);
  await expect.poll(async () => outsideTheText(await laidOut(page))).toEqual([]);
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
  for (const block of laid.inColumns) {
    const at = 100 + Number(block.id.slice(1));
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
