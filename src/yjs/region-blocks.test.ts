import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { regionBlocksExtension } from '../blocks/regions/region-extension';
import { quiz, quizBlock } from '../blocks/test-support/quiz';
import { ListTodo } from '../icons';
import { defineBlock } from '../registry';
import { textSelection } from '../engine';
import { key, md } from '../engine/test-support/editor-fixtures';
import { linkedDocs, peer, type Peer } from './test-support/peers';

const extensions = [regionBlocksExtension([quiz])];
const quizOf = ({ editor }: Peer) => editor.getBlocks().find((block) => block.id === 'q')?.data;
const regionsOf = ({ editor }: Peer) => editor.state.doc.blocks.find((block) => block.id === 'q')?.regions ?? {};
const OPTIONS = { repeat: true, min: 2, max: 4 } as const;
const quizWith = (regions: Record<string, object>) => [
  regionBlocksExtension([defineBlock({ type: 'QUIZ', label: 'Quiz', icon: ListTodo, regions })]),
];

// A client that opens what the others have written, after they wrote it.
function laterReader(from: Y.Doc, withExtensions: ReturnType<typeof quizWith>): Peer {
  const doc = new Y.Doc();
  Y.applyUpdate(doc, Y.encodeStateAsUpdate(from));
  return peer(doc, 'c', [], { extensions: withExtensions });
}

function typeIn({ editor }: Peer, region: string, offset: number, text: string): void {
  editor.commands.setSelection(textSelection({ block: 'q', region, offset }));
  editor.insertText(text);
}

describe('a block with regions edited by two clients', () => {
  it('merges what each types in a region of its own, as markdown with its marks and math', () => {
    const { docs, deliver, flush } = linkedDocs();
    const one = peer(docs[0], 'a', [md('a', 'Above'), quizBlock('q', 'Which is **bold**?', ['$x^2$', 'b'])], {
      extensions,
    });
    flush();
    const two = peer(docs[1], 'b', [], { extensions });
    expect(quizOf(two)).toEqual({
      question: 'Which is **bold**?',
      options: ['$x^2$', 'b'],
    });
    typeIn(one, '0:question', 0, 'Now: ');
    typeIn(two, '1:options:1', 1, 'c');
    deliver(0);
    deliver(1);
    expect(quizOf(one)).toEqual({
      question: 'Now: Which is **bold**?',
      options: ['$x^2$', 'bc'],
    });
    expect(quizOf(two)).toEqual(quizOf(one));
  });

  it('merges text typed in one region with an entry another client adds', () => {
    const { docs, flush } = linkedDocs();
    const one = peer(docs[0], 'a', [quizBlock('q', 'Pick', ['a', 'b'])], {
      extensions,
    });
    flush();
    const two = peer(docs[1], 'b', [], { extensions });
    one.editor.commands.setSelection(textSelection({ block: 'q', region: '1:options:1', offset: 1 }));
    one.editor.handleKey(key('Enter'));
    one.editor.insertText('c');
    typeIn(two, '0:question', 4, ' one');
    flush();
    expect(quizOf(one)).toEqual({
      question: 'Pick one',
      options: ['a', 'b', 'c'],
    });
    expect(quizOf(two)).toEqual(quizOf(one));
  });

  it('gives a client without the definition the text of each region in its data', () => {
    const { docs, flush } = linkedDocs();
    const one = peer(docs[0], 'a', [quizBlock('q', 'Pick', ['$x^2$', 'b'], 1)], { extensions });
    flush();
    const two = peer(docs[1], 'b', []);
    typeIn(one, '0:question', 4, ' one');
    flush();
    expect(quizOf(two)).toEqual({ question: 'Pick one', options: ['$x^2$', 'b'], correct: 1 });
  });

  it.each([
    ['adds an entry above it', ['a', 'b', 'c'], '1:options:0', 1, 'Enter', '1:options:2', ['a', 'new', 'b', 'cX']],
    [
      'removes an empty entry above it',
      ['a', '', 'c', 'd'],
      '1:options:1',
      0,
      'Backspace',
      '1:options:3',
      ['a', 'c', 'dX'],
    ],
  ] as const)(
    'keeps text typed in an entry while another client %s',
    (_, options, at, offset, pressed, typed, merged) => {
      const { docs, deliver, flush } = linkedDocs();
      const one = peer(docs[0], 'a', [quizBlock('q', 'Pick', [...options])], { extensions });
      flush();
      const two = peer(docs[1], 'b', [], { extensions });
      one.editor.commands.setSelection(textSelection({ block: 'q', region: at, offset }));
      one.editor.handleKey(key(pressed));
      if (pressed === 'Enter') one.editor.insertText('new');
      typeIn(two, typed, 1, 'X');
      deliver(1);
      deliver(0);
      expect(quizOf(one)).toEqual({ question: 'Pick', options: merged });
      expect(quizOf(two)).toEqual(quizOf(one));
    },
  );

  describe('opened by a client whose definition has changed since', () => {
    it('lets that client type in a region added at the end, and keeps what it types', () => {
      const { docs, flush } = linkedDocs();
      const one = peer(docs[0], 'a', [quizBlock('q', 'Pick', ['a', 'b'])], { extensions });
      flush();
      const withHint = quizWith({ question: {}, options: OPTIONS, hint: {} });
      const two = peer(docs[1], 'b', [], { extensions: withHint });
      expect(quizOf(two)).toEqual({ question: 'Pick', options: ['a', 'b'], hint: '' });
      typeIn(two, '2:hint', 0, 'Think');
      flush();
      expect(quizOf(two)).toEqual({ question: 'Pick', options: ['a', 'b'], hint: 'Think' });
      expect(quizOf(one)).toEqual({ question: 'Pick', options: ['a', 'b'] });
      expect(quizOf(laterReader(docs[0], withHint))).toEqual(quizOf(two));
    });

    it('keeps the text of the regions a new first region moves, under their old keys, out of reach', () => {
      const { docs, flush } = linkedDocs();
      const one = peer(docs[0], 'a', [quizBlock('q', 'Pick', ['a', 'b'])], { extensions });
      flush();
      const introFirst = quizWith({ intro: {}, question: {}, options: OPTIONS });
      const two = peer(docs[1], 'b', [], { extensions: introFirst });
      expect(quizOf(two)).toEqual({ intro: '', question: 'Pick', options: ['a', 'b'] });
      expect(Object.keys(regionsOf(two))).toEqual(expect.arrayContaining(['0:question', '1:question', '2:options:0']));
      expect(regionsOf(two)['1:question']).toEqual([]);
      typeIn(two, '0:intro', 0, 'Read');
      flush();
      expect(quizOf(two)).toEqual({ intro: 'Read', question: 'Pick', options: ['a', 'b'] });
      expect(quizOf(one)).toEqual({ question: 'Pick', options: ['a', 'b'] });
      typeIn(two, '1:question', 0, 'New');
      flush();
      expect(quizOf(two)).toEqual({ intro: 'Read', question: 'New', options: ['a', 'b'] });
      expect(quizOf(one)).toEqual({ question: 'Pick', options: ['a', 'b'] });
    });
  });
});
