import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Page } from '@playwright/test';
import type { PdfValue } from '../../src/pdf/test-support/parse-pdf';
import { pageContent, pageText } from '../../src/pdf/test-support/page-content';
import { readPdf } from '../../src/pdf/test-support/read-pdf';

const src = resolve(import.meta.dirname, '..', '..', 'src');
const STYLES = ['ui/tokens.css', 'view-static/static-links.css', 'print/print.css']
  .map((file) => readFileSync(resolve(src, file), 'utf8'))
  .join('\n');

/** A host page holding nothing but server-rendered markup to print, with Quoin's stylesheet. */
export const printPage = (body: string) =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Print</title><style>${STYLES}</style></head><body>${body}</body></html>`;

export type PrintedPage = {
  readonly width: number;
  readonly height: number;
  readonly text: string;
  /** Where the first text holding `needle` sits on the page, in points from its top left corner, by its baseline. */
  at(needle: string): { x: number; top: number } | undefined;
  /** The baselines of every line of text, in points from the top of the page. */
  readonly tops: number[];
};

/** The pages the browser prints the page as, on the paper its own CSS asks for. */
export async function printedPages(page: Page): Promise<PrintedPage[]> {
  const pdf = readPdf(new Uint8Array(await page.pdf({ preferCSSPageSize: true })));
  return pdf.pages.map((sheet, index) => {
    const [, , width, height] = (pdf.resolve(sheet.MediaBox) as PdfValue[]).map(Number);
    const shows = pageContent(pdf, index).shows;
    return {
      width,
      height,
      text: pageText(pdf, index),
      at: (needle) => {
        const show = shows.find(({ text }) => text.includes(needle));
        return show && { x: show.x, top: height - show.y };
      },
      tops: shows.map(({ y }) => height - y),
    };
  });
}

/** The index of the one page whose text holds `needle`, or -1 when none does; throws when several do. */
export function pageHolding(pages: readonly PrintedPage[], needle: string): number {
  const found = pages.flatMap((page, index) => (page.text.includes(needle) ? [index] : []));
  if (found.length > 1) throw new Error(`${needle} is printed on pages ${found.join(', ')}`);
  return found[0] ?? -1;
}
