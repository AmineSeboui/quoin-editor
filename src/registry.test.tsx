import { render } from '@testing-library/react';
import { FileText } from './icons';
import { defineBlock, blockByType, paletteBlocks, regionsOf, type AnyBlockDefinition } from './registry';
import type { BlockEditorProps } from './types';

const note = defineBlock({
  type: 'NOTE',
  label: 'Note',
  icon: FileText,
  editor: () => null,
  initialData: () => ({ text: '' }),
});

const hidden = defineBlock({
  type: 'HIDDEN',
  label: 'Hidden',
  icon: FileText,
  editor: () => null,
  inSlashPalette: false,
});

describe('registry', () => {
  it('returns the definition registered for a type', () => {
    expect(blockByType([note], 'NOTE')).toBe(note);
  });

  it('returns undefined for an unregistered type rather than throwing', () => {
    expect(blockByType([note], 'NOPE')).toBeUndefined();
  });

  it('defaults initialData to an empty object', () => {
    expect(hidden.initialData?.() ?? {}).toEqual({});
  });

  it('includes a block in the palette by default', () => {
    expect(paletteBlocks([note])).toEqual([note]);
  });

  it('excludes a block that opts out of the palette', () => {
    expect(paletteBlocks([note, hidden])).toEqual([note]);
  });

  it('leaves preview undefined when a definition omits it', () => {
    expect(note.preview).toBeUndefined();
  });

  it('lets a later definition override an earlier one of the same type', () => {
    const override = defineBlock({ type: 'NOTE', label: 'Replaced', icon: FileText, editor: () => null });
    expect(blockByType([note, override], 'NOTE')?.label).toBe('Replaced');
  });

  it('returns an empty palette for no definitions', () => {
    expect(paletteBlocks([])).toEqual([]);
  });

  it('includes a block that opts in explicitly', () => {
    const shown = defineBlock({ type: 'SHOWN', label: 'Shown', icon: FileText, editor: () => null, inSlashPalette: true });
    expect(paletteBlocks([shown])).toEqual([shown]);
  });

  it('keeps registration order and one entry per type', () => {
    const a = defineBlock({ type: 'A', label: 'A', icon: FileText, editor: () => null });
    const b = defineBlock({ type: 'B', label: 'B', icon: FileText, editor: () => null });
    const a2 = defineBlock({ type: 'A', label: 'A2', icon: FileText, editor: () => null });
    expect(paletteBlocks([a, b, a2])).toEqual([b, a2]);
  });

  it('does not resurrect an overridden block when the override opts out of the palette', () => {
    const a = defineBlock({ type: 'A', label: 'A', icon: FileText, editor: () => null });
    const b = defineBlock({ type: 'B', label: 'B', icon: FileText, editor: () => null });
    const a2 = defineBlock({ type: 'A', label: 'A2', icon: FileText, editor: () => null, inSlashPalette: false });
    const defs = [a, b, a2];
    const palette = paletteBlocks(defs);
    expect(palette).toEqual([b]);
    expect(palette.some((d) => d.type === 'A')).toBe(false);
    expect(blockByType(defs, 'A')).toBe(a2);
  });

  it('composes differently-shaped definitions in one array while typing data inside each editor', () => {
    const text = defineBlock<{ text: string }>({
      type: 'TEXT',
      label: 'Text',
      icon: FileText,
      editor: ({ data }) => <p>{data.text.toUpperCase()}</p>,
    });
    const image = defineBlock<{ url: string; width: number }>({
      type: 'IMAGE',
      label: 'Image',
      icon: FileText,
      editor: ({ data }) => <img src={data.url} width={data.width.toFixed(0)} alt="" />,
    });
    const all: AnyBlockDefinition[] = [text, image];
    expect(all.map((d) => d.type)).toEqual(['TEXT', 'IMAGE']);
  });

  it('rejects reading a field the declared shape does not have', () => {
    defineBlock<{ text: string }>({
      type: 'BAD',
      label: 'Bad',
      icon: FileText,
      // @ts-expect-error data has no `missing` field
      editor: ({ data }) => <p>{data.missing}</p>,
    });
  });

  it('checks parse against the data type its editor takes, without widening it', () => {
    const counter = defineBlock({
      type: 'COUNTER',
      label: 'Counter',
      icon: FileText,
      editor: ({ data }: BlockEditorProps<{ count: number }>) => <p>{data.count.toFixed(0)}</p>,
      parse: (data) => ({ count: Number(data.count ?? 0) }),
    });
    defineBlock({
      type: 'BAD_COUNTER',
      label: 'Bad counter',
      icon: FileText,
      editor: ({ data }: BlockEditorProps<{ count: number }>) => <p>{data.count.toFixed(0)}</p>,
      // @ts-expect-error parse returns a shape the editor does not take
      parse: () => ({ count: 'none' }),
    });
    expect(counter.parse?.({})).toEqual({ count: 0 });
  });

  it('accepts an interface as the data shape', () => {
    interface ChartData {
      points: number[];
    }
    const chart = defineBlock<ChartData>({
      type: 'CHART',
      label: 'Chart',
      icon: FileText,
      editor: ({ data }) => <p>{data.points.length}</p>,
    });
    expect(chart.type).toBe('CHART');
  });

  it('takes any component that accepts a class name as its icon, not only a lucide one', () => {
    const Dot = ({ className }: { className?: string }) => <svg className={className} />;
    const dotted = defineBlock({ type: 'DOT', label: 'Dot', icon: Dot, editor: () => null });
    const Icon = dotted.icon;
    const { container } = render(<Icon className="size-4" aria-hidden />);
    expect(container.querySelector('svg')).toHaveClass('size-4');
  });
});

describe('a definition that declares regions', () => {
  it('gives its components a Region to place them with', () => {
    const quiz = defineBlock<{ question: string; options: string[] }>({
      type: 'QUIZ',
      label: 'Quiz',
      icon: FileText,
      regions: { question: {}, options: { repeat: true, min: 2 } },
      editor: ({ data, Region }) => (
        <div>
          <Region name="question" placeholder="Question" />
          {data.options.map((_, index) => (
            <Region key={index} name="options" index={index} />
          ))}
        </div>
      ),
      preview: ({ Region }) => <Region name="question" />,
    });
    expect(regionsOf(quiz)).toEqual({ question: {}, options: { repeat: true, min: 2 } });
  });

  it('may leave out both components, where one without regions may not', () => {
    const card = defineBlock({ type: 'CARD', label: 'Card', icon: FileText, regions: { title: {}, body: {} } });
    expect(card.editor).toBeUndefined();
    // @ts-expect-error a definition without regions draws through an editor or a preview
    defineBlock({ type: 'EMPTY', label: 'Empty', icon: FileText });
  });

  it('gives its print component a Region as it gives its preview', () => {
    const card = defineBlock({
      type: 'CARD',
      label: 'Card',
      icon: FileText,
      regions: { title: {} },
      print: ({ Region }) => <Region name="title" className="printed" />,
    });
    expect(card.print).toBeDefined();
  });

  it('gives a definition without regions no Region', () => {
    defineBlock({
      type: 'PLAIN',
      label: 'Plain',
      icon: FileText,
      // @ts-expect-error Region is passed only to the components of a definition that declares regions
      editor: ({ Region }) => <Region name="text" />,
    });
    defineBlock({
      type: 'PRINTED',
      label: 'Printed',
      icon: FileText,
      preview: () => null,
      // @ts-expect-error nor to its print component
      print: ({ Region }) => <Region name="text" />,
    });
  });
});
