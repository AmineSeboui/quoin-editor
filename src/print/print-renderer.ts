import type { ReactNode } from 'react';
import type { BlockRenderer } from '../engine/render/html-env';
import { COLUMNS } from '../engine/blocks/column-groups';
import type { HtmlElement, HtmlNode } from '../engine/render/html-node';
import type { AnyBlockDefinition } from '../registry';
import { viewRenderer, type ViewBlockOptions } from '../view-static/view-renderer';

const printed = (definitions: readonly AnyBlockDefinition[]): AnyBlockDefinition[] =>
  definitions.map((definition) => (definition.print ? ({ ...definition, preview: definition.print } as AnyBlockDefinition) : definition));

const printMark = (type: string, splitBlocks: readonly string[]) => (splitBlocks.includes(type) ? 'split' : 'whole');

/** Draws each block as QuoinView does, marked to stay whole across a page break unless its type may split. */
export function printRenderer(
  { blockTypes = [], highlight }: ViewBlockOptions,
  splitBlocks: readonly string[],
  slots: Map<HtmlElement, ReactNode>,
): BlockRenderer {
  const render = viewRenderer({ blockTypes: printed(blockTypes), highlight }, slots);
  return (block, view, env) => {
    const node = render(block, view, env);
    if (typeof node === 'string') return node;
    const marked: HtmlElement = { ...node, attrs: [...node.attrs, ['data-quoin-print', printMark(block.type, splitBlocks)]] };
    if (slots.has(node)) slots.set(marked, slots.get(node));
    return marked;
  };
}

/** Marks the row of each group of columns as a block is marked, to stay whole unless `COLUMNS` may split. */
export const printedRows = (nodes: readonly HtmlNode[], splitBlocks: readonly string[]): HtmlNode[] =>
  nodes.map((node) =>
    typeof node === 'string' || !node.attrs.some(([name]) => name === 'data-columns')
      ? node
      : { ...node, attrs: [...node.attrs, ['data-quoin-print', printMark(COLUMNS, splitBlocks)]] },
  );
