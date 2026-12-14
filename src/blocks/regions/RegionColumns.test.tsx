import { act, cleanup, fireEvent } from '@testing-library/react';
import type { QuoinBlock } from '../../engine';
import { columnsExtension } from '../../extensions/columns/columns-extension';
import { quiz, quizBlock } from '../test-support/quiz';
import { mountCanvas, paragraph, testBlockTypes } from '../test-support/test-canvas';

const marker = (id: string, type: string, data: Record<string, unknown> = {}): QuoinBlock => ({ id, type, data });

// The quiz first in the second column, or in the first, between a paragraph before the group and one after it.
function inColumn(second: boolean): QuoinBlock[] {
  const left = [paragraph('a', 'Left')];
  const right = [quizBlock('q', 'Pick', ['one', 'two']), paragraph('c', 'Under')];
  return [
    paragraph('p', 'Before'),
    marker('s', 'COLUMNS', { widths: [0.5, 0.5] }),
    ...(second ? left : right),
    marker('b', 'COLUMN_BREAK'),
    ...(second ? right : left),
    marker('e', 'COLUMNS_END'),
    paragraph('r', 'After'),
  ];
}

function mount(blocks: QuoinBlock[]) {
  const mounted = mountCanvas(blocks, { blockTypes: [...testBlockTypes, quiz], extensions: [columnsExtension()] });
  const caretIn = (block: string, region: string, offset: number) =>
    act(() => mounted.handle().focus({ block, region, offset }));
  const key = (name: string) =>
    act(() => void fireEvent.keyDown(document.activeElement ?? document.body, { key: name }));
  const head = () => {
    const selection = mounted.selection();
    return selection?.kind === 'text' ? [selection.head.block, selection.head.region, selection.head.offset] : null;
  };
  return { ...mounted, caretIn, key, head };
}

// Every region and line one line high at the same place, as jsdom lays out nothing, so a caret is on its first and last line.
const line = () => [new DOMRect(0, 0, 8, 16)] as unknown as DOMRectList;

beforeEach(() => {
  Range.prototype.getClientRects = line;
  vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(line);
});

afterEach(() => {
  Reflect.deleteProperty(Range.prototype, 'getClientRects');
  vi.restoreAllMocks();
});

describe('a block with regions in a column', () => {
  it('walks between its regions with the horizontal arrows', () => {
    const { caretIn, key, head } = mount(inColumn(true));
    caretIn('q', '0:question', 4);
    key('ArrowRight');
    expect(head()).toEqual(['q', '1:options:0', 0]);
    key('ArrowLeft');
    expect(head()).toEqual(['q', '0:question', 4]);
  });

  it('walks between its regions with the vertical arrows, each region one line', () => {
    const { caretIn, key, head } = mount(inColumn(true));
    caretIn('q', '0:question', 2);
    key('ArrowDown');
    expect(head()?.slice(0, 2)).toEqual(['q', '1:options:0']);
    key('ArrowDown');
    expect(head()?.slice(0, 2)).toEqual(['q', '1:options:1']);
    key('ArrowUp');
    key('ArrowUp');
    expect(head()?.slice(0, 2)).toEqual(['q', '0:question']);
  });

  it.each([
    ['horizontal', 'ArrowLeft', 'ArrowRight'],
    ['vertical', 'ArrowUp', 'ArrowDown'],
  ])(
    'leaves the block from its first and last region with the %s arrows as a paragraph in its place would',
    (_, back, on) => {
      const landings = (blocks: QuoinBlock[], first: [string, number], last: [string, number]) => {
        const { caretIn, key, head } = mount(blocks);
        caretIn('q', ...first);
        key(back);
        const before = head()?.[0];
        caretIn('q', ...last);
        key(on);
        const after = head()?.[0];
        cleanup();
        return [before, after];
      };
      const withQuiz = landings(inColumn(true), ['0:question', 0], ['1:options:1', 3]);
      const plain = inColumn(true).map((block) => (block.id === 'q' ? paragraph('q', 'Pick') : block));
      expect(withQuiz).toEqual(landings(plain, ['text', 0], ['text', 4]));
      expect(withQuiz).toEqual(['a', 'c']);
    },
  );

  it.each([
    ['the second', true],
    ['the first', false],
  ])('stops Backspace at the start of its first region when it is first in %s column', (_, second) => {
    const { caretIn, key, head, last } = mount(inColumn(second));
    caretIn('q', '0:question', 0);
    key('Backspace');
    expect(head()).toEqual(['q', '0:question', 0]);
    expect(last()?.map((block) => block.id)).toBeUndefined();
  });
});
