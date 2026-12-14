import 'quoin-editor/dom.css';
import type { QuoinBlock } from 'quoin-editor/dom';
import { QuoinView } from './quoin-view';

const NOTES: QuoinBlock[] = [
  { id: 'title', type: 'MARKDOWN', data: { markdown: '# Notes from Monday' } },
  { id: 'hello', type: 'MARKDOWN', data: { markdown: 'Hello world' } },
  { id: 'ship', type: 'MARKDOWN', data: { markdown: '- Ship the element' } },
];

customElements.define('quoin-view', QuoinView);

const view = document.querySelector('quoin-view')!;
const changes: QuoinBlock[][] = [];
window.__quoinDom = { changes };
view.addEventListener('quoin-change', (event) => changes.push((event as CustomEvent<QuoinBlock[]>).detail));
view.blocks = NOTES;
