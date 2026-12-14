import { measuredBlocks } from './measured-blocks';

function laid<T extends HTMLElement>(element: T, top: number, height: number): T {
  Object.defineProperty(element, 'offsetTop', { configurable: true, value: top });
  Object.defineProperty(element, 'offsetHeight', { configurable: true, value: height });
  return element;
}

function shell(id: string, top: number, height: number, type = 'MARKDOWN') {
  const element = document.createElement('div');
  element.setAttribute('data-quoin-block', '');
  element.dataset.blockId = id;
  element.dataset.type = type;
  return laid(element, top, height);
}

function row(id: string, top: number, height: number, ...columns: HTMLElement[][]) {
  const element = laid(document.createElement('div'), top, height);
  element.dataset.quoinColumns = id;
  for (const [at, shells] of columns.entries()) {
    const column = element.appendChild(document.createElement('div'));
    column.dataset.quoinColumn = String(at);
    column.append(...shells);
  }
  return element;
}

function canvas(...children: HTMLElement[]) {
  const root = document.body.appendChild(document.createElement('div'));
  root.append(...children);
  return root;
}

describe('measuredBlocks', () => {
  it('measures a group of columns as one block, its row, with where each block in it sits from its top', () => {
    const root = canvas(
      shell('a', 96, 100),
      row('g', 196, 300, [shell('b', 196, 120)], [shell('c', 326, 170)]),
      shell('d', 496, 50),
    );
    expect(measuredBlocks(root, 96, [])).toEqual([
      { id: 'a', top: 0, height: 100, breakBefore: false, splits: false },
      {
        id: 'g',
        top: 100,
        height: 300,
        breakBefore: false,
        splits: false,
        inner: [
          { id: 'b', offset: 0 },
          { id: 'c', offset: 130 },
        ],
      },
      { id: 'd', top: 400, height: 50, breakBefore: false, splits: false },
    ]);
    root.remove();
  });

  it('takes off the margin a row that starts a page was pushed down by, and lets it split when its type may', () => {
    const pushed = row('g', 496, 300, [shell('b', 496, 300)]);
    pushed.setAttribute('data-quoin-page-start', '1');
    pushed.style.marginTop = '200px';
    const root = canvas(shell('a', 96, 200), pushed, shell('d', 796, 50));
    const [, group, after] = measuredBlocks(root, 96, ['COLUMNS']);
    expect(group).toMatchObject({ id: 'g', top: 200, splits: true });
    expect(after).toMatchObject({ id: 'd', top: 500 });
    root.remove();
  });
});
