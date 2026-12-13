import { columnGroups, type ColumnGroup } from '../blocks/column-groups';
import type { EngineBlock } from '../model/types';
import { groupBlocks } from './block-groups';
import { groupNodes } from './group-nodes';
import type { BlockRenderer, HtmlEnv } from './html-env';
import { element, type HtmlNode } from './html-node';

type Run = (from: number, to: number) => HtmlNode[];

const ROW = 'display:flex;flex-wrap:wrap;column-gap:2rem;row-gap:1rem';

// Each column grows by its share of the row, from a basis that is negative while the row is wider than the stacking
// width and huge below it, so the columns wrap one under the other without a media query.
const columnStyle = (width: number) =>
  `flex:${Number(width.toFixed(4))} 1 calc((var(--quoin-columns-stack, 30rem) - 100%) * 999);min-width:0`;

function columnsNode({ columns, widths }: ColumnGroup, run: Run): HtmlNode {
  const drawn = columns.map(([from, to], at) => element('div', [['data-column', ''], ['style', columnStyle(widths[at])]], run(from, to)));
  return element('div', [['data-columns', String(columns.length)], ['style', ROW]], drawn);
}

/** The nodes of a document's blocks, each group of columns drawn as a row around its columns. */
export function flowNodes(blocks: readonly EngineBlock[], env: HtmlEnv, render: BlockRenderer): HtmlNode[] {
  const run: Run = (from, to) => groupNodes(groupBlocks(blocks.slice(from, to)), env, render);
  const nodes: HtmlNode[] = [];
  let at = 0;
  for (const group of columnGroups(blocks)) {
    nodes.push(...run(at, group.start), columnsNode(group, run));
    at = group.end;
  }
  return [...nodes, ...run(at, blocks.length)];
}
