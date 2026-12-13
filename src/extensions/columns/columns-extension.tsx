'use client';

import { defineExtension, type Extension } from '../../engine';
import type { ViewController } from '../../view';
import type { ExtensionUI } from '../ui-types';
import { columnsMenuItems, columnsSlashItems } from './columns-menu-items';
import { resolveColumnsLabels, type ColumnsLabels } from './columns-labels';
import { ColumnsOverlay } from './ColumnsOverlay';
import { moveToColumn } from './move-to-column';

export type ColumnsOptions = {
  /**
   * The width of the row below which the columns of a group stack one under the other, as a CSS length: `30rem` by
   * default. It sets `--quoin-columns-stack` on the canvas, which a page can also set itself, as it can for `QuoinView`.
   */
  stackBelow?: string;
  /** Every string the feature shows or speaks, English by default. A key left out stays English. */
  labels?: Partial<ColumnsLabels>;
};

/**
 * Columns: slash commands that put two or three columns side by side, handles in the gaps that share out their width,
 * and moves of the selected blocks to the column before or after with Mod+Shift and the arrow that points there.
 */
export function columnsExtension(options: ColumnsOptions = {}): Extension {
  const labels = resolveColumnsLabels(options.labels);
  const Overlay = ({ controller }: { controller: ViewController }) => (
    <ColumnsOverlay controller={controller} labels={labels} stackBelow={options.stackBelow} />
  );
  const ui: ExtensionUI = {
    slashItems: columnsSlashItems(labels),
    blockMenuItems: columnsMenuItems(labels),
    overlays: [Overlay],
  };
  return defineExtension({
    name: 'columns',
    keymap: { 'Mod-Shift-ArrowLeft': moveToColumn(-1), 'Mod-Shift-ArrowRight': moveToColumn(1) },
    ui,
  });
}
