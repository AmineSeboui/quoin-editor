import type { ComponentType } from 'react';
import type { HTMLOptions } from '../../engine';
import type { MathLabels } from './math-labels';

/** The atom types the feature draws, edits and selects whole. */
export const MATH_ATOMS: readonly string[] = ['math'];

/**
 * Turns LaTeX into HTML, as KaTeX's `renderToString` does, in display mode for a block and inline for a formula in a
 * line: the same function `toHTML` takes. Its HTML is trusted: the canvas inserts it as it is.
 */
export type RenderMath = NonNullable<HTMLOptions['renderMath']>;

/** What the math editor gives a host's own input, drawn in place of its LaTeX field and palette. */
export type MathInputProps = {
  /** Put on the element that takes focus: the editor focuses it when it opens, and its label is for it. */
  id: string;
  /** The id of the visible label, for an `aria-labelledby` where a label's `for` cannot reach the element. */
  labelId: string;
  /** The LaTeX being edited. */
  value: string;
  onChange(latex: string): void;
  /** True for a block's formula, drawn on a line of its own, and false for a formula in a line. */
  displayMode: boolean;
};

/** The options of one math extension, resolved once, shared by its blocks, its formulas and its editor. */
export type MathFeature = {
  readonly labels: MathLabels;
  readonly renderMath: RenderMath | undefined;
  readonly input: ComponentType<MathInputProps> | undefined;
  readonly palette: boolean;
};
