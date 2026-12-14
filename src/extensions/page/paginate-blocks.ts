/** A block as the canvas draws it without pages, in pixels from the top of the first page's text. */
export type MeasuredBlock = {
  readonly id: string;
  readonly top: number;
  readonly height: number;
  /** Whether a page break comes right before it. */
  readonly breakBefore: boolean;
  /** Whether it may run on from the foot of one page to the next rather than move whole. */
  readonly splits: boolean;
  /** The blocks inside it, as in a row of columns, each with its top in pixels from the top of the row. */
  readonly inner?: readonly { readonly id: string; readonly offset: number }[];
};

/** From the top of one page's text to the next, and the height of a page's text, in pixels. */
export type SheetSize = { readonly pitch: number; readonly content: number };

/** A block that starts a page, pushed down by `shift` pixels to the top of that page's text. */
export type PageStart = { readonly id: string; readonly page: number; readonly shift: number };

/** Where a block is laid out: the page it starts on, the first being 0, and its top in pixels from that page's text. */
export type Placed = { readonly page: number; readonly y: number };

export type PageLayout = {
  readonly starts: readonly PageStart[];
  readonly pages: number;
  readonly placed: ReadonlyMap<string, Placed>;
};

const EPSILON = 0.5;

/** Which blocks start a page: each that would cross the foot of its page moves whole to the next, as after a break. */
export function paginateBlocks(blocks: readonly MeasuredBlock[], { pitch, content }: SheetSize): PageLayout {
  const starts: PageStart[] = [];
  const placed = new Map<string, Placed>();
  let offset = 0;
  let page = 0;
  for (const block of blocks) {
    let y = block.top + offset;
    page = Math.max(page, Math.floor(y / pitch));
    const top = page * pitch;
    const crosses = y + block.height > top + content + EPSILON;
    if (block.breakBefore || (crosses && y > top + EPSILON && !block.splits)) {
      page += 1;
      const shift = Math.round(page * pitch - y);
      starts.push({ id: block.id, page, shift });
      offset += shift;
      y += shift;
    }
    placed.set(block.id, { page, y: y - page * pitch });
    for (const { id, offset } of block.inner ?? []) placed.set(id, { page, y: y - page * pitch + offset });
    page = Math.max(page, Math.floor((y + block.height - EPSILON) / pitch));
  }
  return { starts, pages: page + 1, placed };
}
