// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { FIXTURE_PNG } from '../../e2e/app/fixture-png';
import type { QuoinBlock } from '../engine/model/quoin-block';
import type { DocxBlockWriter, DocxKit, DocxPart } from './index';
import { KATEX_FIXTURES } from './omml/katex-fixtures';
import { textOf } from './test-support/unzip';
import { exportDocument, xmlError } from './test-support/word-document';

const md = (id: string, markdown: string): QuoinBlock => ({ id, type: 'MARKDOWN', data: { markdown } });
const quiz = (id: string, question: string): QuoinBlock => ({ id, type: 'QUIZ', data: { question } });
const texts = (doc: { paragraphs: { text: string }[] }) => doc.paragraphs.map(({ text }) => text);
const asked: DocxBlockWriter = (block, docx) => [docx.paragraph([docx.run(String(block.data.question))])];
const png = () => Uint8Array.from(Buffer.from(FIXTURE_PNG.base64, 'base64'));

describe("a host's own block types", () => {
  it('are written by the writer of their type in place of their fallback line, given the block as the host gave it', async () => {
    const blocks = [md('a', 'Before'), quiz('q', 'Why?'), md('b', 'After')];
    const writer = vi.fn(asked);
    const doc = await exportDocument(blocks, { blocks: { QUIZ: writer } });
    expect(texts(doc)).toEqual(['Before', 'Why?', 'After']);
    expect(writer).toHaveBeenCalledTimes(1);
    expect(writer.mock.calls[0][0]).toBe(blocks[1]);
  });

  it('never call a writer for a type Quoin writes itself', async () => {
    const writer = vi.fn(asked);
    const doc = await exportDocument([md('a', 'Hello')], { blocks: { MARKDOWN: writer } });
    expect(writer).not.toHaveBeenCalled();
    expect(texts(doc)).toEqual(['Hello']);
  });

  it('write the fallback line of a block whose writer throws or returns no parts of the kit, and the rest of the document', async () => {
    const writers: DocxBlockWriter[] = [
      () => {
        throw new Error('broken');
      },
      () => [{} as DocxPart],
      () => 'text' as unknown as DocxPart[],
      (_block, docx) => [docx.paragraph([{} as ReturnType<DocxKit['run']>])],
    ];
    for (const writer of writers) {
      const doc = await exportDocument([quiz('q', 'Why?'), md('b', 'After')], { blocks: { QUIZ: writer } });
      expect(texts(doc)).toEqual(['[QUIZ]', 'After']);
    }
  });

  it('write the fallback line of a block whose values Word cannot hold', async () => {
    const writers: ((docx: DocxKit) => DocxPart)[] = [
      (docx) => docx.paragraph([docx.run('x', { color: 'red' })]),
      (docx) => docx.paragraph([docx.run('x', { size: Number.NaN })]),
      (docx) => docx.paragraph([], { indent: -4 }),
      (docx) => docx.table([], { widths: [] }),
      (docx) => docx.table([{ cells: [{ parts: [], span: 3 }] }], { widths: [1, 1] }),
      (docx) => docx.table([{ cells: [{ parts: [], borders: { top: '#fff' } }] }], { widths: [1] }),
      (docx) => docx.paragraph([docx.picture({ data: png(), type: 'image/png', width: 0, height: 10 })]),
    ];
    for (const write of writers) {
      const doc = await exportDocument([quiz('q', 'Why?'), md('b', 'After')], { blocks: { QUIZ: (_block, docx) => [write(docx)] } });
      expect(texts(doc)).toEqual(['[QUIZ]', 'After']);
    }
  });

  it('write the fallback line of blocks whose id is repeated, and of a type no own writer is given for', async () => {
    const writer = vi.fn(asked);
    const blocks = [quiz('q', 'One'), quiz('q', 'Two'), { id: 't', type: 'toString', data: {} }];
    const doc = await exportDocument(blocks, { blocks: { QUIZ: writer } });
    expect(writer).not.toHaveBeenCalled();
    expect(texts(doc)).toEqual(['[QUIZ]', '[QUIZ]', '[toString]']);
  });

  it('write the fallback line for a part kept from another export', async () => {
    let kept: DocxPart | undefined;
    await exportDocument([quiz('q', 'Why?')], { blocks: { QUIZ: (_block, docx) => [(kept = docx.paragraph([docx.run('kept')]))] } });
    const doc = await exportDocument([quiz('q', 'Why?')], { blocks: { QUIZ: () => [kept!] } });
    expect(texts(doc)).toEqual(['[QUIZ]']);
  });

  it('write every part well-formed with every call of the kit, in both directions', async () => {
    const data = png();
    const write: DocxBlockWriter = (_block, docx) => {
      const line = docx.paragraph([docx.run('Q <1> & "2"', { bold: true, size: 12 }), docx.text('**a** $x_n$ [link](https://a.test)'), docx.math('\\frac{1}{2}')]);
      const inner = docx.table([{ cells: [{ parts: [line], borders: { top: true, start: true, bottom: 'b3261e', end: true } }] }], { widths: [1], direction: 'ltr' });
      return [
        docx.paragraph([docx.picture({ data, type: 'image/png', width: 40, height: 30, alt: 'A <red> square' })], { align: 'center', before: 6 }),
        docx.table([{ cells: [{ parts: [line, inner], span: 2, valign: 'center' }], minHeight: 20, keepTogether: true }], { widths: [2, 1], align: 'end' }),
      ];
    };
    for (const direction of ['ltr', 'rtl'] as const) {
      const { entries } = await exportDocument([quiz('q', 'Why?')], { direction, mathml: (latex) => KATEX_FIXTURES[latex], blocks: { QUIZ: write } });
      for (const name of [...entries.keys()].filter((path) => /\.(?:xml|rels)$/.test(path))) {
        expect(xmlError(textOf(entries, name)), name).toBeNull();
      }
    }
  });
});
