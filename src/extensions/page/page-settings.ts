import type { ReactNode } from 'react';
import type { QuoinBlock } from '../../engine';
import type { PageGeometry } from '../../page/page-geometry';
import type { PageSlot } from '../../page/page-slot';

/** What the canvas is laid out with, read once from the options of the feature. */
export type PageSettings = {
  readonly geometry: PageGeometry;
  readonly header?: PageSlot;
  readonly footer?: PageSlot;
  readonly splitBlocks: readonly string[];
  readonly blockAside?: (block: QuoinBlock) => ReactNode;
};
