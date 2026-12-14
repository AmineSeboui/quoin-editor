import { act, fireEvent, screen, within } from '@testing-library/react';
import { coreBlocks } from '../../blocks/core';
import { quiz, quizBlock } from '../../blocks/test-support/quiz';
import { mountCanvas, paragraph } from '../../blocks/test-support/test-canvas';
import { fromMarkdown, toMarkdown, type QuoinBlock } from '../../engine';
import { measuredBlocks } from './measured-blocks';
import { pageExtension, type PageOptions } from './page-extension';
import { pageStartsTransaction } from './page-plugin';

const pageBreak = (id: string): QuoinBlock => ({ id, type: 'PAGE_BREAK', data: {} });

function mountPages(blocks: QuoinBlock[], options: PageOptions = {}) {
  const mounted = mountCanvas(blocks, { blockTypes: coreBlocks, extensions: [pageExtension(options)] });
  const root = () => mounted.container.querySelector<HTMLElement>('.quoin-editor')!;
  const caret = (block: string, offset: number) => act(() => mounted.handle().focus({ block, region: 'text', offset }));
  const type = (typed: string) => {
    for (const data of typed) {
      const event = new InputEvent('beforeinput', { inputType: 'insertText', data, bubbles: true, cancelable: true });
      act(() => void fireEvent(document.activeElement!, event));
    }
  };
  return { ...mounted, root, caret, type };
}

describe('the page feature', () => {
  it('lays the canvas out on its paper, with the header of the first page', () => {
    const { root } = mountPages([paragraph('a', 'One')], { pageSize: 'letter', header: { content: 'Report', pages: 'first' } });
    const scope = root().dataset.quoinPage;
    const style = root().querySelector('style')!.textContent;
    expect(style).toContain(`.quoin-editor[data-quoin-page="${scope}"]{box-sizing:border-box;width:816px;padding:96px 96px 0 96px;`);
    expect(style).toContain('@page{size:612pt 792pt;margin:0}');
    const sheets = root().querySelectorAll('.quoin-page-sheet');
    expect(sheets).toHaveLength(1);
    expect(within(sheets[0] as HTMLElement).getByText('Report')).toHaveClass('quoin-page-header');
    expect(root().querySelector('.quoin-page-print .quoin-print-header')).toHaveAttribute('data-pages', 'first');
  });

  it('styles each canvas in pages on its own, when two share a document', () => {
    const roots = [mountPages([paragraph('a', 'One')]), mountPages([paragraph('b', 'Two')], { pageSize: 'letter' })].map(
      ({ root }) => root(),
    );
    for (const root of roots) {
      const style = root.querySelector('style')!.textContent!;
      expect([...document.querySelectorAll(style.slice(0, style.indexOf('{')))]).toEqual([root]);
    }
  });

  it('inserts a page break from the slash menu, named and drawn with its label', () => {
    const { caret, type, last } = mountPages([paragraph('a', '')]);
    caret('a', 0);
    type('/page');
    const chosen = within(screen.getByRole('listbox', { name: 'Commands' })).getByRole('option', { selected: true });
    expect(chosen).toHaveTextContent('Page break');
    expect(chosen).toHaveTextContent('Start a new page');
    fireEvent.keyDown(document.activeElement!, { key: 'Enter' });
    expect(last().map(({ type: kind }) => kind)).toEqual(['PAGE_BREAK', 'MARKDOWN']);
    expect(last()[0].data).toEqual({});
    expect(screen.getByText('Page break').closest('.quoin-page-break')).not.toBeNull();
  });

  it('takes its words from the labels', () => {
    const { container } = mountPages([pageBreak('b')], { labels: { pageBreak: 'Saut de page' } });
    expect(within(container).getByText('Saut de page')).toBeInTheDocument();
  });

  it('marks the blocks that start a page with the page they start', () => {
    const { handle, shell } = mountPages([paragraph('a', 'One'), paragraph('b', 'Two')]);
    const { editor } = handle();
    act(() => editor.dispatch(pageStartsTransaction(editor.state, new Map([['b', 1]]))));
    expect(shell('b')).toHaveAttribute('data-quoin-page-start', '1');
    expect(shell('a')).not.toHaveAttribute('data-quoin-page-start');
    expect(editor.getBlocks()).toEqual([paragraph('a', 'One'), paragraph('b', 'Two')]);
  });

  it('lays out a block whose definition declares regions like any block, its regions still typed in', () => {
    const blocks = [paragraph('a', 'One'), quizBlock('q', 'Which?', ['x', 'y']), paragraph('b', 'Two')];
    const mounted = mountCanvas(blocks, { blockTypes: [...coreBlocks, quiz], extensions: [pageExtension()] });
    const { editor } = mounted.handle();
    act(() => editor.dispatch(pageStartsTransaction(editor.state, new Map([['q', 1]]))));
    expect(mounted.shell('q')).toHaveAttribute('data-quoin-page-start', '1');
    const root = mounted.container.querySelector<HTMLElement>('.quoin-editor')!;
    expect(measuredBlocks(root, 0, []).map(({ id }) => id)).toEqual(['a', 'q', 'b']);
    expect(measuredBlocks(root, 0, ['QUIZ'])[1]).toMatchObject({ id: 'q', splits: true });
    expect(within(mounted.shell('q')).getAllByRole('textbox')).toHaveLength(3);
    expect(editor.getBlocks()).toEqual(blocks);
  });

  it('draws what the host puts beside a block in the margin', () => {
    const { root } = mountPages([paragraph('a', 'One'), paragraph('b', 'Two')], {
      blockAside: (block) => (block.id === 'b' ? <em>Note</em> : null),
    });
    const asides = root().querySelectorAll('.quoin-page-aside');
    expect(asides).toHaveLength(1);
    expect(asides[0]).toHaveAttribute('data-block', 'b');
    expect(asides[0]).toHaveTextContent('Note');
  });
});

describe('a page break', () => {
  it('is stored in markdown as a comment of its type, and read back the same', () => {
    const blocks = [paragraph('a', 'One'), pageBreak('b'), paragraph('c', 'Two')];
    const markdown = toMarkdown(blocks);
    expect(markdown).toBe('One\n\n<!-- quoin:PAGE_BREAK {"data":{}} -->\n\nTwo\n');
    expect(fromMarkdown(markdown).map(({ type, data }) => ({ type, data }))).toEqual(
      blocks.map(({ type, data }) => ({ type, data })),
    );
    expect(fromMarkdown('<!-- quoin:PAGE_BREAK -->').map(({ type, data }) => ({ type, data }))).toEqual([
      { type: 'PAGE_BREAK', data: {} },
    ]);
  });
});
