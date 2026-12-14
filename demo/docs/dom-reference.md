---
title: DOM reference
description: Every export quoin-editor/dom adds to the engine: the controller, the DOM map and the selection sink, with no React, and a custom element built on them.
---

# DOM reference

`quoin-editor/dom` is the editing engine and the controller that binds it to the page, with no React and none of the canvas UI, for a page that draws the blocks itself. It exports everything in the [Engine reference](https://quoincloud.com/docs/editor/engine-reference) and the names here on top of it, which are those of the [Headless reference](https://quoincloud.com/docs/editor/headless-reference) without its hooks and components, and the two a binding focuses the selection sink with. Its stylesheet, `quoin-editor/dom.css`, holds the `--quoin-` tokens and the rules of the editable view, and nothing else.

Each one carries the signature the published types carry, read from the package’s own source each time the site is built. The page closes with a custom element built on the entry, the one the package’s own end to end tests mount on a page with no React.

## The controller

The object that binds an editor to the page: it dispatches transactions, holds the editable hosts and keeps the DOM in step.

### Announcer

```ts
type Announcer = {
  announce(message: string): void;
  current(): Spoken | null;
  subscribe(listener: () => void): () => void;
};
```

[Announcer on GitHub](src/view/controller/announcer.ts#L10)

### Engagement

```ts
type Engagement = {
  readonly engaged: boolean;
  engage(): void;
  subscribe(listener: () => void): () => void;
};
```

[Engagement on GitHub](src/view/controller/engagement.ts#L4)

### FocusTarget

```ts
type FocusTarget = Pos | 'start' | 'end';
```

[FocusTarget on GitHub](src/view/controller/focus-target.ts#L4)

### HostEntry

```ts
type HostEntry = { readonly block: string; readonly region: string; readonly element: HTMLElement };
```

[HostEntry on GitHub](src/view/controller/host-registry.ts#L1)

### hostKey

```ts
function hostKey(block: string, region: string): string
```

[hostKey on GitHub](src/view/controller/host-registry.ts#L10)

### HostRegistry

```ts
type HostRegistry = {
  register(block: string, region: string, element: HTMLElement): () => void;
  get(block: string, region: string): HTMLElement | undefined;
  locate(node: Node | null): HostEntry | null;
  all(): IterableIterator<HostEntry>;
};
```

[HostRegistry on GitHub](src/view/controller/host-registry.ts#L3)

### Spoken

```ts
type Spoken = {
  readonly message: string;
  readonly state: EditorState | undefined;
  readonly serial: number;
  readonly at: number;
};
```

[Spoken on GitHub](src/view/controller/announcer.ts#L3)

### ViewController

```ts
class ViewController {
  readonly editor: Editor;
  readonly registry: HostRegistry;
  readonly keyInterceptors: Set<KeyInterceptor>;
  readonly nodeReveal: NodeReveal;
  readonly announcer: Announcer;
  readonly engagement: Engagement;
  readonly isMac: boolean;
  readonly onFiles: ViewControllerOptions['onFiles'];
  goalX: number | null;
  nativeVerticalMove: boolean;
  dragging: boolean;
  composingKey: string | null;
  constructor(options: ViewControllerOptions);
  get root(): HTMLElement | null;
  get readOnly(): boolean;
  get sink(): HTMLElement | null;
  get emptyHost(): HTMLElement | null;
  attach(root: HTMLElement): () => void;
  registerBlockElement(id: string, element: HTMLElement): () => void;
  blockElement(id: string): HTMLElement | undefined;
  blockAt(node: Node): string | undefined;
  registerSink(element: HTMLElement): () => void;
  registerEmptyHost(element: HTMLElement): () => void;
  isEditorElement(element: Element): boolean;
  decorationsFor(block: string, region: string): readonly Decoration[];
  dispatch(tr: Transaction): void;
  edit(change: () => boolean): boolean;
  afterRender(): void;
  refreshHosts(): void;
  run(command: Command): boolean;
  announce(message: string): void;
  renderHost(block: string, region: string): void;
  domSelection(): globalThis.Selection | null;
  syncSelectionToDom(local?: boolean): void;
  readSelectionFromDom(): void;
  focus(target?: FocusTarget): void;
  setReadOnly(readOnly: boolean): void;
  subscribeReadOnly(listener: () => void): () => void;
  destroy(): void;
}
```

[ViewController on GitHub](src/view/controller/view-controller.ts#L36)

### ViewControllerOptions

```ts
type ViewControllerOptions = {
  editor: Editor;
  flush?: (fn: () => void) => void;
  render?: RenderOptions;
  onFiles?: (files: File[], at: Pos | null) => void;
  readOnly?: boolean;
  /** Which key is Mod. Defaults to the platform, as the editor's own isMac does, and must agree with it. */
  isMac?: boolean;
};
```

[ViewControllerOptions on GitHub](src/view/controller/view-controller.ts#L24)

## The DOM map

Inline nodes drawn into an element, and the map between a position in the document and a point in the DOM.

### AtomRenderer

```ts
type AtomRenderer = (node: AtomNode, doc: Document) => HTMLElement;
```

[AtomRenderer on GitHub](src/view/dom/render-options.ts#L3)

### DomMap

```ts
type DomMap = {
  readonly length: number;
  toDom(offset: number, assoc?: -1 | 1): DomPoint;
  fromDom(node: Node, offset: number): number | null;
};
```

[DomMap on GitHub](src/view/dom/dom-map.ts#L3)

### domMapOf

```ts
function domMapOf(host: HTMLElement): DomMap | undefined
```

[domMapOf on GitHub](src/view/dom/render-inline.ts#L16)

### DomPoint

```ts
type DomPoint = { node: Node; offset: number };
```

[DomPoint on GitHub](src/view/dom/dom-map.ts#L1)

### renderInline

```ts
function renderInline(
  host: HTMLElement,
  inline: Inline,
  decorations: readonly Decoration[],
  options?: RenderOptions,
): DomMap
```

[renderInline on GitHub](src/view/dom/render-inline.ts#L39)

### RenderOptions

```ts
type RenderOptions = {
  atoms?: Readonly<Record<string, AtomRenderer>>;
  widgets?: Readonly<Record<string, WidgetRenderer>>;
  atomText?: (node: AtomNode) => string;
};
```

[RenderOptions on GitHub](src/view/dom/render-options.ts#L6)

### WidgetRenderer

```ts
type WidgetRenderer = (decoration: Extract<Decoration, { kind: 'widget' }>, doc: Document) => HTMLElement;
```

[WidgetRenderer on GitHub](src/view/dom/render-options.ts#L4)

## Selection

What the view needs to tell a selection inside one block from one that crosses several, and the sink a binding keeps the second kind in.

### BlockLabel

What the editor calls a block selected as a whole, given the schema it can read the block's text with.

```ts
type BlockLabel = (block: EngineBlock, schema: Schema) => string;
```

[BlockLabel on GitHub](src/view/selection/selection-sink.ts#L78)

### focusSink

Focuses the controller's sink and selects in it the text of the selection, as a binding does when the sink takes focus while `heldBySink` is true. The text stays selected, so a composition replaces it and leaves only what was composed, and a screen reader reads it as the selection.

```ts
function focusSink(controller: ViewController): void
```

[focusSink on GitHub](src/view/selection/selection-sink.ts#L59)

### heldBySink

Whether the selection is one the sink holds: across blocks or of whole blocks, which no single host can hold. Firefox and Safari fire copy and cut only for a selection they can see, so the sink holds it as text selected natively.

```ts
function heldBySink(selection: Selection | null): boolean
```

[heldBySink on GitHub](src/view/selection/selection-sink.ts#L18)

### NodeReveal

```ts
type NodeReveal = {
  /** Marks a block a press is selecting, which is under the pointer already. */
  pressed(block: string): void;
  /** Forgets the block shown once the selection leaves it, however it leaves, so coming back brings it into view. */
  follow(selection: Selection | null): void;
  /** Brings the block into view once; a change made here also brings in the block a settle left where it was. */
  show(selection: Selection | null, local?: boolean): void;
  /** Counts the block a selection holds as shown, and as owed to the next change made here if it was not shown yet. */
  settle(selection: Selection | null): void;
};
```

[NodeReveal on GitHub](src/view/selection/node-reveal.ts#L5)

## Keys

Where a host takes a key before the editor does.

### KeyInterceptor

```ts
type KeyInterceptor = (event: KeyboardEvent) => boolean;
```

[KeyInterceptor on GitHub](src/view/input/keydown.ts#L11)

## Caret placement

Where a point on the screen puts the caret, which the arrow keys and a pointer both ask for.

### caretFromPoint

```ts
function caretFromPoint(doc: Document, x: number, y: number): CaretPoint | null
```

[caretFromPoint on GitHub](src/view/navigation/caret-from-point.ts#L3)

### CaretPoint

```ts
type CaretPoint = { node: Node; offset: number };
```

[CaretPoint on GitHub](src/view/navigation/caret-from-point.ts#L1)

## A custom element

The controller does the editing: it reads keys, input, compositions, the clipboard and the selection, and asks the page only for the elements to edit in. A binding draws a shell for each block and an editable host for its text, registers both with the controller, and draws again whenever the document changes, before the controller’s `flush` returns for an edit of its own.

`<quoin-view>` below does that for paragraphs, headings, lists and quotes, with no framework, and is tested typing, splitting and merging lines, undoing, selecting across blocks and taking a document from its host in Chromium, Firefox and WebKit. It takes the document as its `blocks` property and sends each change in a `quoin-change` event, the way `blocks` and `onChange` work on the canvas. It draws no menu, toolbar or drag handle, and any other block only as a placeholder: those are what the React canvas adds.

A page with no bundler loads the entry through an import map, and the element as JavaScript, here `quoin-view.js`:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/quoin-editor/dist/dom.css" />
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
</script>
```

```ts
import {
  createEditor,
  focusSink,
  heldBySink,
  renderInline,
  ViewController,
  type EngineBlock,
  type QuoinBlock,
} from 'quoin-editor/dom';

const REGION = 'text';
const HINT = 'Press Escape, then Tab, to leave the editor.';
const UNSUPPORTED = 'Unsupported block';
let drawnViews = 0;

type Drawn = {
  readonly look: string;
  readonly element: HTMLElement;
  readonly host: HTMLElement | null;
  readonly marker: HTMLElement | null;
  readonly releases: (() => void)[];
};

function element(tag: string, attributes: Record<string, string> = {}, ...children: (Node | string)[]): HTMLElement {
  const made = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) made.setAttribute(name, value);
  made.append(...children);
  return made;
}

function textBox(label: string, attributes: Record<string, string> = {}): HTMLElement {
  return element('div', {
    role: 'textbox',
    'aria-label': label,
    'aria-multiline': 'true',
    contenteditable: 'true',
    spellcheck: 'true',
    tabindex: '-1',
    'data-quoin-host': '',
    ...attributes,
  });
}

const headingLevel = ({ attrs }: EngineBlock): number =>
  typeof attrs.level === 'number' ? Math.min(6, Math.max(1, attrs.level)) : 1;

// A block drawn with another look, a line turned into a heading say, is drawn anew; the rest is updated in place.
function lookOf(block: EngineBlock): string {
  if (block.type !== 'MARKDOWN') return block.type;
  return block.attrs.kind === 'heading' ? `heading ${headingLevel(block)}` : String(block.attrs.kind ?? 'paragraph');
}

type Content = {
  readonly content: HTMLElement;
  readonly host: HTMLElement | null;
  readonly marker: HTMLElement | null;
};

function drawContent(block: EngineBlock, look: string): Content {
  if (block.type === 'DIVIDER') {
    return {
      content: element('div', { class: 'quoin-void', contenteditable: 'false', role: 'separator' }),
      host: null,
      marker: null,
    };
  }
  if (block.type !== 'MARKDOWN') {
    const attributes = { class: 'quoin-void', contenteditable: 'false', role: 'group', 'aria-label': UNSUPPORTED };
    return { content: element('div', attributes, UNSUPPORTED), host: null, marker: null };
  }
  if (look.startsWith('heading')) {
    const level = headingLevel(block);
    const host = textBox(`Heading ${level}`);
    const heading = element('div', { role: 'heading', 'aria-level': String(level), class: 'quoin-heading' }, host);
    return { content: heading, host, marker: null };
  }
  if (look === 'bullet' || look === 'ordered') {
    const host = textBox(look === 'bullet' ? 'Bullet list item' : 'Numbered list item');
    const marker = element('span', { class: 'quoin-marker', 'aria-hidden': 'true' });
    return { content: element('div', { class: 'quoin-list-item' }, marker, host), host, marker };
  }
  const host = textBox(look === 'quote' ? 'Quote' : 'Paragraph');
  const content = look === 'quote' ? element('blockquote', { class: 'quoin-quote' }, host) : host;
  return { content, host, marker: null };
}

function drawBlock(block: EngineBlock, look: string): Drawn {
  const { content, host, marker } = drawContent(block, look);
  const shell = element('div', { 'data-quoin-block': '', 'data-block-id': block.id, tabindex: '-1' }, content);
  return { look, element: shell, host, marker, releases: [] };
}

function numbersOf(blocks: readonly EngineBlock[]): number[] {
  let number = 0;
  return blocks.map((block, index) => {
    const before = blocks[index - 1];
    const follows = before?.attrs.kind === 'ordered' && before.indent === block.indent;
    number = block.attrs.kind === 'ordered' ? (follows ? number + 1 : 1) : 0;
    return number;
  });
}

/**
 * `<quoin-view>`: the editable view of `quoin-editor/dom` drawn by a custom element, with no framework. The document
 * goes in through the `blocks` property and comes out in a `quoin-change` event, as `blocks` and `onChange` do on the
 * React canvas, and the engine's own rules keep a late echo of an older document from undoing an edit. The page defines
 * it, as `customElements.define('quoin-view', QuoinView)`, rather than this module on import, which a bundler may drop.
 */
export class QuoinView extends HTMLElement {
  #blocks: QuoinBlock[] = [];
  #controller: ViewController | null = null;
  #list = element('div');
  #drawn = new Map<string, Drawn>();
  #empty: Drawn | null = null;
  #releases: (() => void)[] = [];
  #flushing = false;
  #stale = false;

  get blocks(): QuoinBlock[] {
    return this.#blocks;
  }

  set blocks(blocks: QuoinBlock[]) {
    this.#blocks = blocks;
    this.#controller?.editor.setBlocks(blocks);
  }

  connectedCallback(): void {
    const editor = createEditor({ blocks: this.#blocks, onChange: (blocks) => this.#changed(blocks) });
    const controller = new ViewController({ editor, flush: (change) => this.#flush(change) });
    const hint = element('div', { id: `quoin-view-hint-${(drawnViews += 1)}`, class: 'quoin-visually-hidden' }, HINT);
    const sink = element('div', {
      role: 'textbox',
      'aria-label': 'Selected content',
      'aria-multiline': 'true',
      contenteditable: 'true',
      spellcheck: 'false',
      tabindex: '-1',
      'data-quoin-sink': '',
    });
    const root = element('div', { class: 'quoin quoin-editor', role: 'group', 'aria-describedby': hint.id });
    root.setAttribute('aria-label', this.getAttribute('label') ?? 'Editor');
    root.append(this.#list, sink, hint);
    root.addEventListener('focusin', () => controller.engagement.engage());
    sink.addEventListener('focus', () => {
      if (heldBySink(editor.state.selection)) focusSink(controller);
    });
    this.#controller = controller;
    this.replaceChildren(root);
    this.#releases.push(controller.registerSink(sink));
    this.#draw();
    this.#releases.push(
      controller.attach(root),
      editor.subscribe(() => this.#redraw()),
    );
  }

  disconnectedCallback(): void {
    for (const release of this.#releases.splice(0).reverse()) release();
    for (const drawn of [...this.#drawn.values(), this.#empty]) drawn?.releases.forEach((release) => release());
    this.#drawn.clear();
    this.#empty = null;
    this.#controller = null;
    this.#list.replaceChildren();
    this.replaceChildren();
  }

  #changed(blocks: QuoinBlock[]): void {
    this.#blocks = blocks;
    this.dispatchEvent(new CustomEvent('quoin-change', { detail: blocks }));
  }

  // The controller wraps every edit in flush and expects the blocks drawn by the time it returns, as React's flushSync
  // draws them. A change made anywhere else is drawn as soon as it is committed.
  #flush(change: () => void): void {
    this.#flushing = true;
    try {
      change();
    } finally {
      this.#flushing = false;
    }
    if (this.#stale) this.#render();
  }

  #redraw(): void {
    if (this.#flushing) this.#stale = true;
    else this.#render();
  }

  #render(): void {
    this.#stale = false;
    this.#draw();
    this.#controller?.afterRender();
  }

  #draw(): void {
    const controller = this.#controller!;
    const { blocks } = controller.editor.state.doc;
    const live = new Set(blocks.map(({ id }) => id));
    for (const [id, drawn] of this.#drawn) if (!live.has(id)) this.#forget(id, drawn);
    this.#drawEmpty(controller, blocks.length === 0);
    const numbers = numbersOf(blocks);
    blocks.forEach((block, index) => {
      const look = lookOf(block);
      const known = this.#drawn.get(block.id);
      if (known !== undefined && known.look !== look) this.#forget(block.id, known);
      const drawn = known?.look === look ? known : drawBlock(block, look);
      this.#drawn.set(block.id, drawn);
      drawn.element.style.setProperty('--quoin-indent', String(block.indent));
      if (drawn.marker !== null) drawn.marker.textContent = look === 'bullet' ? '•' : `${numbers[index]}.`;
      if (look === 'ordered') drawn.host?.setAttribute('aria-label', `Numbered list item ${numbers[index]}`);
      const at = this.#list.children[index];
      if (at !== drawn.element) this.#list.insertBefore(drawn.element, at ?? null);
      if (drawn.releases.length === 0) this.#register(controller, block.id, drawn);
    });
    controller.refreshHosts();
  }

  #register(controller: ViewController, id: string, drawn: Drawn): void {
    drawn.releases.push(controller.registerBlockElement(id, drawn.element));
    if (drawn.host === null) return;
    drawn.releases.push(controller.registry.register(id, REGION, drawn.host));
    controller.renderHost(id, REGION);
  }

  #forget(id: string, drawn: Drawn): void {
    for (const release of drawn.releases.splice(0)) release();
    drawn.element.remove();
    this.#drawn.delete(id);
  }

  #drawEmpty(controller: ViewController, empty: boolean): void {
    if (empty === (this.#empty !== null)) return;
    if (!empty) {
      for (const release of this.#empty!.releases.splice(0)) release();
      this.#empty!.element.remove();
      this.#empty = null;
      return;
    }
    const placeholder = this.getAttribute('placeholder') ?? 'Write something';
    const host = textBox('Paragraph', { 'data-quoin-empty': '', 'data-placeholder': placeholder });
    host.addEventListener('click', () => host.focus());
    this.#list.append(host);
    renderInline(host, [], []);
    this.#empty = { look: 'empty', element: host, host, marker: null, releases: [controller.registerEmptyHost(host)] };
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'quoin-view': QuoinView;
  }
}
```
