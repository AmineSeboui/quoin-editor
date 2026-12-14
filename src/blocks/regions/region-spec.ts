import { str } from '../../engine/blocks/data-fields';
import { regionKeyParts, regionsAsData } from '../../engine/blocks/region-keys';
import { compareRegionNames } from '../../engine/model/compare';
import { inlineText } from '../../engine/model/inline';
import { isRecord } from '../../engine/model/is-record';
import type { EngineBlock, Inline } from '../../engine/model/types';
import type { BlockSpec, CodecContext } from '../../engine/schema/types';
import { regionKey, type DeclaredRegion } from './region-declarations';

type Data = Record<string, unknown>;

const WRITE = { escapeLineStart: true } as const;

function storedEntries(data: Data, { name, repeat, min }: DeclaredRegion): string[] {
  if (!repeat) return [str(data[name])];
  const value = data[name];
  const stored = Array.isArray(value) ? value.map(str) : [];
  return stored.length >= min ? stored : [...stored, ...Array<string>(min - stored.length).fill('')];
}

function regionsOf(declared: readonly DeclaredRegion[], data: Data, parse: (markdown: string) => Inline) {
  const regions: Record<string, Inline> = {};
  for (const region of declared) {
    const entries = storedEntries(data, region);
    entries.forEach((markdown, index) => {
      regions[regionKey(region, region.repeat ? index : undefined)] = parse(markdown);
    });
  }
  return regions;
}

export const orderedKeys = (block: EngineBlock): string[] => Object.keys(block.regions).sort(compareRegionNames);

// A shared document keeps a region under the key it was written with, so a definition that moved the region since
// finds it under an older order beside an empty one of its own. The text wins over the empty region, wherever it is.
function keysOf(region: DeclaredRegion, block: EngineBlock): string[] {
  const byOrder = new Map<number, string[]>();
  for (const key of Object.keys(block.regions)) {
    const parts = regionKeyParts(key);
    if (parts?.name !== region.name || region.repeat !== (parts.index !== undefined)) continue;
    byOrder.set(parts.order, [...(byOrder.get(parts.order) ?? []), key]);
  }
  const own = byOrder.get(region.order) ?? [];
  byOrder.delete(region.order);
  const others = [...byOrder.entries()].sort(([a], [b]) => a - b).map(([, keys]) => keys);
  const found = [own, ...others].filter((keys) => keys.length > 0);
  return found.find((keys) => keys.some((key) => block.regions[key].length > 0)) ?? found[0] ?? [];
}

function regionData(declared: readonly DeclaredRegion[], block: EngineBlock, ctx: CodecContext): Data {
  const placed = declared.flatMap((region) => keysOf(region, block)).map((key) => [key, block.regions[key]]);
  const data: Data = Object.fromEntries(declared.map(({ name, repeat }) => [name, repeat ? [] : '']));
  return {
    ...data,
    ...regionsAsData(Object.fromEntries(placed), (inline) => ctx.inline.serialize(inline, WRITE)),
  };
}

/** The spec of a host's block type whose definition declares regions: each region text of its own, the rest as data. */
export function regionBlockSpec(type: string, declared: readonly DeclaredRegion[]): BlockSpec {
  const names = new Set(declared.map((region) => region.name));
  const first = declared[0];
  return {
    type,
    flow: 'structured',
    primaryRegion: first && regionKey(first, first.repeat ? 0 : undefined),
    fromData: (data, ctx) => ({
      attrs: {
        data: Object.fromEntries(Object.entries(data).filter(([name]) => !names.has(name))),
      },
      regions: regionsOf(declared, data, (markdown) => ctx.inline.parse(markdown)),
    }),
    toData: (block, ctx) => ({
      ...(isRecord(block.attrs.data) ? block.attrs.data : {}),
      ...regionData(declared, block, ctx),
    }),
    initial: () => ({
      attrs: { data: {} },
      regions: regionsOf(declared, {}, () => []),
    }),
    toPlainText: (block) =>
      orderedKeys(block)
        .map((key) => inlineText(block.regions[key], () => ''))
        .join('\n'),
  };
}
