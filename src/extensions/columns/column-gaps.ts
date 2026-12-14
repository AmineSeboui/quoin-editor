import { columnWidths } from '../../engine/blocks/column-groups';
import type { ViewController } from '../../view';
import { rootOrigin } from '../../drag/drag-layout';

/** The gap after the column at `index` of a group, in coordinates relative to the editor root's padding box. */
export type ColumnGap = {
  readonly group: string;
  readonly index: number;
  readonly top: number;
  readonly height: number;
  readonly x: number;
  readonly widths: readonly number[];
};

const columnsOf = (row: Element) => Array.from(row.children).filter((child) => child.hasAttribute('data-quoin-column'));

// A row whose columns wrapped one under the other has no gap to drag.
const stacked = (boxes: readonly DOMRect[]) => boxes.some((box) => box.top > boxes[0].top + 0.5);

/** The gaps between the columns drawn side by side in the root's own groups of columns. */
export function measureGaps(controller: ViewController, root: HTMLElement): ColumnGap[] {
  const { doc } = controller.editor.state;
  const origin = rootOrigin(root);
  return Array.from(root.querySelectorAll<HTMLElement>('[data-quoin-columns]')).flatMap((row) => {
    const group = row.dataset.quoinColumns ?? '';
    const index = doc.index.get(group);
    const boxes = columnsOf(row).map((column) => column.getBoundingClientRect());
    if (index === undefined || boxes.length < 2 || stacked(boxes) || row.closest('.quoin') !== root) return [];
    const widths = columnWidths(doc.blocks[index].attrs.widths, boxes.length);
    const box = row.getBoundingClientRect();
    return boxes.slice(1).map((after, at) => {
      const before = boxes[at];
      const x = (Math.min(before.right, after.right) + Math.max(before.left, after.left)) / 2;
      return { group, index: at, top: box.top - origin.y, height: box.height, x: x - origin.x, widths };
    });
  });
}
