import type { CSSProperties, ReactElement, ReactNode } from 'react';
import type { EngineBlock } from '../../engine';
import { columnGroups } from '../../engine/blocks/column-groups';

/**
 * The shells of the blocks, with those of each group of columns drawn inside a row of columns. A shell keeps its key, so
 * typing in a column redraws only its block, and a block moved into or out of a column is drawn again where it lands.
 */
export function columnLayout(blocks: readonly EngineBlock[], shells: readonly ReactElement[]): ReactNode[] {
  const groups = columnGroups(blocks);
  if (groups.length === 0) return shells as ReactElement[];
  const drawn: ReactNode[] = [];
  let at = 0;
  for (const { start, end, widths, columns } of groups) {
    drawn.push(...shells.slice(at, start));
    const { id, indent } = blocks[start];
    drawn.push(
      <div key={`${id}/columns`} data-quoin-columns={id} style={{ '--quoin-columns-indent': indent } as CSSProperties}>
        {columns.map(([from, to], index) => (
          <div
            key={index}
            data-quoin-column={index}
            data-quoin-column-empty={from === to ? '' : undefined}
            style={{ flexGrow: Number(widths[index].toFixed(4)) }}
          >
            {shells.slice(from, to)}
          </div>
        ))}
      </div>,
    );
    at = end;
  }
  drawn.push(...shells.slice(at));
  return drawn;
}
