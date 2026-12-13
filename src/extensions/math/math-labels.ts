import { mergeLabels } from '../../i18n/merge-labels';

/** A template the palette over the LaTeX field inserts. */
export type MathPaletteItem =
  | 'fraction'
  | 'squareRoot'
  | 'nthRoot'
  | 'power'
  | 'subscript'
  | 'limit'
  | 'sum'
  | 'integral'
  | 'vector'
  | 'interval'
  | 'absoluteValue'
  | 'realNumbers'
  | 'infinity'
  | 'lessOrEqual'
  | 'greaterOrEqual'
  | 'notEqual'
  | 'elementOf'
  | 'parallel'
  | 'angle'
  | 'degree';

/** Every string the math feature shows or speaks. */
export type MathLabels = {
  /** The name of a math block. */
  equation: string;
  /** What a block or an inline formula with no LaTeX shows. */
  emptyEquation: string;
  /** The popover that edits a formula. */
  editEquation: string;
  /** The field that holds a formula's LaTeX. */
  latex: string;
  /** The live preview of the formula being edited. */
  preview: string;
  save: string;
  /** The slash command that inserts a math block. */
  blockEquation: string;
  blockEquationDescription: string;
  /** The slash command that writes a formula at the caret. */
  inlineEquation: string;
  inlineEquationDescription: string;
  /** The toolbar of templates over the LaTeX field. English where missing. */
  palette?: string;
  /** The name of each template in that toolbar. English for any missing. */
  paletteItems?: Partial<Record<MathPaletteItem, string>>;
};

const englishPaletteItems: Record<MathPaletteItem, string> = {
  fraction: 'Fraction',
  squareRoot: 'Square root',
  nthRoot: 'Nth root',
  power: 'Power',
  subscript: 'Subscript',
  limit: 'Limit',
  sum: 'Sum',
  integral: 'Integral',
  vector: 'Vector',
  interval: 'Open interval',
  absoluteValue: 'Absolute value',
  realNumbers: 'Real numbers',
  infinity: 'Infinity',
  lessOrEqual: 'Less than or equal to',
  greaterOrEqual: 'Greater than or equal to',
  notEqual: 'Not equal to',
  elementOf: 'Element of',
  parallel: 'Parallel to',
  angle: 'Angle',
  degree: 'Degree',
};

export const englishMathLabels: Required<MathLabels> = {
  equation: 'Equation',
  emptyEquation: 'Empty equation',
  editEquation: 'Edit equation',
  latex: 'LaTeX',
  preview: 'Preview',
  save: 'Save',
  blockEquation: 'Block equation',
  blockEquationDescription: 'A formula on a line of its own',
  inlineEquation: 'Inline equation',
  inlineEquationDescription: 'A formula in the line of text',
  palette: 'Math palette',
  paletteItems: englishPaletteItems,
};

/** The name of a palette template, in English where the labels leave it out. */
export const paletteItemLabel = (labels: MathLabels, item: MathPaletteItem): string =>
  labels.paletteItems?.[item] ?? englishPaletteItems[item];

/** The English labels with the host's overrides on top. A key left out, or passed as undefined, stays English. */
export const resolveMathLabels = (overrides?: Partial<MathLabels>): MathLabels => mergeLabels<MathLabels>(englishMathLabels, overrides);
