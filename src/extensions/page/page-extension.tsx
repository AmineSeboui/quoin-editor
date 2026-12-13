'use client';

import type { ReactNode } from 'react';
import { defineExtension, type Extension, type QuoinBlock } from '../../engine';
import { markerSpec } from '../../engine/blocks/marker-spec';
import { pageGeometry, type PageMargin, type PageSize } from '../../page/page-geometry';
import type { PageSlot } from '../../page/page-slot';
import type { BlockRenderProps, ViewController } from '../../view';
import type { ExtensionUI } from '../ui-types';
import { PAGE_BREAK } from './measured-blocks';
import { PageBreakBlock } from './PageBreakBlock';
import { resolvePageLabels, type PageLabels } from './page-labels';
import { pageDecorations, pagePlugin } from './page-plugin';
import type { PageSettings } from './page-settings';
import { pageBreakSlashItem } from './page-slash-item';
import { PageOverlay } from './PageOverlay';

export type PageOptions = {
  /** The paper, A4 by default, as `toPdf` and `QuoinPrint` take it. */
  pageSize?: PageSize;
  /** In points, an inch on every side by default, as `toPdf` and `QuoinPrint` take it. */
  margin?: PageMargin;
  /** Drawn in the top margin of every page, or of the first only. */
  header?: PageSlot;
  /** Drawn in the bottom margin of every page, or of the first only. */
  footer?: PageSlot;
  /**
   * The block types that may run on from the foot of one page to the next, and `COLUMNS` for a group of columns; every
   * other block, and every other group, moves to the next whole.
   */
  splitBlocks?: readonly string[];
  /** What to draw in the margin at the end of the lines, level with a block, such as a note; nothing for null. */
  blockAside?: (block: QuoinBlock) => ReactNode;
  /** Every string the feature shows or speaks, English by default. A key left out stays English. */
  labels?: PageLabels;
};

/**
 * The canvas laid out on sheets of paper: as wide as the page, its text inside the margins, a block that would cross the
 * foot of a page moved whole to the next, a header and footer on each page, and page breaks to insert. Printing the
 * page prints the same pages, when the canvas is the only thing on it.
 */
export function pageExtension(options: PageOptions = {}): Extension {
  const labels = resolvePageLabels(options.labels);
  const settings: PageSettings = {
    geometry: pageGeometry(options.pageSize, options.margin),
    header: options.header,
    footer: options.footer,
    splitBlocks: options.splitBlocks ?? [],
    blockAside: options.blockAside,
  };
  const PageBreakRenderer = (props: BlockRenderProps) => <PageBreakBlock {...props} label={labels.pageBreak} />;
  const Overlay = ({ controller }: { controller: ViewController }) => <PageOverlay controller={controller} settings={settings} />;
  const ui: ExtensionUI = {
    slashItems: [pageBreakSlashItem(labels)],
    renderers: { [PAGE_BREAK]: PageBreakRenderer },
    blockNames: { [PAGE_BREAK]: labels.pageBreak },
    overlays: [Overlay],
  };
  return defineExtension({
    name: 'page',
    blocks: [markerSpec(PAGE_BREAK)],
    plugins: [pagePlugin],
    decorations: pageDecorations,
    ui,
  });
}
