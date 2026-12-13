import { coreBlockSpecs } from '../../engine/blocks/core-specs';
import { devWarn } from '../../dev-warn';
import { regionsOf, type AnyBlockDefinition } from '../../registry';
import type { RegionKinds } from './region-caret';
import { declaredRegions, type DeclaredRegion } from './region-declarations';

const QUOIN_TYPES = new Set(coreBlockSpecs.map((spec) => spec.type));

const declared = new WeakMap<AnyBlockDefinition, readonly DeclaredRegion[] | undefined>();

function readRegions(definition: AnyBlockDefinition): readonly DeclaredRegion[] | undefined {
  const regions = regionsOf(definition);
  if (regions === undefined || QUOIN_TYPES.has(definition.type)) return undefined;
  const named = declaredRegions(regions).filter(({ name }) => name !== '' && !name.includes(':'));
  if (named.length < Object.keys(regions).length) {
    devWarn(
      `the block type "${definition.type}" declares a region with an empty name or a colon in it, which it leaves out.`,
    );
  }
  return named.map((region, order) => ({ ...region, order }));
}

/** The regions a definition declares, read once per definition. A type Quoin draws itself takes none. */
export function declaredOf(definition: AnyBlockDefinition): readonly DeclaredRegion[] | undefined {
  if (!declared.has(definition)) declared.set(definition, readRegions(definition));
  return declared.get(definition);
}

/** The regions of each type, the last definition of a type winning as in `blockByType`. */
export function regionKinds(definitions: readonly AnyBlockDefinition[]): RegionKinds {
  const kinds = new Map<string, readonly DeclaredRegion[]>();
  for (const definition of definitions) {
    const regions = declaredOf(definition);
    if (regions === undefined) kinds.delete(definition.type);
    else kinds.set(definition.type, regions);
  }
  return kinds;
}
