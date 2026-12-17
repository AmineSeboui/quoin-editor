import type { QuoinBlock } from '../../engine/model/quoin-block';

/** A size in points; a color as six hex digits with no `#`. */
export type DocxRunStyle = { bold?: boolean; italic?: boolean; underline?: 'single' | 'dotted'; size?: number; color?: string };

/** The indent and the space before and after, in CSS px. */
export type DocxParagraphStyle = { align?: 'start' | 'center' | 'end'; indent?: number; before?: number; after?: number; keepNext?: boolean };

/** A single line of 1 pt: `true` in black, or in a color as six hex digits with no `#`. */
export type DocxBorder = true | string;

export type DocxCell = {
  parts: readonly DocxPart[];
  /** How many columns of the grid the cell takes, 1 by default. */
  span?: number;
  valign?: 'top' | 'center' | 'bottom';
  borders?: { top?: DocxBorder; bottom?: DocxBorder; start?: DocxBorder; end?: DocxBorder };
};

/** A row filled to the end of the grid with an empty cell when its cells take fewer columns. */
export type DocxRow = {
  cells: readonly DocxCell[];
  minHeight?: number;
  /**
   * Moves the row whole to the next page rather than break it. Word cuts a kept row taller than a page at the foot of
   * the page and drops the rest, so keep together only a row that fits on one page.
   */
  keepTogether?: boolean;
};

/**
 * The widths of the columns as shares of the table, which is `width` CSS px wide, down to the width it has: all of it by
 * default. A table without a direction takes the direction of the table or document it sits in.
 */
export type DocxTableStyle = { widths: readonly number[]; width?: number; align?: 'start' | 'center' | 'end'; direction?: 'ltr' | 'rtl' };

/** A PNG or JPEG drawn `width` by `height` CSS px, down to the width it has. Bytes that are neither give the alt text. */
export type DocxPicture = { data: Uint8Array; type: 'image/png' | 'image/jpeg'; width: number; height: number; alt?: string };

/**
 * Builds the paragraphs and tables of a block. A value Word cannot hold throws, and the block is then written as its
 * type and plain text, as is a block whose writer throws.
 */
export interface DocxKit {
  /** The CSS px the block has. */
  readonly width: number;
  paragraph(inlines: readonly DocxInline[], style?: DocxParagraphStyle): DocxPart;
  /** Inline markdown, its marks and `$…$` formulas, with `style` over every run and its color over the formulas too. */
  text(markdown: string, style?: DocxRunStyle): DocxInline;
  run(text: string, style?: DocxRunStyle): DocxInline;
  math(latex: string): DocxInline;
  picture(picture: DocxPicture): DocxInline;
  table(rows: readonly DocxRow[], style: DocxTableStyle): DocxPart;
}

export type DocxBlockWriter = (block: QuoinBlock, docx: DocxKit) => readonly DocxPart[];

/** Where a part is written: the direction its paragraphs state, if any, and the CSS px it has. */
export type KitScope = { readonly direction?: 'ltr' | 'rtl'; readonly width: number };

export type KitWrite = (scope: KitScope) => string;

const MADE_BY_KIT = Symbol('DocxKit');

const notMade = (what: string) => new TypeError(`A ${what} comes from the DocxKit of this export only.`);

let newInline: (owner: object, write: KitWrite) => DocxInline;
let inlineWrite: (value: unknown, owner: object) => KitWrite;

/** Runs, an equation or a picture, made by the DocxKit. */
export class DocxInline {
  readonly #owner: object;
  readonly #write: KitWrite;

  private constructor(made: symbol, owner: object, write: KitWrite) {
    if (made !== MADE_BY_KIT) throw notMade('DocxInline');
    this.#owner = owner;
    this.#write = write;
  }

  static {
    newInline = (owner, write) => new DocxInline(MADE_BY_KIT, owner, write);
    inlineWrite = (value, owner) => {
      if (typeof value !== 'object' || value === null || !(#write in value) || value.#owner !== owner) throw notMade('DocxInline');
      return value.#write;
    };
  }
}

let newPart: (owner: object, write: KitWrite) => DocxPart;
let partWrite: (value: unknown, owner: object) => KitWrite;

/** A paragraph or a table, made by the DocxKit. */
export class DocxPart {
  readonly #owner: object;
  readonly #write: KitWrite;

  private constructor(made: symbol, owner: object, write: KitWrite) {
    if (made !== MADE_BY_KIT) throw notMade('DocxPart');
    this.#owner = owner;
    this.#write = write;
  }

  static {
    newPart = (owner, write) => new DocxPart(MADE_BY_KIT, owner, write);
    partWrite = (value, owner) => {
      if (typeof value !== 'object' || value === null || !(#write in value) || value.#owner !== owner) throw notMade('DocxPart');
      return value.#write;
    };
  }
}

function listOf(values: unknown, what: string): readonly unknown[] {
  if (!Array.isArray(values)) throw new TypeError(`Expected a list of ${what}.`);
  return values;
}

/** How to write each inline of `values`, which must all come from the kit of `owner`. */
export const inlineWrites = (values: unknown, owner: object): KitWrite[] =>
  listOf(values, 'DocxInline').map((value) => inlineWrite(value, owner));

/** How to write each part of `values`, which must all come from the kit of `owner`. */
export const partWrites = (values: unknown, owner: object): KitWrite[] =>
  listOf(values, 'DocxPart').map((value) => partWrite(value, owner));

export { newInline, newPart };
