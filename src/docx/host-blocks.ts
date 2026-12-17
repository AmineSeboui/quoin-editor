import type { QuoinBlock } from '../engine/model/quoin-block';
import type { EngineBlock } from '../engine/model/types';
import type { DocxContext } from './docx-context';
import type { DocxOptions } from './docx-options';
import { createKit, partsXml } from './kit/docx-kit';

const NO_HOST: DocxContext['host'] = () => null;

/** Finds the block the host gave for a block of its own type, and the writer of that type; a repeated id finds none. */
export function hostBlocks(blocks: readonly QuoinBlock[], writers: DocxOptions['blocks']): DocxContext['host'] {
  if (!writers) return NO_HOST;
  const byId = new Map<string, QuoinBlock | null>();
  for (const block of blocks) byId.set(block.id, byId.has(block.id) ? null : block);
  return (block) => {
    const given = byId.get(block.id);
    const writer = Object.hasOwn(writers, block.type) ? writers[block.type] : undefined;
    return given?.type === block.type && typeof writer === 'function' ? { block: given, writer } : null;
  };
}

/** What the host's writer gives for a block, or null when it has none, throws, or gives no parts of the kit. */
export function hostXml(block: EngineBlock, ctx: DocxContext): string | null {
  const host = ctx.host(block);
  if (host === null) return null;
  try {
    return partsXml(host.writer(host.block, createKit(ctx)), ctx);
  } catch {
    return null;
  }
}
