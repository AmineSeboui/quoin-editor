export const MAIN_ENTRY = 'index';

/**
 * An entry of the package: `total` is the gzip budget of a core entry, `added` the gzip an opt-in entry may add to the
 * main entry.
 * @typedef {{ name: string, source: string, client: boolean, total?: number, added?: number }} PackageEntry
 */

const GZIP_JITTER_FLOOR = 256;

/**
 * The budget for an entry measured to add `measured` gzip bytes to the main entry: 4 percent above it, and at least
 * 256 B above it, since unrelated changes to the main entry move a small entry's measure by a few bytes.
 */
export const incrementalBudget = (measured) => Math.max(Math.round(measured * 1.04), measured + GZIP_JITTER_FLOOR);

/**
 * Opt-in subpath entries, and `npm run sync:exports` writes the list into package.json. `added` is the gzip an entry
 * may add to the main entry, `incrementalBudget` of its measure when it lands. The catalogue gathers every feature, so a
 * task that adds a feature measures the catalogue again and sets its budget the same way. A feature's source imports
 * the main entry and the catalogue imports the feature's source, as src/table.ts explains.
 * @type {PackageEntry[]}
 */
export const featureEntries = [
  { name: 'table', source: 'src/table.ts', client: true, added: incrementalBudget(10_017) },
  { name: 'embed', source: 'src/embed.ts', client: true, added: incrementalBudget(4_499) },
  { name: 'math', source: 'src/math.ts', client: true, added: incrementalBudget(6_285) },
  { name: 'diagram', source: 'src/diagram.ts', client: true, added: incrementalBudget(562) },
  { name: 'toc', source: 'src/toc.ts', client: true, added: incrementalBudget(1_803) },
  { name: 'mention', source: 'src/mention.ts', client: true, added: incrementalBudget(2_837) },
  { name: 'emoji', source: 'src/emoji.ts', client: true, added: incrementalBudget(3_149) },
  { name: 'find', source: 'src/find.ts', client: true, added: incrementalBudget(4_341) },
  { name: 'stats', source: 'src/stats.ts', client: true, added: incrementalBudget(1_742) },
  { name: 'columns', source: 'src/columns.ts', client: true, added: incrementalBudget(2_582) },
];

/**
 * Chunks an entry loads on demand with a dynamic import, built under a name of their own so they can be held to a
 * budget, and published with the package but exported from none of its entries. `total` is the gzip budget of the chunk
 * on its own, which the entry that loads it leaves out of its measure.
 * @type {{ name: string, source: string, total: number }[]}
 */
export const lazyChunks = [
  { name: 'emoji-data', source: 'src/emoji/index.ts', total: 60_000 },
  // The grammars are a fixed set, so this moves only when Prism is upgraded or a language joins the combobox.
  { name: 'prism-grammars', source: 'src/blocks/code/prism/prism-grammars.ts', total: 34_000 },
];

/**
 * A language the package ships every label in, as data a host passes to `labels` and to each feature it turns on. A
 * pack imports no code of the package, only its types, so it is measured on its own like a core entry.
 * @type {PackageEntry[]}
 */
export const localeEntries = [
  { name: 'locale-ar', source: 'src/locale/ar.ts', client: false, total: incrementalBudget(7_354) },
  { name: 'locale-de', source: 'src/locale/de.ts', client: false, total: incrementalBudget(5_964) },
  { name: 'locale-es', source: 'src/locale/es.ts', client: false, total: incrementalBudget(5_992) },
  { name: 'locale-fr', source: 'src/locale/fr.ts', client: false, total: incrementalBudget(6_016) },
  { name: 'locale-ja', source: 'src/locale/ja.ts', client: false, total: incrementalBudget(6_753) },
  { name: 'locale-pt', source: 'src/locale/pt.ts', client: false, total: incrementalBudget(5_986) },
  { name: 'locale-zh', source: 'src/locale/zh.ts', client: false, total: incrementalBudget(6_305) },
];

/** @type {PackageEntry[]} */
export const packageEntries = [
  { name: MAIN_ENTRY, source: 'src/index.ts', client: true, total: 172_400 },
  { name: 'headless', source: 'src/headless.ts', client: true, total: 78_500 },
  { name: 'engine', source: 'src/engine/index.ts', client: false, total: 56_600 },
  // Read-only React for a server, which loads it alone: the markdown parser it shares with the engine is most of it.
  { name: 'view', source: 'src/view-static/index.ts', client: false, total: 24_000 },
  // The changes between two versions, drawn with the view's node tree: loaded alone, like the view.
  { name: 'diff', source: 'src/diff/index.ts', client: false, total: 28_600 },
  // Word documents written in a browser, a worker or Node, loaded alone like the view: most of it is the block reading.
  { name: 'docx', source: 'src/docx/index.ts', client: false, total: 26_700 },
  ...localeEntries,
  // PDF files written in a browser, a worker or Node, loaded alone like the Word export, which shares its block reading.
  { name: 'pdf', source: 'src/pdf/index.ts', client: false, total: incrementalBudget(33_385) },
  // A document on paper for a browser to print, drawn by the view's renderer: loaded alone, like the view.
  { name: 'print', source: 'src/print/index.ts', client: false, total: incrementalBudget(24_683) },
  // The engine and the editable view with no React, for a page that draws the blocks itself.
  { name: 'dom', source: 'src/dom/index.ts', client: false, total: incrementalBudget(73_108) },
  // Measured as what it adds to the main entry, like a feature: the engine entry it loads is a part of the main entry.
  { name: 'yjs', source: 'src/yjs.ts', client: false, added: incrementalBudget(8_498) },
  // Collaborators drawn in the canvas: a client entry, apart from the adapter, which a worker or a server can load alone.
  { name: 'presence', source: 'src/presence.ts', client: true, added: incrementalBudget(4_870) },
  // Threads the host keeps, which no catalogue option could carry, so it stays out of the catalogue as presence does.
  { name: 'comments', source: 'src/comments.ts', client: true, added: incrementalBudget(8_087) },
  // The host's model streams through a callback no catalogue option could carry, so it stays out as comments do.
  { name: 'ai', source: 'src/ai.ts', client: true, added: incrementalBudget(11_655) },
  // The hook alone: the grammars it loads build into the prism-grammars chunk, which it leaves out of its measure.
  { name: 'highlight', source: 'src/highlight.ts', client: true, added: incrementalBudget(612) },
  // The pane reads the document through the markdown serialiser the main entry already holds.
  { name: 'source', source: 'src/source.ts', client: true, added: incrementalBudget(770) },
  // The canvas in pages changes the whole layout, so it stays out of the catalogue, which turns every feature on.
  { name: 'page', source: 'src/page.ts', client: true, added: incrementalBudget(2_871) },
  ...featureEntries,
  { name: 'catalogue', source: 'src/catalogue.ts', client: true, added: incrementalBudget(34_570) },
];
