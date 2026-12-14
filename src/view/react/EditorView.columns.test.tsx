import { describe, expect, it } from 'vitest';
import { act, render } from '@testing-library/react';
import type { QuoinBlock } from '../../engine/model/quoin-block';
import type { ViewController } from '../controller/view-controller';
import { Editor, md } from './test-harness';

const marker = (id: string, type: string, data: Record<string, unknown> = {}): QuoinBlock => ({ id, type, data });

const columns: QuoinBlock[] = [
  md('p', 'before'),
  marker('s', 'COLUMNS', { widths: [1, 3] }),
  md('a', 'left'),
  marker('b', 'COLUMN_BREAK'),
  md('c', '- one'),
  md('d', '- two'),
  marker('e', 'COLUMNS_END'),
  md('q', 'after'),
];

function mount(blocks: QuoinBlock[]) {
  let controller!: ViewController;
  const view = render(<Editor options={{ blocks, onChange: () => {} }} onController={(c) => (controller = c)} />);
  return { ...view, controller };
}

const idsIn = (element: Element) =>
  Array.from(element.querySelectorAll<HTMLElement>('[data-quoin-block]'), (shell) => shell.dataset.blockId);

describe('EditorView columns', () => {
  it('draws the blocks of each column inside it, side by side, and the markers as nothing', () => {
    const { container } = mount(columns);
    const row = container.querySelector<HTMLElement>('[data-quoin-columns]')!;
    const drawn = Array.from(container.querySelectorAll('[data-quoin-block]'), (shell) => shell.parentElement?.dataset);
    expect(idsIn(container)).toEqual(['p', 'a', 'c', 'd', 'q']);
    expect(drawn[0]?.quoinColumn).toBeUndefined();
    expect(Array.from(row.querySelectorAll('[data-quoin-column]'), idsIn)).toEqual([['a'], ['c', 'd']]);
    expect(row.dataset.quoinColumns).toBe('s');
  });

  it('grows each column by its share of the row', () => {
    const { container } = mount(columns);
    const shares = Array.from(container.querySelectorAll<HTMLElement>('[data-quoin-column]'), (column) => column.style.flexGrow);
    expect(shares).toEqual(['0.25', '0.75']);
  });

  it('keeps the indent of the group, so a group nested under a block sits under it', () => {
    const nested = columns.map((block) => (block.id === 'p' ? block : { ...block, indent: 1 }));
    const { container } = mount(nested);
    expect(container.querySelector<HTMLElement>('[data-quoin-columns]')!.style.getPropertyValue('--quoin-columns-indent')).toBe('1');
  });

  it('marks a column with no blocks as empty', () => {
    const { container } = mount([marker('s', 'COLUMNS'), md('a', 'left'), marker('b', 'COLUMN_BREAK'), marker('e', 'COLUMNS_END')]);
    const [, empty] = container.querySelectorAll<HTMLElement>('[data-quoin-column]');
    expect(empty).toHaveAttribute('data-quoin-column-empty');
    expect(empty.childElementCount).toBe(0);
  });

  it('draws a group whose end is gone in the flow, and a block moved into a column inside it', () => {
    const { container, controller } = mount(columns.filter((block) => block.id !== 'e'));
    expect(container.querySelector('[data-quoin-columns]')).toBeNull();
    expect(idsIn(container)).toEqual(['p', 'a', 'c', 'd', 'q']);
    act(() => void controller.editor.setBlocks(columns));
    expect(idsIn(container.querySelector('[data-quoin-column]')!)).toEqual(['a']);
  });
});
