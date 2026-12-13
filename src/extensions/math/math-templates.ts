import type { MathPaletteItem } from './math-labels';

/** A template of the palette: what its button shows, and the LaTeX it writes, a □ marking each placeholder. */
export type MathTemplate = { readonly item: MathPaletteItem; readonly glyph: string; readonly latex: string };

// A command written as a word ends with a space, so a letter typed straight after it cannot run into its name.
export const MATH_TEMPLATES: readonly MathTemplate[] = [
  { item: 'fraction', glyph: 'a⁄b', latex: '\\frac{□}{□}' },
  { item: 'squareRoot', glyph: '√x', latex: '\\sqrt{□}' },
  { item: 'nthRoot', glyph: 'ⁿ√x', latex: '\\sqrt[□]{□}' },
  { item: 'power', glyph: 'xⁿ', latex: '^{□}' },
  { item: 'subscript', glyph: 'xₙ', latex: '_{□}' },
  { item: 'limit', glyph: 'lim', latex: '\\lim_{□ \\to □}' },
  { item: 'sum', glyph: '∑', latex: '\\sum_{□}^{□}' },
  { item: 'integral', glyph: '∫', latex: '\\int_{□}^{□}' },
  { item: 'vector', glyph: 'u⃗', latex: '\\overrightarrow{□}' },
  { item: 'interval', glyph: ']a;b[', latex: ']□;□[' },
  { item: 'absoluteValue', glyph: '|x|', latex: '\\left|□\\right|' },
  { item: 'realNumbers', glyph: 'ℝ', latex: '\\mathbb{R}' },
  { item: 'infinity', glyph: '∞', latex: '\\infty ' },
  { item: 'lessOrEqual', glyph: '≤', latex: '\\leq ' },
  { item: 'greaterOrEqual', glyph: '≥', latex: '\\geq ' },
  { item: 'notEqual', glyph: '≠', latex: '\\neq ' },
  { item: 'elementOf', glyph: '∈', latex: '\\in ' },
  { item: 'parallel', glyph: '∥', latex: '\\parallel ' },
  { item: 'angle', glyph: 'Â', latex: '\\widehat{□}' },
  { item: 'degree', glyph: '°', latex: '^{\\circ}' },
];
