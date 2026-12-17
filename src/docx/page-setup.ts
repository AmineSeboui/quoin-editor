import type { DocxOptions } from './docx-options';

const TWIPS_PER_MM = 1440 / 25.4;
const PAGE_WIDTH = 11906;
const PAGE_HEIGHT = 16838;
const INCH = 1440;

export type PageSetup = {
  readonly width: typeof PAGE_WIDTH;
  readonly height: typeof PAGE_HEIGHT;
  readonly margins: { readonly top: number; readonly right: number; readonly bottom: number; readonly left: number };
  readonly textWidth: number;
};

const twips = (mm: number | undefined) => (mm === undefined ? INCH : Math.round(mm * TWIPS_PER_MM));

/** The A4 page of a document: its margins and the width of the text between them, in twips. */
export function pageSetup({ page }: DocxOptions): PageSetup {
  const margins = {
    top: twips(page?.margins?.top),
    right: twips(page?.margins?.right),
    bottom: twips(page?.margins?.bottom),
    left: twips(page?.margins?.left),
  };
  return { width: PAGE_WIDTH, height: PAGE_HEIGHT, margins, textWidth: PAGE_WIDTH - margins.left - margins.right };
}
