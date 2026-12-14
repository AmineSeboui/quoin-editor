import { markRowStarts } from './row-starts';

function canvas() {
  const root = document.createElement('div');
  for (const id of ['g', 'h']) {
    const row = root.appendChild(document.createElement('div'));
    row.dataset.quoinColumns = id;
  }
  const shell = root.appendChild(document.createElement('div'));
  shell.setAttribute('data-quoin-block', '');
  shell.dataset.blockId = 'g';
  return root;
}

const marks = (root: HTMLElement) =>
  [...root.children].map((child) => child.getAttribute('data-quoin-page-start'));

describe('markRowStarts', () => {
  it('marks each row of columns that starts a page with that page, and no other', () => {
    const root = canvas();
    markRowStarts(root, new Map([['h', 2]]));
    expect(marks(root)).toEqual([null, '2', null]);
    markRowStarts(root, new Map([['g', 1]]));
    expect(marks(root)).toEqual(['1', null, null]);
    markRowStarts(root, new Map());
    expect(marks(root)).toEqual([null, null, null]);
  });
});
