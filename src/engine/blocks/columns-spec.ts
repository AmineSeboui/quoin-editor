import type { BlockSpec } from '../schema/types';
import { COLUMN_BREAK, COLUMNS, COLUMNS_END, MAX_COLUMNS } from './column-groups';
import { extraFields, withDefined, withExtra } from './data-fields';
import { markerSpec } from './marker-spec';

const storedWidths = (value: unknown): number[] | undefined =>
  Array.isArray(value) &&
  value.length > 0 &&
  value.length <= MAX_COLUMNS &&
  value.every((width) => typeof width === 'number' && Number.isFinite(width) && width > 0)
    ? value
    : undefined;

export const columnsSpec: BlockSpec = {
  type: COLUMNS,
  flow: 'void',
  fromData: (data) => ({
    attrs: withDefined({ widths: storedWidths(data.widths), extra: extraFields(data, ['widths']) }),
    regions: {},
  }),
  toData: ({ attrs }) => withExtra({ widths: storedWidths(attrs.widths) }, attrs),
  initial: () => ({ attrs: {}, regions: {} }),
};

export const columnBreakSpec = markerSpec(COLUMN_BREAK);
export const columnsEndSpec = markerSpec(COLUMNS_END);
