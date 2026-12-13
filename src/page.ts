'use client';

// The whole main entry, for the reason src/table.ts gives.
import './index';

export { pageExtension, type PageOptions } from './extensions/page/page-extension';
export { englishPageLabels, type PageLabels } from './extensions/page/page-labels';
export type { PageMargin, PageSize } from './page/page-geometry';
export type { PageSlot } from './page/page-slot';
