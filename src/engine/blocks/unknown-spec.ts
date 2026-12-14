import type { BlockSpec, Schema } from '../schema/types';
import { regionsAsData } from './region-keys';

export function unknownBlockSpec(type: string): BlockSpec {
  return {
    type,
    flow: 'void',
    fromData: (data) => ({ attrs: { data }, regions: {} }),
    // A reader without the definition of a block whose regions it declared keeps their text in the data it gives back.
    toData: ({ attrs, regions }, ctx) => {
      const data = (attrs.data as Record<string, unknown> | undefined) ?? {};
      if (Object.keys(regions).length === 0) return data;
      return { ...data, ...regionsAsData(regions, (inline) => ctx.inline.serialize(inline, { escapeLineStart: true })) };
    },
    initial: () => ({ attrs: { data: {} }, regions: {} }),
  };
}

export function specFor(schema: Schema, type: string): BlockSpec {
  return schema.blocks.get(type) ?? unknownBlockSpec(type);
}
