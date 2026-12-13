import type { ReactNode } from 'react';

/** What a page draws in its top or bottom margin. */
export type PageSlot = {
  readonly content: ReactNode;
  /** On every page, the default, or on the first page only. */
  readonly pages?: 'every' | 'first';
};
