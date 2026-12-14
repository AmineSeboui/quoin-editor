import { expect, type Locator, type Page, test } from '@playwright/test';
import type { QuoinBlock } from 'quoin-editor/dom';

const markdownOf = (blocks: readonly QuoinBlock[]) => blocks.map((block) => block.data.markdown);

const drawn = (page: Page) => page.evaluate(() => document.querySelector('quoin-view')!.blocks);

const emitted = (page: Page) => page.evaluate(() => window.__quoinDom!.changes);

const expectMarkdown = (page: Page, markdown: string[]) =>
  expect.poll(async () => markdownOf(await drawn(page))).toEqual(markdown);

async function caretAtEnd(page: Page, host: Locator) {
  const box = (await host.boundingBox())!;
  await host.click({ position: { x: box.width - 2, y: box.height / 2 } });
  await expect(host).toBeFocused();
  await page.waitForFunction(() => document.activeElement?.contains(document.getSelection()?.focusNode ?? null));
}

const paragraph = (page: Page, text: string) =>
  page.getByRole('textbox', { name: 'Paragraph' }).filter({ hasText: text });

test.beforeEach(async ({ page }) => {
  await page.goto('/dom.html');
  await page.getByRole('group', { name: 'Notes' }).waitFor();
});

test('draws each block as a labelled text box, with no React anywhere on the page', async ({ page }) => {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Notes from Monday');
  await expect(page.getByRole('textbox', { name: 'Heading 1' })).toHaveText('Notes from Monday');
  await expect(paragraph(page, 'Hello world')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Bullet list item' })).toHaveText('Ship the element');
  const reactOwned = await page.evaluate(() =>
    [...document.querySelectorAll('*')].some((element) =>
      Object.keys(element).some((key) => key.startsWith('__react')),
    ),
  );
  expect(reactOwned).toBe(false);
  const scripts = await page.evaluate(() => performance.getEntriesByType('resource').map(({ name }) => name));
  expect(scripts.filter((name) => /\/deps\/react|react-dom/.test(name))).toEqual([]);
});

test('types, splits a line with Enter and merges it back with Backspace, telling the host each time', async ({
  page,
}) => {
  await caretAtEnd(page, paragraph(page, 'Hello world'));
  await page.keyboard.type(' again');
  await expectMarkdown(page, ['# Notes from Monday', 'Hello world again', '- Ship the element']);
  await page.keyboard.press('Enter');
  await page.keyboard.type('Second');
  await expectMarkdown(page, ['# Notes from Monday', 'Hello world again', 'Second', '- Ship the element']);
  await expect(paragraph(page, 'Second')).toBeFocused();
  for (let i = 0; i <= 'Second'.length; i += 1) await page.keyboard.press('Backspace');
  await expectMarkdown(page, ['# Notes from Monday', 'Hello world again', '- Ship the element']);
  expect(markdownOf((await emitted(page)).at(-1)!)).toEqual(markdownOf(await drawn(page)));
});

test('turns a line into a heading by its markdown shortcut, and takes the edit back with undo', async ({ page }) => {
  await caretAtEnd(page, paragraph(page, 'Hello world'));
  await page.keyboard.press('Enter');
  await page.keyboard.type('## Plan');
  await expect(page.getByRole('textbox', { name: 'Heading 2' })).toHaveText('Plan');
  await expect(page.getByRole('textbox', { name: 'Heading 2' })).toBeFocused();
  await expectMarkdown(page, ['# Notes from Monday', 'Hello world', '## Plan', '- Ship the element']);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(page.getByRole('textbox', { name: 'Heading 2' })).toHaveCount(0);
  await page.keyboard.press('ControlOrMeta+z');
  await expectMarkdown(page, ['# Notes from Monday', 'Hello world', '- Ship the element']);
});

test('makes a selected word bold with Mod+B', async ({ page }) => {
  await paragraph(page, 'Hello world')
    .getByText('Hello world')
    .dblclick({ position: { x: 4, y: 4 } });
  await page.keyboard.press('ControlOrMeta+b');
  await expectMarkdown(page, ['# Notes from Monday', '**Hello** world', '- Ship the element']);
  await expect(paragraph(page, 'Hello world').locator('strong')).toHaveText('Hello');
});

test('deletes a selection that crosses blocks', async ({ page }) => {
  await caretAtEnd(page, page.getByRole('textbox', { name: 'Heading 1' }));
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Backspace');
  await expect.poll(async () => (await drawn(page)).length).toBe(1);
});

test('takes a document the host sets, and keeps an edit that a late echo of an older one would revert', async ({
  page,
}) => {
  await page.evaluate(() => {
    document.querySelector('quoin-view')!.blocks = [{ id: 'a', type: 'MARKDOWN', data: { markdown: 'Replaced' } }];
  });
  await expect(page.getByRole('textbox')).toHaveCount(2);
  await caretAtEnd(page, paragraph(page, 'Replaced'));
  await page.keyboard.type('!');
  await page.keyboard.type('?');
  await expectMarkdown(page, ['Replaced!?']);
  await page.evaluate(() => {
    const changes = window.__quoinDom!.changes;
    document.querySelector('quoin-view')!.blocks = changes.at(-2)!;
  });
  await page.keyboard.type('.');
  await expectMarkdown(page, ['Replaced!?.']);
  await expect(paragraph(page, 'Replaced')).toHaveText('Replaced!?.');
});

test('offers an emptied document one paragraph to type into', async ({ page }) => {
  await page.evaluate(() => {
    document.querySelector('quoin-view')!.blocks = [];
  });
  const empty = page.getByRole('textbox', { name: 'Paragraph' });
  await expect(empty).toHaveAttribute('data-placeholder', 'Write something');
  await empty.click();
  await page.keyboard.type('Fresh start');
  await expectMarkdown(page, ['Fresh start']);
  await expect(paragraph(page, 'Fresh start')).toBeFocused();
});
