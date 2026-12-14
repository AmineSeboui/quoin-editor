import { createBlockCodec } from '../../engine/blocks/codec';
import { coreExtensions, defineExtension } from '../../engine';
import { createEditor } from '../../engine/extension/editor';
import { declaredRegions, regionKey } from './region-declarations';
import { regionKeyParts } from '../../engine/blocks/region-keys';
import type { EngineBlock, Inline } from '../../engine/model/types';
import { regionBlockSpec } from './region-spec';

const QUIZ = declaredRegions({ question: {}, options: { repeat: true, min: 2, max: 4 } }, 'QUIZ');
const spec = regionBlockSpec('QUIZ', QUIZ);
const quiz = (data: Record<string, unknown>) => ({
  id: 'q',
  type: 'QUIZ',
  data,
});

function codec() {
  const editor = createEditor({
    blocks: [],
    extensions: [...coreExtensions(), defineExtension({ name: 'quiz', blocks: [spec] })],
  });
  return createBlockCodec(editor.state.schema);
}

describe('the region keys', () => {
  it('lead with the order of declaration, so the engine walks the regions in that order', () => {
    expect(QUIZ.map((region) => regionKey(region))).toEqual(['0:question', '1:options']);
    expect(regionKey(QUIZ[1], 10)).toBe('1:options:10');
  });

  it('read back the name and the entry, whatever the order', () => {
    expect(regionKeyParts('7:question')).toEqual({ order: 7, name: 'question' });
    expect(regionKeyParts('1:options:3')).toEqual({
      order: 1,
      name: 'options',
      index: 3,
    });
    expect(regionKeyParts('text')).toBeNull();
    expect(regionKeyParts('cell:0:1')).toBeNull();
  });

  it('keep at least one entry of a repeated region by default and never fewer than they keep', () => {
    expect(declaredRegions({ options: { repeat: true } }, 'LIST')[0]).toMatchObject({
      min: 1,
      max: Infinity,
    });
    expect(declaredRegions({ options: { repeat: true, min: 3, max: 2 } }, 'LIST')[0]).toMatchObject({ min: 3, max: 3 });
    expect(declaredRegions({ title: {} }, 'CARD')[0]).toMatchObject({
      repeat: false,
      min: 1,
      max: 1,
    });
  });

  it('leave out a name that is empty or holds a colon, warning about it, so its text stays a field of the data', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const declared = declaredRegions({ 'q:a': {}, question: {}, '': {}, 'opt:1': { repeat: true } }, 'QUIZ');
    expect(declared.map(({ name, order }) => [name, order])).toEqual([['question', 0]]);
    expect(warn.mock.calls.map(([message]) => String(message).includes('"q:a"'))).toContain(true);
    expect(warn).toHaveBeenCalledTimes(3);
    const own = regionBlockSpec('QUIZ', declared);
    const { regions, attrs } = own.fromData({ question: 'Q', 'q:a': 'Kept **as** written' }, codec().context);
    expect(Object.keys(regions)).toEqual(['0:question']);
    expect(own.toData({ id: 'q', type: 'QUIZ', indent: 0, attrs, regions }, codec().context)).toEqual({
      question: 'Q',
      'q:a': 'Kept **as** written',
    });
    warn.mockRestore();
  });
});

describe('a block with regions', () => {
  it('holds each region as text of its own and every other field as it is', () => {
    const [block] = codec().toEngineBlocks(
      quiz({
        question: 'Which is **bold**?',
        options: ['$x^2$', 'b'],
        correct: 1,
      }),
    );
    expect(Object.keys(block.regions)).toEqual(['0:question', '1:options:0', '1:options:1']);
    expect(block.regions['0:question'][1]).toMatchObject({
      text: 'bold',
      marks: [{ type: 'bold' }],
    });
    expect(block.regions['1:options:0'][0]).toMatchObject({
      kind: 'atom',
      type: 'math',
      attrs: { latex: 'x^2' },
    });
    expect(block.attrs).toEqual({ data: { correct: 1 } });
  });

  it('gives back the regions as markdown strings, the repeated one as an array in order', () => {
    const blocks = [
      quiz({
        question: 'Which is **bold**?',
        options: ['a', 'b', '$x^2$'],
        correct: 1,
      }),
    ];
    const { docFromBlocks, blocksFromDoc } = codec();
    const doc = docFromBlocks(blocks);
    const edited = { ...doc.blocks[0], regions: { ...doc.blocks[0].regions } };
    expect(blocksFromDoc({ ...doc, blocks: [edited] })[0].data).toEqual({
      correct: 1,
      question: 'Which is **bold**?',
      options: ['a', 'b', '$x^2$'],
    });
  });

  it('pads a repeated region to its fewest entries and keeps every entry past its most', () => {
    const { toEngineBlocks, toQuoin } = codec();
    expect(Object.keys(toEngineBlocks(quiz({}))[0].regions)).toEqual(['0:question', '1:options:0', '1:options:1']);
    const long = toEngineBlocks(quiz({ question: 'q', options: ['1', '2', '3', '4', '5'] }))[0];
    expect(toQuoin({ ...long, regions: { ...long.regions } }).data.options).toEqual(['1', '2', '3', '4', '5']);
  });

  it('orders entries by number, the tenth after the ninth', () => {
    const options = Array.from({ length: 11 }, (_, i) => `o${i}`);
    const block = codec().toEngineBlocks(quiz({ question: '', options }))[0];
    expect(spec.toData({ ...block }, codec().context).options).toEqual(options);
  });

  it('reads a region by its name, so a definition that reorders its regions loses no text', () => {
    const stored = {
      id: 'q',
      type: 'QUIZ',
      indent: 0,
      attrs: { data: {} },
      regions: {
        '5:question': [{ kind: 'text', text: 'Kept', marks: [] }],
        '0:options:0': [],
      },
    } as const;
    expect(spec.toData(stored, codec().context)).toEqual({
      question: 'Kept',
      options: [''],
    });
  });

  it('keeps the text a region holds under an older order over an empty one of its own, and its own text first', () => {
    const text = (value: string): Inline => [{ kind: 'text', text: value, marks: [] }];
    const block = (regions: Record<string, Inline>): EngineBlock => ({
      id: 'q',
      type: 'QUIZ',
      indent: 0,
      attrs: { data: {} },
      regions,
    });
    const moved = { '5:question': text('Old'), '0:options:0': text('a'), '0:options:1': text('b') };
    expect(
      spec.toData(block({ ...moved, '0:question': [], '1:options:0': [], '1:options:1': [] }), codec().context),
    ).toEqual({ question: 'Old', options: ['a', 'b'] });
    expect(spec.toData(block({ ...moved, '0:question': text('New') }), codec().context)).toEqual({
      question: 'New',
      options: ['a', 'b'],
    });
  });

  it('starts with every region empty and writes its text one region a line', () => {
    expect(spec.initial()).toEqual({
      attrs: { data: {} },
      regions: { '0:question': [], '1:options:0': [], '1:options:1': [] },
    });
    const block = codec().toEngineBlocks(quiz({ question: 'Pick one', options: ['a', 'b'] }))[0];
    expect(spec.toPlainText?.(block)).toBe('Pick one\na\nb');
    expect(spec.flow).toBe('structured');
    expect(spec.primaryRegion).toBe('0:question');
  });
});
