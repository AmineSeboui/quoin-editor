import type { EditorState, EngineBlock, Inline, Pos } from '../../engine';
import { blockById } from '../../engine/model/doc';
import { regionKey, type DeclaredRegion } from './region-declarations';
import { regionKeyParts } from '../../engine/blocks/region-keys';
import { orderedKeys } from './region-spec';

/** The declared regions of each block type whose definition declares them. */
export type RegionKinds = ReadonlyMap<string, readonly DeclaredRegion[]>;

export type RegionCaret = {
  readonly block: EngineBlock;
  readonly head: Pos;
  readonly keys: readonly string[];
  readonly region: DeclaredRegion | undefined;
};

export function regionOf(kinds: RegionKinds, block: EngineBlock, key: string): DeclaredRegion | undefined {
  const name = regionKeyParts(key)?.name;
  return kinds.get(block.type)?.find((region) => region.name === name);
}

/** The head of a text selection inside a block with declared regions. */
export function regionCaret({ doc, selection }: EditorState, kinds: RegionKinds): RegionCaret | null {
  if (selection?.kind !== 'text') return null;
  const { head } = selection;
  const block = blockById(doc, head.block);
  if (!block || !kinds.has(block.type)) return null;
  return {
    block,
    head,
    keys: orderedKeys(block),
    region: regionOf(kinds, block, head.region),
  };
}

export const entryKeys = (block: EngineBlock, region: DeclaredRegion): string[] =>
  orderedKeys(block).filter((key) => {
    const parts = regionKeyParts(key);
    return parts?.name === region.name && parts.index !== undefined;
  });

/** The block with the entries of a repeated region replaced, numbered again from 0. */
export function withEntries(block: EngineBlock, region: DeclaredRegion, entries: readonly Inline[]): EngineBlock {
  const kept = new Set(entryKeys(block, region));
  const regions = Object.fromEntries(Object.entries(block.regions).filter(([key]) => !kept.has(key)));
  entries.forEach((inline, index) => {
    regions[regionKey(region, index)] = inline;
  });
  return { ...block, regions };
}
