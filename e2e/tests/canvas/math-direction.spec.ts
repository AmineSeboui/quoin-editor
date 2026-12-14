import { expect, test, type Locator } from '@playwright/test';
import { openEditor } from '../../support/editor';

async function readsLeftToRight(formula: Locator) {
  const lefts = await formula
    .locator('.harness-math-box')
    .evaluateAll((boxes) => boxes.map((box) => box.getBoundingClientRect().left));
  expect(new Set(lefts).size).toBe(lefts.length);
  expect(lefts).toEqual([...lefts].sort((a, b) => a - b));
}

test('a formula among right to left words reads left to right, inline and as a block', async ({ page }) => {
  await openEditor(page, 'math-arabic', 'math=boxes');
  await readsLeftToRight(page.locator('[data-quoin-atom="math"]'));
  await readsLeftToRight(page.getByRole('group', { name: 'Equation' }));
});
