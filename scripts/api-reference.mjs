import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { referencePage } from './api-page.mjs';
import { DOM_SECTIONS, ENGINE_SECTIONS, VIEW_SECTIONS } from './api-sections.mjs';
import { readEntries } from './api-surface.mjs';
import { docsDir, DOCS_URL, DOM_EXAMPLE, REFERENCE_SLUGS, root } from './docs-sources.mjs';

const [ENGINE_SLUG, HEADLESS_SLUG, DOM_SLUG] = REFERENCE_SLUGS;
const ENGINE_LINK = `[Engine reference](${DOCS_URL}${ENGINE_SLUG})`;
const HEADLESS_LINK = `[Headless reference](${DOCS_URL}${HEADLESS_SLUG})`;

const GENERATED = 'read from the package’s own source each time the site is built';

const ENGINE = {
  slug: ENGINE_SLUG,
  title: 'Engine reference',
  description:
    'Every export of quoin-editor/engine with its signature: the document, steps, commands, markdown and the editor.',
  lead: [
    `\`quoin-editor/engine\` is the editing engine on its own, with no React and no DOM. Every name it exports is listed here with the signature the published types carry, ${GENERATED}.`,
    `Nothing is held back. An entry of the package is a contract, so a name that should not be public should stop being exported rather than be left off this page. [Exports](${DOCS_URL}api) says in prose what each entry of the package is for, and ${HEADLESS_LINK} lists what \`quoin-editor/headless\` adds on top of this one.`,
  ],
  sections: ENGINE_SECTIONS,
};

const HEADLESS = {
  slug: HEADLESS_SLUG,
  title: 'Headless reference',
  description:
    'Every export quoin-editor/headless adds to the engine: the hook, the editable view, the controller and the DOM map.',
  lead: [
    `\`quoin-editor/headless\` is the editing engine and its editable view, with none of the canvas UI. It exports everything in the ${ENGINE_LINK} and the names here on top of it: the React layer that draws a document, and the controller that binds an editor to the page.`,
    `Each one carries the signature the published types carry, ${GENERATED}. [Headless](${DOCS_URL}headless) shows the layer working, in one page of code.`,
  ],
  sections: VIEW_SECTIONS,
};

const DOM = {
  slug: DOM_SLUG,
  title: 'DOM reference',
  description:
    'Every export quoin-editor/dom adds to the engine: the controller, the DOM map and the selection sink, with no React, and a custom element built on them.',
  lead: [
    `\`quoin-editor/dom\` is the editing engine and the controller that binds it to the page, with no React and none of the canvas UI, for a page that draws the blocks itself. It exports everything in the ${ENGINE_LINK} and the names here on top of it, which are those of the ${HEADLESS_LINK} without its hooks and components, and the two a binding focuses the selection sink with. Its stylesheet, \`quoin-editor/dom.css\`, holds the \`--quoin-\` tokens and the rules of the editable view, and nothing else.`,
    `Each one carries the signature the published types carry, ${GENERATED}. The page closes with a custom element built on the entry, the one the package’s own end to end tests mount on a page with no React.`,
  ],
  sections: DOM_SECTIONS,
};

const USAGE = `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/quoin-editor/dist/dom.css" />
<script type="importmap">
  { "imports": { "quoin-editor/dom": "https://cdn.jsdelivr.net/npm/quoin-editor/dist/dom.js" } }
</script>

<quoin-view label="Notes"></quoin-view>

<script type="module">
  import { QuoinView } from './quoin-view.js';

  customElements.define('quoin-view', QuoinView);
  const view = document.querySelector('quoin-view');
  view.blocks = await fetch('/notes/latest.json').then((response) => response.json());
  view.addEventListener('quoin-change', (event) => save(event.detail));
</script>`;

const domExample = (source) => [
  '## A custom element',
  'The controller does the editing: it reads keys, input, compositions, the clipboard and the selection, and asks the page only for the elements to edit in. A binding draws a shell for each block and an editable host for its text, registers both with the controller, and draws again whenever the document changes, before the controller’s `flush` returns for an edit of its own.',
  '`<quoin-view>` below does that for paragraphs, headings, lists and quotes, with no framework, and is tested typing, splitting and merging lines, undoing, selecting across blocks and taking a document from its host in Chromium, Firefox and WebKit. It takes the document as its `blocks` property and sends each change in a `quoin-change` event, the way `blocks` and `onChange` work on the canvas. It draws no menu, toolbar or drag handle, and any other block only as a placeholder: those are what the React canvas adds.',
  'A page with no bundler loads the entry through an import map, and the element as JavaScript, here `quoin-view.js`:',
  `\`\`\`html\n${USAGE}\n\`\`\``,
  `\`\`\`ts\n${source.trim()}\n\`\`\``,
];

/** The generated reference pages, by their slug, as the docs sources hold them. */
export function referenceMarkdown() {
  const entries = readEntries(root, [
    { name: 'engine', source: 'src/engine/index.ts' },
    { name: 'headless', source: 'src/headless.ts' },
    { name: 'dom', source: 'src/dom/index.ts' },
  ]);
  const engine = entries.get('engine');
  const inEngine = new Set(engine.map(({ name }) => name));
  const added = (name) => entries.get(name).filter((entry) => !inEngine.has(entry.name));
  return new Map([
    [ENGINE.slug, referencePage({ ...ENGINE, exports: engine })],
    [HEADLESS.slug, referencePage({ ...HEADLESS, exports: added('headless') })],
    [DOM.slug, referencePage({ ...DOM, exports: added('dom'), closing: domExample(readFileSync(DOM_EXAMPLE, 'utf8')) })],
  ]);
}

export const referenceFile = (slug) => join(docsDir, `${slug}.md`);

const current = (slug) => {
  try {
    return readFileSync(referenceFile(slug), 'utf8');
  } catch {
    return '';
  }
};

function write() {
  const written = [...referenceMarkdown()].filter(([slug, markdown]) => {
    if (current(slug) === markdown) return false;
    writeFileSync(referenceFile(slug), markdown);
    return true;
  });
  console.log(written.length === 0 ? 'the API reference is up to date' : `wrote ${written.map(([slug]) => slug).join(', ')}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) write();
