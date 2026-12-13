'use client';

import type { useRovingFocus } from '../../toolbar/use-roving-focus';
import { IconButton } from '../../ui/icon-button';
import { englishMathLabels, paletteItemLabel, type MathLabels } from './math-labels';
import { MATH_TEMPLATES } from './math-templates';

type MathPaletteProps = {
  labels: MathLabels;
  roving: ReturnType<typeof useRovingFocus>;
  onInsert(template: string): void;
};

/** A row of templates for the LaTeX field: one tab stop, the arrows, Home and End moving along it. */
export function MathPalette({ labels, roving, onInsert }: MathPaletteProps) {
  return (
    <div
      ref={roving.ref}
      role="toolbar"
      aria-label={labels.palette ?? englishMathLabels.palette}
      className="quoin-math-palette"
      onFocus={roving.onFocus}
      onKeyDown={roving.onKeyDown}
    >
      {MATH_TEMPLATES.map(({ item, glyph, latex }) => (
        <IconButton
          key={item}
          type="button"
          size="sm"
          className="min-w-7 px-1.5"
          label={paletteItemLabel(labels, item)}
          onClick={() => onInsert(latex)}
        >
          <span aria-hidden="true" dir="ltr" className="quoin-math-glyph" data-glyph={glyph} />
        </IconButton>
      ))}
    </div>
  );
}
