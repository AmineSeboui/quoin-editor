import { act, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { resetDevWarnings } from '../../dev-warn';
import { mathExtension } from '../../extensions/math/math-extension';
import { fakeRenderMath } from '../../extensions/math/math-test-canvas';
import { mountCanvas, paragraph, testBlockTypes } from '../test-support/test-canvas';
import { card, quiz, quizBlock } from '../test-support/quiz';

const blockTypes = [...testBlockTypes, quiz, card];

function type(text: string): void {
  for (const data of text) {
    const event = new InputEvent('beforeinput', {
      inputType: 'insertText',
      data,
      bubbles: true,
      cancelable: true,
    });
    fireEvent(document.activeElement!, event);
  }
}

function mountQuiz(question = 'Which is **bold**?', options = ['$x^2$', 'b'], props = {}) {
  const canvas = mountCanvas([paragraph('a', 'Above'), quizBlock('q', question, options)], { blockTypes, ...props });
  const caretIn = (region: string, offset: number) => act(() => canvas.handle().focus({ block: 'q', region, offset }));
  const quizData = () => canvas.last()?.find((block) => block.id === 'q')?.data;
  return { ...canvas, caretIn, quizData };
}

describe('a block whose definition declares regions', () => {
  it('draws each region as text typed in place, with its marks and math', () => {
    const { shell } = mountQuiz();
    const question = screen.getByRole('textbox', { name: 'Question' });
    expect(question).toHaveAttribute('contenteditable', 'true');
    expect(within(question).getByText('bold').closest('strong')).not.toBeNull();
    const option = screen.getByRole('textbox', { name: 'Option 1' });
    expect(option.querySelector('[data-latex="x^2"], [data-quoin-atom="math"]')).not.toBeNull();
    expect(within(shell('q')).getAllByRole('textbox')).toHaveLength(3);
  });

  it('runs the math of a region left to right, as in a paragraph', () => {
    mountCanvas([quizBlock('q', 'Which?', ['$x^2$', 'b'])], {
      blockTypes,
      extensions: [mathExtension({ renderMath: fakeRenderMath })],
    });
    const formula = screen.getByRole('textbox', { name: 'Option 1' }).querySelector('[data-quoin-atom="math"]');
    expect(formula).toHaveAttribute('dir', 'ltr');
    expect(formula?.querySelector('.fake-math')).toHaveTextContent('x^2');
  });

  it('gives back each region as markdown through onChange, keeping the rest of the data', () => {
    const { caretIn, quizData } = mountQuiz();
    caretIn('0:question', 17);
    type(' Or');
    expect(quizData()).toEqual({
      question: 'Which is **bold**? Or',
      options: ['$x^2$', 'b'],
    });
    caretIn('1:options:1', 1);
    type('c');
    expect(quizData()).toEqual({
      question: 'Which is **bold**? Or',
      options: ['$x^2$', 'bc'],
    });
  });

  it('keeps the text of every region when its editor writes the rest of the data', async () => {
    const user = userEvent.setup();
    const { handle, quizData } = mountQuiz();
    const before = handle().editor.state.doc.blocks[1].regions;
    await user.click(screen.getByRole('radio', { name: 'Option 2 is correct' }));
    expect(quizData()).toEqual({
      question: 'Which is **bold**?',
      options: ['$x^2$', 'b'],
      correct: 1,
    });
    const after = handle().editor.state.doc.blocks[1].regions;
    expect(Object.keys(after).every((key) => after[key] === before[key])).toBe(true);
  });

  it('adds an option with Enter and draws it', () => {
    const { caretIn, quizData, selection } = mountQuiz();
    caretIn('1:options:1', 1);
    fireEvent.keyDown(document.activeElement!, { key: 'Enter' });
    expect(quizData()).toEqual({
      question: 'Which is **bold**?',
      options: ['$x^2$', 'b', ''],
    });
    expect(screen.getByRole('textbox', { name: 'Option 3' })).toBeInTheDocument();
    expect(selection()).toMatchObject({
      head: { block: 'q', region: '1:options:2', offset: 0 },
    });
  });

  it('removes an empty option with Backspace down to the fewest it keeps', () => {
    const { caretIn, quizData } = mountQuiz('Pick', ['a', 'b', '']);
    caretIn('1:options:2', 0);
    fireEvent.keyDown(document.activeElement!, { key: 'Backspace' });
    expect(quizData()).toEqual({ question: 'Pick', options: ['a', 'b'] });
    expect(screen.queryByRole('textbox', { name: 'Option 3' })).toBeNull();
  });

  it('puts the caret in the first region of a block it inserts', async () => {
    const user = userEvent.setup();
    const { handle, selection } = mountQuiz();
    await user.click(screen.getByRole('button', { name: 'Add a quiz' }));
    const inserted = handle().editor.getBlocks()[2];
    expect(inserted).toMatchObject({
      type: 'QUIZ',
      data: { question: '', options: ['', ''] },
    });
    expect(selection()).toMatchObject({
      kind: 'text',
      head: { block: inserted.id, region: '0:question', offset: 0 },
    });
  });

  it('draws its regions through its preview on a read-only canvas', () => {
    mountQuiz(undefined, undefined, { readOnly: true });
    const options = screen.getByRole('list', { name: 'Options' });
    expect(within(options).getAllByRole('textbox')).toHaveLength(2);
    const question = screen.getByRole('textbox', { name: 'question' });
    expect(question).toHaveAttribute('contenteditable', 'false');
    expect(question).toHaveTextContent('Which is bold?');
  });

  it('draws every region one under the other for a definition with no component', () => {
    resetDevWarnings();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    mountCanvas(
      [
        {
          id: 'c',
          type: 'CARD',
          data: { title: 'Title', body: 'Some *body*' },
        },
      ],
      { blockTypes, readOnly: true },
    );
    expect(screen.getByRole('textbox', { name: 'title' })).toHaveTextContent('Title');
    expect(screen.getByRole('textbox', { name: 'body' })).toHaveTextContent('Some body');
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('writes the markdown of its regions in the document markdown', () => {
    const { handle } = mountQuiz();
    expect(handle().toMarkdown()).toContain('"question":"Which is **bold**?"');
  });
});
