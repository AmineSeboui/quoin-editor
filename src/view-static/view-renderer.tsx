import type { ReactNode } from 'react';
import type { CodeHighlighter } from '../blocks/code/code-highlighter';
import { coreBlockSpecs } from '../engine/blocks/core-specs';
import { blockNode } from '../engine/render/block-node';
import type { BlockRenderer, HtmlEnv } from '../engine/render/html-env';
import type { HtmlElement } from '../engine/render/html-node';
import { declaredOf } from '../blocks/regions/region-kinds';
import { RegionList } from '../blocks/regions/RegionList';
import type { EngineBlock } from '../engine/model/types';
import { devWarn } from '../dev-warn';
import { blockByType, parsedData, type AnyBlockDefinition } from '../registry';
import { highlightedCode } from './code-nodes';
import { entriesIn, staticRegion } from './static-regions';

export type ViewBlockOptions = {
  readonly blockTypes?: readonly AnyBlockDefinition[];
  readonly highlight?: CodeHighlighter;
};

const QUOIN_TYPES = new Set(coreBlockSpecs.map((spec) => spec.type));

// A server render has no error boundary to catch a throw, so data that does not parse draws as Quoin's own node.
function previewData(definition: AnyBlockDefinition, stored: unknown): Record<string, unknown> | undefined {
  try {
    return parsedData(definition, (stored as Record<string, unknown> | undefined) ?? {});
  } catch {
    devWarn(`the block type "${definition.type}" has data its \`parse\` throws on, so it is drawn without its \`preview\`.`);
    return undefined;
  }
}

// A definition that declares regions draws them in its preview through a `Region`, or one under the other without one.
function hostDrawing(definition: AnyBlockDefinition, block: EngineBlock, env: HtmlEnv): ReactNode | undefined {
  const { preview: Preview } = definition;
  const stored = (block.attrs.data as Record<string, unknown> | undefined) ?? {};
  const data = Preview && previewData(definition, stored);
  const declared = declaredOf(definition);
  if (declared === undefined) return Preview && data && <Preview data={data} blockId={block.id} />;
  const Region = staticRegion(block.type, declared, stored, env);
  if (Preview === undefined) return <RegionList declared={declared} entries={entriesIn(stored)} Region={Region} />;
  return data && <Preview data={data} blockId={block.id} Region={Region} />;
}

/**
 * Draws each block as toHTML does, with code through the highlighter and a block of a type Quoin does not draw itself
 * through the preview of its definition, which it puts in `slots`.
 */
export function viewRenderer({ blockTypes = [], highlight }: ViewBlockOptions, slots: Map<HtmlElement, ReactNode>): BlockRenderer {
  return (block, view, env) => {
    const node = blockNode(block, view, env);
    if (typeof node === 'string') return node;
    if (block.type === 'CODE') return highlightedCode(node, block, highlight);
    const definition = QUOIN_TYPES.has(block.type) ? undefined : blockByType(blockTypes, block.type);
    const drawing = definition && hostDrawing(definition, block, env);
    if (drawing) slots.set(node, drawing);
    return node;
  };
}
