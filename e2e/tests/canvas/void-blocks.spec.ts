import { expect, test, type Page } from '@playwright/test';
import { axeViolations } from '../../support/axe';
import { shell } from '../../support/block';
import { inlineX } from '../../support/direction';
import { blocks, openEditor } from '../../support/editor';

const urlField = (page: Page) => page.getByRole('textbox', { name: 'Bookmark URL' });
const paragraphs = (page: Page) => page.getByRole('textbox', { name: 'Paragraph' });
const sink = (page: Page) => page.locator('[data-quoin-sink]');

async function selectBookmarkFromAbove(page: Page) {
  await openEditor(page, 'custom');
  await paragraphs(page).first().click();
  await page.keyboard.press('End');
  await page.keyboard.press('ArrowDown');
  await expect(shell(page, 'bm')).toHaveAttribute('data-selected', 'true');
  await expect(sink(page)).toBeFocused();
}

test('a custom block is node-selected by the arrows, edited on Enter, left on Escape and passed by the arrows', async ({ page }) => {
  await selectBookmarkFromAbove(page);
  await page.keyboard.press('Enter');
  await expect(urlField(page)).toBeFocused();
  await expect(urlField(page)).toHaveValue('https://quoin.dev');
  await page.keyboard.press('End');
  await page.keyboard.type('/docs');
  await expect.poll(async () => (await blocks(page)).map((block) => block.data)).toEqual([
    { markdown: 'Paragraph above' },
    { url: 'https://quoin.dev/docs' },
    { markdown: 'Paragraph below' },
  ]);
  await page.keyboard.press('Escape');
  await expect(urlField(page)).toHaveCount(0);
  await expect(shell(page, 'bm')).toContainText('https://quoin.dev/docs');
  await expect(sink(page)).toBeFocused();
  await expect(shell(page, 'bm')).toHaveAttribute('data-selected', 'true');
  await page.keyboard.press('ArrowDown');
  await expect(paragraphs(page).nth(1)).toBeFocused();
  await expect(shell(page, 'bm')).not.toHaveAttribute('data-selected');
  expect((await blocks(page)).map((block) => block.id)).toEqual(['above', 'bm', 'below']);
});

test('a click on the preview node-selects the block, and its Edit button opens the editor', async ({ page }) => {
  await openEditor(page, 'custom');
  await page.getByText('https://quoin.dev', { exact: true }).click();
  await expect(shell(page, 'bm')).toHaveAttribute('data-selected', 'true');
  await expect(sink(page)).toBeFocused();
  await expect(urlField(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Edit Bookmark' }).click();
  await expect(urlField(page)).toBeFocused();
  await paragraphs(page).nth(1).click();
  await expect(urlField(page)).toHaveCount(0);
  await expect(paragraphs(page).nth(1)).toBeFocused();
});

test('the Edit button sits at the end of the block, where its lines end', async ({ page }) => {
  await openEditor(page, 'custom');
  const block = shell(page, 'bm').getByRole('group', { name: 'Bookmark' });
  await block.hover();
  const button = (await page.getByRole('button', { name: 'Edit Bookmark' }).boundingBox())!;
  const box = (await block.boundingBox())!;
  const width = page.viewportSize()!.width;
  expect(inlineX(button, width) + button.width).toBeCloseTo(inlineX(box, width) + box.width, 0);
});

test('a drag across text inside an open editor leaves the editor open', async ({ page }) => {
  await selectBookmarkFromAbove(page);
  await page.keyboard.press('Enter');
  await expect(urlField(page)).toBeFocused();
  const hint = (await page.getByText('Paste the address of the page to bookmark.').boundingBox())!;
  const y = hint.y + hint.height / 2;
  await page.mouse.move(hint.x + 4, y);
  await page.mouse.down();
  await page.mouse.move(hint.x + 14, y, { steps: 5 });
  await page.mouse.up();
  await expect(urlField(page)).toBeVisible();
  await expect(page.locator('[data-quoin-dragging]')).toHaveCount(0);
});

test('a click in the field of an always-editing block closes the block menu and leaves the field focused', async ({
  page,
}) => {
  await openEditor(page, 'pinned');
  await paragraphs(page).click();
  await page.keyboard.press('End');
  await paragraphs(page).hover();
  await page.getByRole('button', { name: 'Drag to move, click for options' }).click();
  await expect(page.getByRole('menu')).toBeVisible();
  const field = page.getByRole('textbox', { name: 'Note text' });
  await field.click();
  await expect(page.getByRole('menu')).toHaveCount(0);
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await expect(field).toBeFocused();
  await page.keyboard.press('End');
  await page.keyboard.type('!');
  await expect.poll(async () => (await blocks(page)).map((block) => block.data)).toEqual([
    { note: 'Pinned!' },
    { markdown: 'Paragraph below' },
  ]);
});

test('a custom block has no accessibility violations at rest or while it is edited', async ({ page }) => {
  await selectBookmarkFromAbove(page);
  expect(await axeViolations(page)).toEqual([]);
  await page.keyboard.press('Enter');
  await expect(urlField(page)).toBeFocused();
  expect(await axeViolations(page)).toEqual([]);
});
