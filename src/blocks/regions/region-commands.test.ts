import { coreExtensions, defineExtension, textSelection, type QuoinBlock } from '../../engine';
import { key, md, startEditor } from '../../engine/test-support/editor-fixtures';
import { regionKeymap } from './region-commands';
import { declaredRegions } from './region-declarations';
import { regionBlockSpec } from './region-spec';

const QUIZ = declaredRegions({ question: {}, options: { repeat: true, min: 2, max: 3 } }, 'QUIZ');
const kinds = new Map([['QUIZ', QUIZ]]);

const quiz = (question: string, options: string[]): QuoinBlock => ({
  id: 'q',
  type: 'QUIZ',
  data: { question, options, correct: 0 },
});

function quizEditor(question: string, options: string[]) {
  const regions = defineExtension({
    name: 'regions',
    priority: 200,
    blocks: [regionBlockSpec('QUIZ', QUIZ)],
    keymap: regionKeymap(kinds),
  });
  const { editor } = startEditor([md('p', 'Above'), quiz(question, options), md('r', 'Below')], {
    extensions: [...coreExtensions(), regions],
  });
  const caretIn = (region: string, offset = 0) =>
    editor.commands.setSelection(textSelection({ block: 'q', region, offset }));
  const head = () => {
    const { selection } = editor.state;
    return selection?.kind === 'text'
      ? [selection.head.block, selection.head.region, selection.head.offset]
      : selection;
  };
  const data = () => editor.getBlocks()[1].data;
  const press = (name: string, shiftKey = false) => editor.handleKey(key(name, { shiftKey }));
  return { editor, caretIn, head, data, press };
}

describe('Enter in a block with regions', () => {
  it('adds the next entry of a repeated region, carrying the text after the caret', () => {
    const { caretIn, head, data, press } = quizEditor('Pick', ['ab', 'c']);
    caretIn('1:options:0', 1);
    expect(press('Enter')).toBe(true);
    expect(data()).toEqual({
      question: 'Pick',
      options: ['a', 'b', 'c'],
      correct: 0,
    });
    expect(head()).toEqual(['q', '1:options:1', 0]);
  });

  it('moves to the next region from a region that does not repeat', () => {
    const { caretIn, head, data, press } = quizEditor('Pick', ['a', 'b']);
    caretIn('0:question', 2);
    expect(press('Enter')).toBe(true);
    expect(data().question).toBe('Pick');
    expect(head()).toEqual(['q', '1:options:0', 0]);
  });

  it('moves on instead of adding an entry past the most a region takes', () => {
    const { editor, caretIn, head, data, press } = quizEditor('Pick', ['a', 'b', 'c']);
    caretIn('1:options:2', 1);
    expect(press('Enter')).toBe(true);
    expect(data().options).toEqual(['a', 'b', 'c']);
    const after = editor.getBlocks()[2];
    expect(after).toMatchObject({ type: 'MARKDOWN', data: { markdown: '' } });
    expect(head()).toEqual([after.id, 'text', 0]);
  });

  it('leaves the block from an empty last entry, removing it', () => {
    const { editor, caretIn, head, data, press } = quizEditor('Pick', ['a', 'b', '']);
    caretIn('1:options:2');
    expect(press('Enter')).toBe(true);
    expect(data().options).toEqual(['a', 'b']);
    expect(editor.getBlocks()).toHaveLength(4);
    expect(head()).toEqual([editor.getBlocks()[2].id, 'text', 0]);
  });

  it('breaks the line with Shift', () => {
    const { caretIn, data, press } = quizEditor('Pick', ['a', 'b']);
    caretIn('0:question', 2);
    expect(press('Enter', true)).toBe(true);
    expect(data().question).toBe('Pi\\\nck');
  });

  it('leaves a paragraph to the core keys', () => {
    const { editor, press } = quizEditor('Pick', ['a', 'b']);
    editor.commands.setSelection(textSelection({ block: 'p', region: 'text', offset: 5 }));
    expect(press('Enter')).toBe(true);
    expect(editor.getBlocks().map((block) => block.type)).toEqual(['MARKDOWN', 'MARKDOWN', 'QUIZ', 'MARKDOWN']);
  });
});

describe('Backspace and Delete in a block with regions', () => {
  it('removes an empty entry above the fewest and goes to the end of the region before', () => {
    const { caretIn, head, data, press } = quizEditor('Pick', ['a', '', 'c']);
    caretIn('1:options:1');
    expect(press('Backspace')).toBe(true);
    expect(data().options).toEqual(['a', 'c']);
    expect(head()).toEqual(['q', '1:options:0', 1]);
  });

  it('keeps an empty entry at the fewest and stops at the edge of a region', () => {
    const { caretIn, head, data, press } = quizEditor('Pick', ['a', '']);
    caretIn('1:options:1');
    press('Backspace');
    expect(data()).toEqual({
      question: 'Pick',
      options: ['a', ''],
      correct: 0,
    });
    expect(head()).toEqual(['q', '1:options:1', 0]);
    caretIn('1:options:0', 1);
    press('Delete');
    expect(data().options).toEqual(['a', '']);
  });

  it('deletes text inside a region as anywhere else', () => {
    const { caretIn, data, press } = quizEditor('Pick', ['ab', 'c']);
    caretIn('1:options:0', 2);
    press('Backspace');
    expect(data().options).toEqual(['a', 'c']);
  });
});

describe('Tab in a block with regions', () => {
  it('moves to the end of the next and the previous region, and stops at the first and the last', () => {
    const { editor, caretIn, head, press } = quizEditor('Pick', ['a', 'bc']);
    caretIn('0:question');
    expect(press('Tab')).toBe(true);
    expect(head()).toEqual(['q', '1:options:0', 1]);
    press('Tab');
    press('Tab');
    expect(head()).toEqual(['q', '1:options:1', 2]);
    expect(press('Tab', true)).toBe(true);
    expect(head()).toEqual(['q', '1:options:0', 1]);
    press('Tab', true);
    press('Tab', true);
    expect(head()).toEqual(['q', '0:question', 4]);
    expect(editor.getBlocks()[1].indent).toBeUndefined();
  });
});
