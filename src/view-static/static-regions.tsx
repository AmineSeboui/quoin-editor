import type { ComponentType } from 'react';
import { placedRegion, type DeclaredRegion } from '../blocks/regions/region-declarations';
import { inlineCodec } from '../engine/markdown/inline/serialize-inline';
import { inlineOf, type HtmlEnv } from '../engine/render/html-env';
import type { RegionProps } from '../types';
import { reactNodes } from './html-to-react';

type Data = Record<string, unknown>;

function storedMarkdown(data: Data, region: DeclaredRegion, entry: number | undefined): string {
  const value = data[region.name];
  const stored = entry === undefined ? value : Array.isArray(value) ? value[entry] : undefined;
  return typeof stored === 'string' ? stored : '';
}

/** A `Region` that draws the markdown a block stores for a region as the HTML `toHTML` writes for text. */
export function staticRegion(
  type: string,
  declared: readonly DeclaredRegion[],
  data: Data,
  env: HtmlEnv,
): ComponentType<RegionProps> {
  return function Region({ name, index, className }: RegionProps) {
    const placed = placedRegion(type, declared, name, index);
    if (placed === undefined) return null;
    const markdown = storedMarkdown(data, placed.region, placed.entry);
    return <div className={className}>{reactNodes(inlineOf(inlineCodec.parse(markdown), env))}</div>;
  };
}

/** How many entries the data stores for a repeated region. */
export const entriesIn = (data: Data) => (region: DeclaredRegion) => {
  const value = data[region.name];
  return Array.isArray(value) ? value.length : 0;
};
