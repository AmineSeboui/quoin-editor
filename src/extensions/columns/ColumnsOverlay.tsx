import { useEffect, useState } from 'react';
import type { ViewController } from '../../view';
import { listen } from '../../view/dom/listen';
import { useReadOnly } from '../../view/react/use-read-only';
import { followLayout } from '../presence/follow-layout';
import { measureGaps, type ColumnGap } from './column-gaps';
import { fillEmptyColumn } from './column-widths';
import { ColumnGapHandle } from './ColumnGapHandle';
import type { ColumnsLabels } from './columns-labels';

type ColumnsOverlayProps = { controller: ViewController; labels: ColumnsLabels; stackBelow?: string };

const sameGaps = (a: readonly ColumnGap[], b: readonly ColumnGap[]) =>
  a.length === b.length && a.every((gap, at) => JSON.stringify(gap) === JSON.stringify(b[at]));

// A click in a column with no blocks gives it a paragraph to write in.
function fillOnClick(controller: ViewController, root: HTMLElement): () => void {
  return listen(root, {
    click: (event: MouseEvent) => {
      const column = (event.target as Element).closest?.<HTMLElement>('[data-quoin-column-empty]');
      const group = column?.parentElement?.dataset.quoinColumns;
      if (!column || group === undefined || controller.readOnly) return;
      if (controller.run(fillEmptyColumn(group, Number(column.dataset.quoinColumn)))) controller.focus();
    },
  });
}

/** The handles in the gaps between columns, the paragraph a click puts in an empty column, and the stacking width. */
export function ColumnsOverlay({ controller, labels, stackBelow }: ColumnsOverlayProps) {
  const readOnly = useReadOnly(controller);
  const [gaps, setGaps] = useState<readonly ColumnGap[]>([]);

  // After the effects that attach the root, which runs after those of the overlays drawn inside it.
  useEffect(() => {
    const root = controller.root;
    if (root === null || stackBelow === undefined) return undefined;
    root.style.setProperty('--quoin-columns-stack', stackBelow);
    return () => void root.style.removeProperty('--quoin-columns-stack');
  }, [controller, stackBelow]);

  useEffect(() => {
    const root = controller.root;
    if (root === null || readOnly) return undefined;
    const unfill = fillOnClick(controller, root);
    const unfollow = followLayout(controller, root, () => {
      const next = measureGaps(controller, root);
      setGaps((current) => (sameGaps(current, next) ? current : next));
    });
    return () => {
      unfill();
      unfollow();
    };
  }, [controller, readOnly]);

  if (readOnly) return null;
  return gaps.map((gap) => (
    <ColumnGapHandle key={`${gap.group}/${gap.index}`} controller={controller} gap={gap} label={labels.columnWidth} />
  ));
}
