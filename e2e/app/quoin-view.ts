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
