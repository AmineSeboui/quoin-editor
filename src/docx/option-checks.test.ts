// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { toDocx, type DocxOptions } from './index';
import { textOf } from './test-support/unzip';
import { exportDocument } from './test-support/word-document';

const refusal = (options: DocxOptions) => toDocx([], options).then(() => null, (error: unknown) => error);

async function expectRefused(options: DocxOptions, ...names: string[]) {
  const error = await refusal(options);
  expect(error).toBeInstanceOf(TypeError);
  for (const name of names) expect((error as TypeError).message).toContain(name);
}

describe('the page and style options', () => {
  it('refuse a font size that is no number above 0, naming it', async () => {
    await expectRefused({ style: { size: Number.NaN } }, 'style.size');
    await expectRefused({ style: { complexSize: 0 } }, 'style.complexSize');
    await expectRefused({ style: { size: Number.POSITIVE_INFINITY } }, 'style.size');
  });

  it('refuse a margin that is no number of 0 or more, naming it', async () => {
    await expectRefused({ page: { margins: { top: Number.NaN, right: 10, bottom: 10, left: 10 } } }, 'page.margins.top');
    await expectRefused({ page: { margins: { top: 10, right: -1, bottom: 10, left: 10 } } }, 'page.margins.right');
  });

  it('refuse margins that leave the text no width or no height, naming them', async () => {
    await expectRefused({ page: { margins: { top: 10, right: 150, bottom: 10, left: 150 } } }, 'page.margins.left', 'page.margins.right');
    await expectRefused({ page: { margins: { top: 150, right: 10, bottom: 150, left: 10 } } }, 'page.margins.top', 'page.margins.bottom');
  });

  it('drop a leading # from the table border color and refuse one that is still no six hex digits', async () => {
    const doc = await exportDocument([], { style: { tableBorder: '#111111' } });
    const styles = textOf(doc.entries, 'word/styles.xml');
    expect(styles).toContain('w:color="111111"');
    expect(styles).not.toContain('#');
    await expectRefused({ style: { tableBorder: 'red' } }, 'style.tableBorder');
    await expectRefused({ style: { tableBorder: '#1111' } }, 'style.tableBorder');
  });

  it('take margins of 0 and a font size below a point', async () => {
    await expect(toDocx([], { page: { margins: { top: 0, right: 0, bottom: 0, left: 0 } }, style: { size: 0.5 } })).resolves.toBeInstanceOf(Blob);
  });
});
