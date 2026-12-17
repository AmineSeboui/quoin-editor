import { columnGroups, type ColumnGroup } from '../engine/blocks/column-groups';
import type { EngineBlock } from '../engine/model/types';
import type { DocxContext } from './docx-context';
import { blockScope } from './kit/docx-kit';
import { kitTable } from './kit/kit-table';
import { newPart, partWrites } from './kit/kit-types';

/** Writes blocks that hold no group of columns. */
export type FlowXml = (blocks: readonly EngineBlock[], ctx: DocxContext) => string;

function groupXml({ columns, widths }: ColumnGroup, blocks: readonly EngineBlock[], ctx: DocxContext, flow: FlowXml): string {
  const owner = {};
  const cells = columns.map(([from, to]) => ({
    parts: [newPart(owner, ({ width }) => flow(blocks.slice(from, to), { ...ctx, width }))],
  }));
  const [write] = partWrites([kitTable([{ cells, keepTogether: true }], { widths }, ctx, owner)], owner);
  return write(blockScope(ctx));
}

/** The blocks, each group of columns as a table of one row kept on one page, a cell per column at its width. */
export function columnsXml(blocks: readonly EngineBlock[], ctx: DocxContext, flow: FlowXml): string {
  let xml = '';
  let at = 0;
  for (const group of columnGroups(blocks)) {
    xml += flow(blocks.slice(at, group.start), ctx) + groupXml(group, blocks, ctx, flow);
    at = group.end;
  }
  return xml + flow(blocks.slice(at), ctx);
}
