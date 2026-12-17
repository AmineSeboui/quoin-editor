import type { DocxOptions } from './docx-options';
import { optionError } from './option-error';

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

type Side = 'top' | 'right' | 'bottom' | 'left';

function twips(margins: Partial<Record<Side, unknown>> | undefined, side: Side): number {
  const mm = margins?.[side];
  if (mm === undefined) return INCH;
  if (typeof mm === 'number' && Number.isFinite(mm) && mm >= 0) return Math.round(mm * TWIPS_PER_MM);
  throw optionError(`page.margins.${side}`, 'a number of millimetres of 0 or more', mm);
}

const noRoom = (first: Side, second: Side, what: string) =>
  new TypeError(`toDocx: page.margins.${first} and page.margins.${second} leave the text no ${what} on an A4 page.`);

/** The A4 page of a document: its margins and the width of the text between them, in twips; throws a TypeError naming a margin that does not fit. */
export function pageSetup({ page }: DocxOptions): PageSetup {
  const margins = { top: twips(page?.margins, 'top'), right: twips(page?.margins, 'right'), bottom: twips(page?.margins, 'bottom'), left: twips(page?.margins, 'left') };
  const textWidth = PAGE_WIDTH - margins.left - margins.right;
  if (textWidth <= 0) throw noRoom('left', 'right', 'width');
  if (PAGE_HEIGHT - margins.top - margins.bottom <= 0) throw noRoom('top', 'bottom', 'height');
  return { width: PAGE_WIDTH, height: PAGE_HEIGHT, margins, textWidth };
}
