import { expect, test, type Locator, type Page } from '@playwright/test';
import { host, shell } from '../../support/block';
import { backThroughText, backward, forward, inlineX, onward } from '../../support/direction';
import { blocks, caretSettled, openEditor } from '../../support/editor';
import { chooseCommand } from '../../support/slash';

const order = async (page: Page) =>
  (await blocks(page)).map(({ id, type }) => (type === 'MARKDOWN' || type === 'IMAGE' ? id : type));

const boxOf = async (locator: Locator) => (await locator.boundingBox())!;
const pageWidth = (page: Page) => page.evaluate(() => document.documentElement.clientWidth);

async function insertColumns(page: Page, count: 'Two' | 'Three' = 'Two') {
  await host(page, 'slot').click();
  await caretSettled(page, host(page, 'slot'));
  await chooseCommand(page, count.toLowerCase(), `${count} columns`);
}

async function moveSelected(page: Page, key: string, times = 1) {
  for (let press = 0; press < times; press++) await page.keyboard.press(`ControlOrMeta+Shift+${key}`);
}

// The image in the first column and the list in the second, side by side when both start on the same row and the
// first column is on the side where lines start.
async function expectBeside(page: Page, image: Locator, list: Locator) {
  const [picture, legend, width] = [await boxOf(image), await boxOf(list), await pageWidth(page)];
  expect(Math.abs(picture.y - legend.y)).toBeLessThan(8);
  expect(inlineX(picture, width) + picture.width).toBeLessThanOrEqual(inlineX(legend, width));
}

async function expectStacked(image: Locator, list: Locator) {
  const [picture, legend] = [await boxOf(image), await boxOf(list)];
  expect(legend.y).toBeGreaterThanOrEqual(picture.y + picture.height);
}

test('an image and a list placed side by side stay side by side after reload, read-only and in print, and stack on a narrow screen', async ({
  page,
}) => {
  await openEditor(page, 'beside', 'columns=1');
  await insertColumns(page);
  await host(page, 'p').click();
  await page.keyboard.press('ArrowDown');
  await expect(shell(page, 'img')).toHaveAttribute('data-selected', 'true');
  await moveSelected(page, 'ArrowDown', 3);
  await expect.poll(() => order(page)).toEqual(['p', 'l1', 'l2', 'COLUMNS', 'img', 'slot', 'COLUMN_BREAK', expect.any(String), 'COLUMNS_END']);
  await host(page, 'l1').click();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Shift+ArrowDown');
  await moveSelected(page, 'ArrowDown');
  await moveSelected(page, forward());
  await expect.poll(() => order(page)).toEqual(['p', 'COLUMNS', 'img', 'slot', 'COLUMN_BREAK', 'l1', 'l2', expect.any(String), 'COLUMNS_END']);
  await expectBeside(page, shell(page, 'img'), shell(page, 'l1'));

  const saved = await blocks(page);
  await page.evaluate((stored) => sessionStorage.setItem('quoin-stored', JSON.stringify(stored)), saved);
  await openEditor(page, 'stored', 'columns=1&readonly=1');
  await expect(shell(page, 'img').getByRole('img', { name: 'A red square' })).toBeVisible();
  await expect(page.locator('[data-quoin-host][contenteditable="true"]')).toHaveCount(0);
  await expectBeside(page, shell(page, 'img'), shell(page, 'l1'));

  await page.emulateMedia({ media: 'print' });
  await expectBeside(page, shell(page, 'img'), shell(page, 'l1'));
  await page.emulateMedia({ media: 'screen' });

  await page.setViewportSize({ width: 375, height: 800 });
  await expectStacked(shell(page, 'img'), shell(page, 'l1'));
});

test('a column takes typing, the arrows walk from one column to the next, Backspace stops at its start, and undo takes it away', async ({
  page,
}) => {
  await openEditor(page, 'beside', 'columns=1');
  await insertColumns(page);
  await page.keyboard.type('Left');
  const [, second] = (await blocks(page)).filter(({ type }) => type === 'MARKDOWN').slice(-2);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.type('Right');
  await expect(page.locator('[data-quoin-column="0"]')).toHaveText('Left');
  await expect(page.locator('[data-quoin-column="1"]')).toHaveText('Right');
  await expect.poll(async () => (await blocks(page)).find(({ id }) => id === second.id)?.data).toEqual({ markdown: 'Right' });
  for (let press = 0; press < 'Right'.length; press++) await page.keyboard.press(backThroughText());
  await page.keyboard.press('Backspace');
  await expect(page.locator('[data-quoin-column="1"]')).toHaveText('Right');
  await expect.poll(async () => (await order(page)).filter((entry) => entry.startsWith('COLUMN')).length).toBe(3);
  for (let press = 0; press < 6; press++) await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => order(page)).toEqual(['p', 'img', 'l1', 'l2', 'slot']);
});

test('a block dragged by its handle lands in the column under the pointer', async ({ page }) => {
  await openEditor(page, 'beside', 'columns=1');
  await insertColumns(page, 'Three');
  await page.locator('[data-quoin-columns]').scrollIntoViewIfNeeded();
  await host(page, 'l2').hover();
  const handle = page.getByRole('button', { name: 'Drag to move, click for options' });
  const grip = await boxOf(handle);
  const start = { x: grip.x + grip.width / 2, y: grip.y + grip.height / 2 };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x, start.y + 6, { steps: 2 });
  const third = await boxOf(page.locator('[data-quoin-column="2"]'));
  await page.mouse.move(third.x + third.width / 2, third.y + third.height - 2, { steps: 10 });
  await expect(page.locator('[data-quoin-drop-line]')).toBeVisible();
  await page.mouse.up();
  await expect.poll(async () => (await order(page)).slice(-3)).toEqual([expect.any(String), 'l2', 'COLUMNS_END']);
  await expect(page.locator('[data-quoin-column="2"]').locator(shell(page, 'l2'))).toHaveCount(1);
});

test('the handle in the gap shares the width of two columns, by pointer and by the arrows', async ({ page }) => {
  await openEditor(page, 'beside', 'columns=1');
  await insertColumns(page);
  const gap = page.getByRole('separator', { name: 'Column width' });
  await expect(gap).toHaveAttribute('aria-valuenow', '50');
  const widths = async () => (await blocks(page)).find(({ type }) => type === 'COLUMNS')?.data.widths as number[] | undefined;
  const before = await boxOf(page.locator('[data-quoin-column="0"]'));
  const box = await boxOf(gap);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + onward(80), box.y + box.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => (await widths())?.[0] ?? 0).toBeGreaterThan(0.55);
  expect((await boxOf(page.locator('[data-quoin-column="0"]'))).width).toBeGreaterThan(before.width + 40);
  await gap.focus();
  const dragged = (await widths())![0];
  await page.keyboard.press(backward());
  await expect.poll(async () => (await widths())![0]).toBeCloseTo(dragged - 0.05, 3);
});
