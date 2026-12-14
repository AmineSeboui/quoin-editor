import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { inlineDirection } from '../../ui/direction';
import type { ViewController } from '../../view';
import type { ColumnGap } from './column-gaps';
import { resizedWidths, setColumnWidths } from './column-widths';

const KEY_STEP = 0.05;
const KEYS: Readonly<Record<string, number>> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 1, ArrowDown: -1 };

type Drag = { x: number; span: number; columns: HTMLElement[]; widths: number[] };

type ColumnGapHandleProps = { controller: ViewController; gap: ColumnGap; label: string };

const columnsOf = (controller: ViewController, group: string): HTMLElement[] => {
  const row = controller.root?.querySelector(`[data-quoin-columns="${CSS.escape(group)}"]`);
  return row ? Array.from(row.querySelectorAll<HTMLElement>(':scope > [data-quoin-column]')) : [];
};

// A move rightwards widens the column on the left, which on a right-to-left page is the one after the gap.
const sideways = (controller: ViewController, dx: number) =>
  controller.root !== null && inlineDirection(controller.root) === 'rtl' ? -dx : dx;

/** The handle in the gap after a column, which a drag or the arrow keys move to share the width of the two columns. */
export function ColumnGapHandle({ controller, gap, label }: ColumnGapHandleProps) {
  const drag = useRef<Drag | null>(null);
  const [dragging, setDragging] = useState(false);
  const { group, index, widths } = gap;
  const share = Math.round((widths[index] / (widths[index] + widths[index + 1])) * 100);
  const commit = (next: readonly number[]) => controller.run(setColumnWidths(group, next));

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const columns = columnsOf(controller, group);
    const span = columns.reduce((sum, column) => sum + column.getBoundingClientRect().width, 0);
    if (span === 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, span, columns, widths: [...widths] };
    setDragging(true);
  };

  const resized = (event: PointerEvent) => {
    const current = drag.current!;
    return resizedWidths(current.widths, index, sideways(controller, event.clientX - current.x) / current.span);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current === null) return;
    const next = resized(event);
    drag.current.columns.forEach((column, at) => (column.style.flexGrow = String(next[at])));
  };

  const end = (event: PointerEvent<HTMLDivElement>, keep: boolean) => {
    const current = drag.current;
    if (current === null) return;
    const next = resized(event);
    drag.current = null;
    setDragging(false);
    current.columns.forEach((column, at) => (column.style.flexGrow = String(current.widths[at])));
    if (keep && next.some((width, at) => width !== current.widths[at])) commit(next);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!Object.hasOwn(KEYS, event.key)) return;
    event.preventDefault();
    const visual = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
    const delta = KEYS[event.key] * KEY_STEP;
    commit(resizedWidths(widths, index, visual ? sideways(controller, delta) : delta));
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={share}
      tabIndex={0}
      className="quoin-column-gap"
      data-dragging={dragging ? '' : undefined}
      // physical: the gap's x is measured from the left of the columns' box on either kind of page.
      style={{ top: gap.top, height: gap.height, left: gap.x }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(event) => end(event, true)}
      onPointerCancel={(event) => end(event, false)}
      onKeyDown={onKeyDown}
    />
  );
}
