import { act, fireEvent, screen, within } from '@testing-library/react';
import { coreBlocks } from '../../blocks/core';
import { mountCanvas, paragraph } from '../../blocks/test-support/test-canvas';
import { blockRangeSelection, type QuoinBlock } from '../../engine';
import { columnsExtension, type ColumnsOptions } from './columns-extension';

const marker = (id: string, type: string, data: Record<string, unknown> = {}): QuoinBlock => ({ id, type, data });

const group = (): QuoinBlock[] => [
  marker('s', 'COLUMNS', { widths: [0.5, 0.5] }),
  paragraph('a', 'left'),
  marker('b', 'COLUMN_BREAK'),
  paragraph('c', 'right'),
  marker('e', 'COLUMNS_END'),
];

function mount(blocks: QuoinBlock[], options: ColumnsOptions = {}, readOnly = false) {
  const mounted = mountCanvas(blocks, { blockTypes: coreBlocks, extensions: [columnsExtension(options)], readOnly });
  const caret = (block: string, offset: number) => act(() => mounted.handle().focus({ block, region: 'text', offset }));
  const type = (typed: string) => {
    for (const data of typed) {
      const event = new InputEvent('beforeinput', { inputType: 'insertText', data, bubbles: true, cancelable: true });
      act(() => void fireEvent(document.activeElement!, event));
    }
  };
  const key = (name: string, init: KeyboardEventInit = {}) =>
    act(() => void fireEvent.keyDown(document.activeElement ?? document.body, { key: name, ...init }));
  const types = () => mounted.last().map((block) => block.type);
  return { ...mounted, caret, type, key, types };
}

const mod = (mounted: ReturnType<typeof mount>) =>
  mounted.handle().controller.isMac ? { metaKey: true, shiftKey: true } : { ctrlKey: true, shiftKey: true };

describe('the columns extension', () => {
  it.each([
    ['Two columns', ['COLUMNS', 'MARKDOWN', 'COLUMN_BREAK', 'MARKDOWN', 'COLUMNS_END']],
    ['Three columns', ['COLUMNS', 'MARKDOWN', 'COLUMN_BREAK', 'MARKDOWN', 'COLUMN_BREAK', 'MARKDOWN', 'COLUMNS_END']],
  ])('inserts %s from the slash menu and writes on in the first', (title, expected) => {
    const mounted = mount([paragraph('p', '')]);
    mounted.caret('p', 0);
    mounted.type('/columns');
    const option = within(screen.getByRole('listbox', { name: 'Commands' })).getByRole('option', { name: new RegExp(title) });
    act(() => void fireEvent.click(option));
    expect(mounted.types()).toEqual(expected);
    mounted.type('x');
    const first = mounted.container.querySelector('[data-quoin-column="0"]')!;
    expect(first).toHaveTextContent('x');
  });

  it('offers no columns inside a column', () => {
    const mounted = mount(group());
    mounted.caret('a', 4);
    mounted.type('/columns');
    expect(screen.queryByRole('option', { name: /Two columns/ })).toBeNull();
  });

  it('moves the selected block to the next column and back with Mod+Shift and the arrows', () => {
    const mounted = mount(group());
    act(() => {
      const { controller } = mounted.handle();
      controller.dispatch(controller.editor.createTransaction().setSelection(blockRangeSelection('a', 'a')));
      mounted.handle().focus();
    });
    mounted.key('ArrowRight', mod(mounted));
    expect(mounted.last().map((block) => block.id)).toEqual(['s', 'b', 'a', 'c', 'e']);
    mounted.key('ArrowLeft', mod(mounted));
    expect(mounted.last().map((block) => block.id)).toEqual(['s', 'a', 'b', 'c', 'e']);
  });

  it('draws a named handle in the gap between two columns, which the arrows move', () => {
    const mounted = mount(group());
    const handle = screen.getByRole('separator', { name: 'Column width' });
    expect(handle).toHaveAttribute('aria-valuenow', '50');
    act(() => void fireEvent.keyDown(handle, { key: 'ArrowRight' }));
    expect(mounted.last()[0].data).toEqual({ widths: [0.55, 0.45] });
  });

  it('draws no handle on a read-only canvas', () => {
    mount(group(), {}, true);
    expect(screen.queryByRole('separator', { name: 'Column width' })).toBeNull();
  });

  it('gives an empty column a paragraph when it is clicked', () => {
    const mounted = mount([marker('s', 'COLUMNS'), paragraph('a', 'left'), marker('b', 'COLUMN_BREAK'), marker('e', 'COLUMNS_END')]);
    act(() => void fireEvent.click(mounted.container.querySelector('[data-quoin-column-empty]')!));
    expect(mounted.types()).toEqual(['COLUMNS', 'MARKDOWN', 'COLUMN_BREAK', 'MARKDOWN', 'COLUMNS_END']);
  });

  it('sets the stacking width on the canvas', () => {
    const mounted = mount(group(), { stackBelow: '40rem' });
    expect(mounted.handle().controller.root?.style.getPropertyValue('--quoin-columns-stack')).toBe('40rem');
  });

  it('names its moves in the block menu of a block in a column', () => {
    const mounted = mount(group());
    mounted.caret('a', 0);
    const menu = mounted.openBlockMenu();
    expect(within(menu).getByRole('menuitem', { name: 'Move to the next column' })).toBeInTheDocument();
    expect(within(menu).queryByRole('menuitem', { name: 'Move to the previous column' })).toBeNull();
  });
});
