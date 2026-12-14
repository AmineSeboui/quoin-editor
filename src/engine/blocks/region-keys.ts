import { compareRegionNames } from '../model/compare';
import type { Inline } from '../model/types';

export type RegionKeyParts = { readonly order: number; readonly name: string; readonly index?: number };

const DIGITS = /^\d+$/;

/**
 * The name and the entry of a region a host's definition declares, keyed by its order, its name and for a repeated
 * region its entry, as `0:question` and `1:options:2`. Null for any other key, such as `text` or `cell:0:1`.
 */
export function regionKeyParts(key: string): RegionKeyParts | null {
  const [order, name, index, ...rest] = key.split(':');
  if (name === undefined || rest.length > 0 || !DIGITS.test(order)) return null;
  if (index === undefined) return { order: Number(order), name };
  return DIGITS.test(index) ? { order: Number(order), name, index: Number(index) } : null;
}

/** The markdown of each region such a key names, under its name, the entries of a repeated one as an array in order. */
export function regionsAsData(
  regions: Readonly<Record<string, Inline>>,
  serialize: (inline: Inline) => string,
): Record<string, string | string[]> {
  const data: Record<string, string | string[]> = {};
  for (const key of Object.keys(regions).sort(compareRegionNames)) {
    const parts = regionKeyParts(key);
    if (parts === null) continue;
    const markdown = serialize(regions[key]);
    const list = data[parts.name];
    data[parts.name] = parts.index === undefined ? markdown : [...(Array.isArray(list) ? list : []), markdown];
  }
  return data;
}
