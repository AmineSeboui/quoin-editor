import { createPluginKey, getPluginState, Transaction, type Decoration, type EditorState, type PluginSpec } from '../../engine';

/** The page each block that starts one starts, by block id. */
export type PageStarts = ReadonlyMap<string, number>;

export const PAGE_START = 'data-quoin-page-start';

const PAGE = 'page';
const NONE: PageStarts = new Map();

export const pageKey = createPluginKey<PageStarts>(PAGE);

export const pagePlugin: PluginSpec<PageStarts> = {
  key: pageKey,
  init: () => NONE,
  apply: (tr, value) => tr.getMeta<PageStarts>(PAGE) ?? value,
};

/** A transaction that changes no block, only which blocks start a page. */
export const pageStartsTransaction = (state: EditorState, starts: PageStarts) =>
  new Transaction(state).setMeta(PAGE, starts).setMeta('addToHistory', false);

const drawn = new WeakMap<PageStarts, readonly Decoration[]>();

/** Marks each block that starts a page with the page it starts, which the page's style pushes down to its text. */
export function pageDecorations(state: EditorState): readonly Decoration[] {
  const starts = getPluginState(state, pageKey) ?? NONE;
  let decorations = drawn.get(starts);
  if (decorations === undefined) {
    decorations = [...starts].map(([block, page]): Decoration => ({ kind: 'block', block, attrs: { [PAGE_START]: String(page) } }));
    drawn.set(starts, decorations);
  }
  return decorations;
}
