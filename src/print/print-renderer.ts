import type { ReactNode } from 'react';
import type { BlockRenderer } from '../engine/render/html-env';
import type { HtmlElement } from '../engine/render/html-node';
import type { AnyBlockDefinition } from '../registry';
import { viewRenderer, type ViewBlockOptions } from '../view-static/view-renderer';

const printed = (definitions: readonly AnyBlockDefinition[]): AnyBlockDefinition[] =>
  definitions.map((definition) => (definition.print ? ({ ...definition, preview: definition.print } as AnyBlockDefinition) : definition));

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
    const marked: HtmlElement = { ...node, attrs: [...node.attrs, ['data-quoin-print', splitBlocks.includes(block.type) ? 'split' : 'whole']] };
    if (slots.has(node)) slots.set(marked, slots.get(node));
    return marked;
  };
}
