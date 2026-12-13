import { expect, test, type Page } from '@playwright/test';
import { backward, forward } from '../../support/direction';
import { blocks, caretSettled, openEditor } from '../../support/editor';

const NAMES: Readonly<Record<string, string>> = {
  '0:question': 'Question',
  '1:options:0': 'Option 1',
  '1:options:1': 'Option 2',
  '1:options:2': 'Option 3',
  '1:options:3': 'Option 4',
};

const region = (page: Page, key: string) => page.getByRole('textbox', { name: NAMES[key], exact: true });
const quiz = async (page: Page) => (await blocks(page)).find((block) => block.id === 'qz')?.data;
const head = (page: Page) =>
  page.evaluate(() => {
    const selection = window.__quoin.controller!.editor.state.selection;
    return selection?.kind === 'text' ? [selection.head.block, selection.head.region, selection.head.offset] : null;
  });

async function caretAt(page: Page, key: string, offset: number) {
  await page.evaluate((at) => window.__quoin.controller!.focus({ block: 'qz', ...at }), { region: key, offset });
  await caretSettled(page, region(page, key));
}

// Where the caret is once a key has moved it: in the editor's selection and in the region that has focus.
async function caretIsAt(page: Page, key: string, offset: number) {
  await expect(region(page, key)).toBeFocused();
  await expect.poll(() => head(page)).toEqual(['qz', key, offset]);
}

test.describe('a block whose definition declares regions', () => {
  test('takes marks and math typed in its regions and gives them back as markdown', async ({ page }) => {
    await openEditor(page, 'quiz', 'math=1');
    await expect(region(page, '0:question').locator('strong')).toHaveText('bold');
    await expect(region(page, '1:options:0').locator('.harness-math')).toHaveText('x^2');
    await caretAt(page, '0:question', 'Which is bold?'.length);
    await page.keyboard.type(' Or ');
    await page.keyboard.press('ControlOrMeta+b');
    await page.keyboard.type('this');
    await caretAt(page, '1:options:1', 'Plain'.length);
    await page.keyboard.type(' $y$');
    await expect(region(page, '1:options:1').locator('.harness-math')).toHaveText('y');
    await expect.poll(() => quiz(page)).toEqual({ question: 'Which is **bold**? Or **this**', options: ['$x^2$', 'Plain $y$'] });
  });

  test('moves between its regions with the arrows, and out of the block from the first and the last', async ({ page }) => {
    await openEditor(page, 'quiz');
    await caretAt(page, '0:question', 'Which is bold?'.length);
    await page.keyboard.press(forward());
    await caretIsAt(page, '1:options:0', 0);
    await page.keyboard.press('ArrowDown');
    await expect(region(page, '1:options:1')).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await expect(region(page, '1:options:0')).toBeFocused();
    await caretAt(page, '1:options:0', 0);
    await page.keyboard.press(backward());
    await caretIsAt(page, '0:question', 'Which is bold?'.length);
    await page.keyboard.press('ArrowUp');
    await expect.poll(async () => (await head(page))?.[0]).toBe('p');
    await caretAt(page, '1:options:1', 0);
    await page.keyboard.press('ArrowDown');
    await expect.poll(async () => (await head(page))?.[0]).toBe('r');
  });

  test('in a column, moves between its regions, leaves the block as a paragraph would, and stops Backspace at the wall', async ({
    page,
  }) => {
    await openEditor(page, 'quizColumns', 'columns=1');
    await expect(page.locator('[data-quoin-column="1"]').getByRole('textbox', { name: 'Question' })).toBeVisible();
    await caretAt(page, '0:question', 'Which is bold?'.length);
    await page.keyboard.press(forward());
    await caretIsAt(page, '1:options:0', 0);
    await page.keyboard.press('ArrowDown');
    await expect(region(page, '1:options:1')).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await expect(region(page, '1:options:0')).toBeFocused();
    await caretAt(page, '1:options:0', 0);
    await page.keyboard.press(backward());
    await caretIsAt(page, '0:question', 'Which is bold?'.length);
    await caretAt(page, '1:options:1', 'Plain'.length);
    await page.keyboard.press(forward());
    await expect.poll(async () => (await head(page))?.[0]).toBe('c');
    await caretAt(page, '1:options:1', 0);
    await page.keyboard.press('ArrowDown');
    await expect.poll(async () => (await head(page))?.[0]).toBe('c');
    await caretAt(page, '0:question', 0);
    await page.keyboard.press('ArrowUp');
    await expect.poll(async () => (await head(page))?.[0]).toBe('a');
    await caretAt(page, '0:question', 0);
    const before = await blocks(page);
    await page.keyboard.press('Backspace');
    await caretIsAt(page, '0:question', 0);
    expect(await blocks(page)).toEqual(before);
  });

  test('moves to the next and the previous region with Tab and Shift+Tab', async ({ page }) => {
    await openEditor(page, 'quiz');
    await caretAt(page, '0:question', 0);
    await page.keyboard.press('Tab');
    await caretIsAt(page, '1:options:0', 1);
    await page.keyboard.press('Tab');
    await caretIsAt(page, '1:options:1', 'Plain'.length);
    await page.keyboard.press('Tab');
    await caretIsAt(page, '1:options:1', 'Plain'.length);
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Shift+Tab');
    await caretIsAt(page, '0:question', 'Which is bold?'.length);
    expect((await blocks(page)).find((block) => block.id === 'qz')?.indent).toBeUndefined();
  });

  test('adds an option with Enter and removes an empty one with Backspace', async ({ page }) => {
    await openEditor(page, 'quiz');
    await caretAt(page, '1:options:1', 'Plain'.length);
    await page.keyboard.press('Enter');
    await caretIsAt(page, '1:options:2', 0);
    await page.keyboard.type('Third');
    await page.keyboard.press('Enter');
    await caretIsAt(page, '1:options:3', 0);
    await expect.poll(() => quiz(page)).toEqual({ question: 'Which is **bold**?', options: ['$x^2$', 'Plain', 'Third', ''] });
    await page.keyboard.press('Backspace');
    await caretIsAt(page, '1:options:2', 'Third'.length);
    await expect(region(page, '1:options:3')).toHaveCount(0);
    await expect.poll(() => quiz(page)).toEqual({ question: 'Which is **bold**?', options: ['$x^2$', 'Plain', 'Third'] });
  });

  test('draws its regions on a read-only canvas', async ({ page }) => {
    await openEditor(page, 'quiz', 'readonly=1&math=1');
    const question = page.getByRole('textbox', { name: 'question', exact: true });
    await expect(question).toHaveAttribute('contenteditable', 'false');
    await expect(question.locator('strong')).toHaveText('bold');
    await expect(page.getByRole('textbox', { name: 'options 1' }).locator('.harness-math')).toHaveText('x^2');
    await expect(page.getByRole('textbox', { name: 'options 2' })).toHaveText('Plain');
  });

  test('syncs what two pages type in its regions', async ({ page }) => {
    await openEditor(page, 'quiz', 'collab=regions&math=1');
    const bea = await page.context().newPage();
    await openEditor(bea, 'empty', 'collab=regions&seed=0&math=1');
    await expect.poll(() => quiz(bea)).toEqual(await quiz(page));
    await caretAt(page, '0:question', 0);
    await page.keyboard.type('Now: ');
    await caretAt(bea, '1:options:1', 'Plain'.length);
    await bea.keyboard.press('Enter');
    await bea.keyboard.type('Third');
    const both = { question: 'Now: Which is **bold**?', options: ['$x^2$', 'Plain', 'Third'] };
    await expect.poll(() => quiz(page)).toEqual(both);
    await expect.poll(() => quiz(bea)).toEqual(both);
    await expect(region(page, '1:options:2')).toHaveText('Third');
  });
});
