import { mergeLabels } from '../../i18n/merge-labels';

/** Every string the columns feature shows or speaks. */
export type ColumnsLabels = {
  twoColumns: string;
  twoColumnsDescription: string;
  threeColumns: string;
  threeColumnsDescription: string;
  /** The name of the handle in the gap between two columns that sets how wide they are. */
  columnWidth: string;
  moveToPreviousColumn: string;
  moveToNextColumn: string;
};

export const englishColumnsLabels: ColumnsLabels = {
  twoColumns: 'Two columns',
  twoColumnsDescription: 'Two blocks side by side',
  threeColumns: 'Three columns',
  threeColumnsDescription: 'Three blocks side by side',
  columnWidth: 'Column width',
  moveToPreviousColumn: 'Move to the previous column',
  moveToNextColumn: 'Move to the next column',
};

/** The English labels with the host's overrides on top. A key left out, or passed as undefined, stays English. */
export const resolveColumnsLabels = (overrides?: Partial<ColumnsLabels>): ColumnsLabels =>
  mergeLabels(englishColumnsLabels, overrides);
