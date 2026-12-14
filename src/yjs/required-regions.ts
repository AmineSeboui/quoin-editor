import { regionKeyParts } from '../engine/blocks/region-keys';
import type { BlockSpec, Schema } from '../engine/schema/types';

/** The regions a block of a type cannot be without, which a reading gives it empty when the text holds none. */
export type RequiredRegions = (type: string) => readonly string[];

export const noRequiredRegions: RequiredRegions = () => [];

/**
 * Whether a block has its required regions alone, as a text block does, so that a region of another name reads as one
 * of them. A block whose regions a host's definition declares keeps the others, which its entries and an older
 * definition leave.
 */
export const holdsOnly = (required: readonly string[]): boolean =>
  required.length > 0 && regionKeyParts(required[0]) === null;

// A block whose regions a definition declares needs each it declares now, which a document written before the
// definition gained one lacks.
function requiredBy(spec: BlockSpec | undefined): readonly string[] {
  const names = spec === undefined ? [] : Object.keys(spec.initial().regions);
  if (spec?.flow === 'text') return names;
  return spec?.flow === 'structured' && names.length > 0 && names.every((name) => regionKeyParts(name)) ? names : [];
}

/** The regions of each text block type of `schema`, and of each type whose regions a definition declares. */
export function requiredRegions(schema: Schema): RequiredRegions {
  const known = new Map<string, readonly string[]>();
  return (type) => {
    let names = known.get(type);
    if (names === undefined) {
      names = requiredBy(schema.blocks.get(type));
      known.set(type, names);
    }
    return names;
  };
}
