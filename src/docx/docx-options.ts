import type { Schema } from '../engine/schema/types';
import type { FetchAsset } from '../export/fetch-asset';
import type { DocxBlockWriter } from './kit/kit-types';

export type DocxMargins = { top: number; right: number; bottom: number; left: number };

export type DocxStyle = {
  /** The font of Latin text, Calibri by default. */
  font?: string;
  /** The font of complex scripts such as Arabic, Calibri by default. */
  complexFont?: string;
  /** The size of Latin text in points, above 0, 11 by default. */
  size?: number;
  /** The size of complex scripts in points, above 0, 11 by default. */
  complexSize?: number;
  /** The color of table borders as six hex digits, a leading `#` dropped, BFBFBF by default. */
  tableBorder?: string;
  /**
   * The height in points of the paragraph Word needs between two tables that touch and after a table that ends the
   * document; by default an empty line of body text. Set above 0, that paragraph is exactly this high, in a font of 1 pt
   * with no space around it, and kept with the next, so a table whose last row is kept with the next stays with the
   * table after the gap.
   */
  tableGap?: number;
};

export type DocxOptions = {
  /**
   * The page margins in millimetres, 25.4 (one inch) on every side by default. `toDocx` throws a TypeError that names a
   * margin that is no number of 0 or more, and margins that leave the text no width or no height on the A4 page.
   */
  page?: { margins?: DocxMargins };
  /** The fonts and sizes of the text and the color of table borders. `toDocx` throws a TypeError that names a size or a color it cannot write. */
  style?: DocxStyle;
  /** The direction of the document, left to right by default. */
  direction?: 'ltr' | 'rtl';
  /** The proofing language as a tag such as `ar-TN`, English (United States) by default. */
  lang?: string;
  /**
   * How a group of columns is written: one column after the other by default, or side by side as a table with no
   * borders, a cell per column at its stored share of the width. A block in a column has the width of its cell's text.
   * Side by side, a group moves whole to the next page rather than break, and Word cuts a group taller than a page at
   * the foot of the page and drops the rest, so put side by side only what fits on one page.
   */
  columns?: 'stacked' | 'side-by-side';
  schema?: Schema;
  /**
   * A writer for each of the host's own block types, by type, which builds the block's paragraphs and tables with the
   * kit. A writer for a type Quoin writes itself is never called. A block whose writer throws, or whose id the blocks
   * repeat, is written as its type and plain text.
   */
  blocks?: Readonly<Record<string, DocxBlockWriter>>;
  /**
   * The MathML of a LaTeX formula, `display` being true for a block formula. When given, a formula is written as a Word
   * equation; one it throws on, returns nothing readable for, or returns empty for is written as its LaTeX in code style.
   */
  mathml?: (latex: string, display: boolean) => string;
  /** The address of a stored picture or file. One that is no http, https, blob, data or relative address is left out. */
  resolveAssetUrl?: (storageKey: string) => string;
  /** Reads a picture at its resolved address, the global `fetch` by default. A picture that fails is replaced by its alt text. */
  fetchAsset?: FetchAsset;
  /**
   * The absolute http or https address of the page the document comes from, such as `location.href`. A link or a file
   * whose address is a relative path is linked to that address read against it; without it, it is written as its text,
   * since Word would read it against the file's own folder. A network path or a fragment such as `#top` stays text.
   */
  baseUrl?: string;
  /** The title written into the document's properties. */
  title?: string;
  /**
   * How long to wait for one picture, in milliseconds, before writing its alt text instead: 10,000 by default. A value
   * over 2,147,483,647 (about 24.8 days), `Infinity`, a negative number or NaN waits that longest time.
   */
  imageTimeout?: number;
  /** How many pictures to fetch at a time, 4 by default. */
  imageConcurrency?: number;
};
