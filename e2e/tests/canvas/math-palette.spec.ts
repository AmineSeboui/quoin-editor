import { expect, test, type Page } from '@playwright/test';
import { axeViolations } from '../../support/axe';
import { forward } from '../../support/direction';
import { blocks, openEditor } from '../../support/editor';

const field = (page: Page) => page.getByRole('textbox', { name: 'LaTeX' });
const palette = (page: Page) => page.getByRole('toolbar', { name: 'Math palette' });

// From the field, Alt+F10 reaches the palette's one tab stop keeping the caret, the arrows walk it, and Enter writes
// the template where the caret was.
async function pick(page: Page, name: string) {
  await page.keyboard.press('Alt+F10');
  for (let step = 0; step < 20; step++) {
    const focused = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
    if (focused === name) break;
    await page.keyboard.press(forward());
  }
  await expect(palette(page).getByRole('button', { name, exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(field(page)).toBeFocused();
}

test('a limit over a fraction is written from the palette and the keyboard alone', async ({ page }) => {
  await openEditor(page, 'math', 'math=1');
  await page.getByRole('group', { name: 'Equation' }).click();
  await expect(field(page)).toBeFocused();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.press('Backspace');
  expect(await axeViolations(page, 'all', '[role="dialog"]')).toEqual([]);

  await pick(page, 'Limit');
  await page.keyboard.type('x');
  await page.keyboard.press('Tab');
  await page.keyboard.type('+');
  await pick(page, 'Infinity');
  await page.keyboard.press('Tab');
  await pick(page, 'Fraction');
  await page.keyboard.type('2x');
  await pick(page, 'Power');
  await page.keyboard.type('2');
  await page.keyboard.press('Tab');
  await page.keyboard.type('-1');
  await page.keyboard.press('Tab');
  await page.keyboard.type('x');
  await pick(page, 'Power');
  await page.keyboard.type('2');
  await page.keyboard.press('Tab');
  await page.keyboard.type('+3');

  const written = '\\lim_{x \\to +\\infty }\\frac{2x^{2}-1}{x^{2}+3}';
  await expect(field(page)).toHaveValue(written);
  await page.keyboard.press('ControlOrMeta+Enter');
  await expect(field(page)).toHaveCount(0);
  await expect.poll(async () => (await blocks(page)).find((block) => block.type === 'MATH')?.data.latex).toBe(written);
});
