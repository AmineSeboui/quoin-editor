import type { QuoinBlock } from '../engine/model/quoin-block';
import type { EngineBlock } from '../engine/model/types';
import type { Heading } from '../engine/render/headings';
import type { Schema } from '../engine/schema/types';
import type { DocxOptions } from './docx-options';
import type { LoadedImage } from '../export/images';
import { equationOf } from './equation-xml';
import type { DocxBlockWriter } from './kit/kit-types';
import type { PageSetup } from './page-setup';

export type Relationship = { readonly id: string; readonly kind: 'hyperlink' | 'image'; readonly target: string };

export type ListNumbering = { readonly numId: number; readonly ordered: boolean; readonly level: number; readonly start: number };

export type Media = { readonly path: string; readonly data: Uint8Array; readonly extension: string; readonly type: string };

export type PlacedImage = { readonly rId: string; readonly image: LoadedImage; readonly name: string };

/** A block of one of the host's own types, as the host gave it, and the writer the host gave for its type. */
export type HostBlock = { readonly block: QuoinBlock; readonly writer: DocxBlockWriter };

/** What the parts of a Word document share while its body is written: relationships, lists, pictures and bookmarks. */
export type DocxContext = {
  readonly schema: Schema;
  readonly resolveAssetUrl: (storageKey: string) => string | null;
  readonly baseUrl?: string;
  readonly page: PageSetup;
  readonly rtl: boolean;
  /** The CSS pixels available to the block being written. */
  readonly width: number;
  readonly headings: readonly Heading[];
  readonly bookmarks: ReadonlyMap<string, string>;
  readonly relationships: Relationship[];
  readonly lists: ListNumbering[];
  readonly media: Media[];
  link(target: string): string;
  list(ordered: boolean, level: number, start: number): number;
  picture(url: string | null): PlacedImage | null;
  /** A picture the host gave as bytes, stored once however often it is placed. */
  embed(image: LoadedImage): PlacedImage;
  host(block: EngineBlock): HostBlock | null;
  drawingId(): number;
  /** Whether the host gave MathML, so the document declares the math namespace. */
  readonly equations: boolean;
  /** The `m:oMath` of a formula, or null when it is to be written as its LaTeX. */
  equation(latex: string, display: boolean): string | null;
};

export const TWIPS_PER_PIXEL = 15;

// The styles and numbering parts take the first two relationship ids.
const FIRST_RELATIONSHIP = 3;

export type ContextInput = Pick<DocxContext, 'schema' | 'resolveAssetUrl' | 'baseUrl' | 'headings' | 'page'> & { readonly rtl?: boolean; readonly mathml?: DocxOptions['mathml'] } & {
  readonly images: ReadonlyMap<string, LoadedImage | null>;
  readonly host?: DocxContext['host'];
};

const NO_HOST = () => null;

// Bookmark names starting with an underscore are hidden in Word's bookmark list.
export function createContext({ schema, resolveAssetUrl, baseUrl, headings, page, rtl = false, mathml, images, host = NO_HOST }: ContextInput): DocxContext {
  const bookmarks = new Map(headings.map(({ blockId }, at) => [blockId, `_q${at + 1}`]));
  const relationships: Relationship[] = [];
  const lists: ListNumbering[] = [];
  const media: Media[] = [];
  const related = new Map<string, string>();
  const placed = new Map<string, PlacedImage>();
  const embedded = new Map<Uint8Array, PlacedImage>();
  const equations = new Map<string, string | null>();
  let drawings = 0;
  const relate = (kind: Relationship['kind'], target: string) => {
    const key = `${kind} ${target}`;
    let id = related.get(key);
    if (id === undefined) {
      id = `rId${relationships.length + FIRST_RELATIONSHIP}`;
      related.set(key, id);
      relationships.push({ id, kind, target });
    }
    return id;
  };
  const place = (image: LoadedImage): PlacedImage => {
    const name = `image${media.length + 1}.${image.extension}`;
    media.push({ path: `word/media/${name}`, data: image.data, extension: image.extension, type: image.type });
    return { rId: relate('image', `media/${name}`), image, name };
  };
  return {
    schema,
    resolveAssetUrl,
    baseUrl,
    page,
    rtl,
    width: page.textWidth / TWIPS_PER_PIXEL,
    headings,
    bookmarks,
    relationships,
    lists,
    media,
    link: (target) => relate('hyperlink', target),
    list(ordered, level, start) {
      const numId = lists.length + 1;
      lists.push({ numId, ordered, level, start });
      return numId;
    },
    picture(url) {
      const image = url === null ? null : images.get(url);
      if (!url || !image) return null;
      const known = placed.get(url) ?? place(image);
      placed.set(url, known);
      return known;
    },
    embed(image) {
      const known = embedded.get(image.data) ?? place(image);
      embedded.set(image.data, known);
      return known;
    },
    host,
    drawingId: () => ++drawings,
    equations: mathml !== undefined,
    equation(latex, display) {
      if (mathml === undefined) return null;
      const key = `${display ? 'display' : 'inline'} ${latex}`;
      if (!equations.has(key)) equations.set(key, equationOf(mathml, latex, display));
      return equations.get(key) ?? null;
    },
  };
}
