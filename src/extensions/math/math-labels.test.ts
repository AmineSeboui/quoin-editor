import { englishMathLabels, paletteItemLabel, resolveMathLabels, type MathLabels } from './math-labels';

describe('the math labels', () => {
  it('are English by default', () => {
    const labels = resolveMathLabels();
    expect(labels).toBe(englishMathLabels);
    expect(labels).toMatchObject({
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
    });
    expect(paletteItemLabel(labels, 'fraction')).toBe('Fraction');
    expect(paletteItemLabel(labels, 'lessOrEqual')).toBe('Less than or equal to');
  });

  it('take the host overrides, and keep English for a key left out or undefined', () => {
    const labels = resolveMathLabels({ equation: 'Équation', save: undefined });
    expect(labels.equation).toBe('Équation');
    expect(labels.save).toBe('Save');
    expect(resolveMathLabels({ latex: undefined })).toBe(englishMathLabels);
  });

  it('still take a complete translation written before the palette, and name its templates in English', () => {
    const { palette, paletteItems, ...older } = englishMathLabels;
    const translation: MathLabels = { ...older, save: 'Enregistrer' };
    const labels = resolveMathLabels(translation);
    expect([palette, labels.palette]).toEqual(['Math palette', 'Math palette']);
    expect(paletteItems.sum).toBe('Sum');
    expect(paletteItemLabel(labels, 'sum')).toBe('Sum');
  });

  it('name a template in English when the host names only some', () => {
    const labels = resolveMathLabels({ paletteItems: { fraction: 'Bruch' } });
    expect(paletteItemLabel(labels, 'fraction')).toBe('Bruch');
    expect(paletteItemLabel(labels, 'integral')).toBe('Integral');
  });

  it('name every control with a non-empty string', () => {
    const { paletteItems, ...rest } = englishMathLabels;
    const names = [...Object.values(rest), ...Object.values(paletteItems)];
    expect(names).toHaveLength(31);
    expect(names.every((value) => value.trim() !== '')).toBe(true);
  });
});
