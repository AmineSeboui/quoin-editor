import { mergeLabels } from '../../i18n/merge-labels';

/** Every string the page feature shows or speaks. A key left out stays English. */
export type PageLabels = {
  /** The slash command, the name of a page break block and what it shows. */
  pageBreak?: string;
  /** What the slash command for a page break does. */
  pageBreakDescription?: string;
};

export const englishPageLabels: Required<PageLabels> = {
  pageBreak: 'Page break',
  pageBreakDescription: 'Start a new page',
};

/** The English labels with the host's overrides on top. A key left out, or passed as undefined, stays English. */
export const resolvePageLabels = (overrides?: PageLabels): Required<PageLabels> => mergeLabels(englishPageLabels, overrides);
