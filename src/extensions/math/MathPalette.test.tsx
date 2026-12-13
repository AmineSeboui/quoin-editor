import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { paragraph } from '../../blocks/test-support/test-canvas';
import { fakeRenderMath, mathBlock, mountMath } from './math-test-canvas';

const palette = () => screen.getByRole('toolbar', { name: 'Math palette' });
const template = (name: string) => within(palette()).getByRole('button', { name });
const field = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'LaTeX' });
const caret = () => [field().selectionStart, field().selectionEnd];

async function editingBlock(options: Parameters<typeof mountMath>[1] = {}) {
  const user = userEvent.setup();
  const canvas = mountMath([paragraph('p', 'Above'), mathBlock(''), paragraph('q', 'Below')], options);
  await user.click(screen.getByRole('group', { name: 'Equation' }));
  return { ...canvas, user, latex: () => canvas.last()?.find((block) => block.id === 'm')?.data.latex };
}

describe('the math palette', () => {
  it('names every template, and is one tab stop over the field', async () => {
    await editingBlock();
    const buttons = within(palette()).getAllByRole('button');
    expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual([
      'Fraction',
      'Square root',
      'Nth root',
      'Power',
      'Subscript',
      'Limit',
      'Sum',
      'Integral',
      'Vector',
      'Open interval',
      'Absolute value',
      'Real numbers',
      'Infinity',
      'Less than or equal to',
      'Greater than or equal to',
      'Not equal to',
      'Element of',
      'Parallel to',
      'Angle',
      'Degree',
    ]);
    expect(buttons.filter((button) => button.tabIndex === 0)).toEqual([buttons[0]]);
    expect(buttons.every((button) => button.getAttribute('type') === 'button')).toBe(true);
    expect(palette().querySelectorAll('[aria-hidden="true"][dir="ltr"][data-glyph]')).toHaveLength(20);
    expect(await axe(palette())).toHaveNoViolations();
  });

  it('is walked with the arrows, Home and End', async () => {
    const { user } = await editingBlock();
    await user.tab({ shift: true });
    expect(template('Fraction')).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(template('Square root')).toHaveFocus();
    await user.keyboard('{End}');
    expect(template('Degree')).toHaveFocus();
    await user.keyboard('{Home}');
    expect(template('Fraction')).toHaveFocus();
  });

  it('writes a template at the caret, and Tab walks its placeholders, then its end, then on to Save', async () => {
    const { user } = await editingBlock();
    await user.keyboard('x=');
    await user.click(template('Fraction'));
    expect(field()).toHaveFocus();
    expect(field()).toHaveValue('x=\\frac{}{}');
    expect(caret()).toEqual([8, 8]);
    await user.keyboard('1{Tab}2');
    expect(field()).toHaveValue('x=\\frac{1}{2}');
    await user.tab();
    expect(caret()).toEqual([13, 13]);
    await user.tab({ shift: true });
    expect(caret()).toEqual([11, 12]);
    await user.tab();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();
  });

  it('is reached from the field with Alt+F10, which keeps the caret in its placeholder', async () => {
    const { user } = await editingBlock();
    await user.click(template('Fraction'));
    await user.keyboard('1{Tab}');
    expect(field()).toHaveAttribute('aria-keyshortcuts', 'Alt+F10');
    await user.keyboard('{Alt>}{F10}{/Alt}');
    expect(template('Fraction')).toHaveFocus();
    await user.keyboard('{ArrowRight}{Enter}');
    expect(field()).toHaveFocus();
    expect(field()).toHaveValue('\\frac{1}{\\sqrt{}}');
    expect(caret()).toEqual([15, 15]);
  });

  it('puts the selected LaTeX in the first placeholder', async () => {
    const { user } = await editingBlock();
    await user.keyboard('a+b');
    act(() => field().setSelectionRange(0, 3));
    await user.click(template('Square root'));
    expect(field()).toHaveValue('\\sqrt{a+b}');
    expect(caret()).toEqual([10, 10]);
  });

  it('writes a limit over a fraction from its buttons and the keyboard alone', async () => {
    const { user, mod, latex } = await editingBlock({ renderMath: fakeRenderMath });
    await user.click(template('Limit'));
    await user.keyboard('x{Tab}+');
    await user.click(template('Infinity'));
    await user.tab();
    await user.click(template('Fraction'));
    await user.keyboard('2x');
    await user.click(template('Power'));
    await user.keyboard('2{Tab}-1{Tab}x');
    await user.click(template('Power'));
    await user.keyboard('2{Tab}+3');
    const written = '\\lim_{x \\to +\\infty }\\frac{2x^{2}-1}{x^{2}+3}';
    expect(field()).toHaveValue(written);
    await user.keyboard(mod().metaKey ? '{Meta>}{Enter}{/Meta}' : '{Control>}{Enter}{/Control}');
    expect(latex()).toBe(written);
  });

  it('is left out when the host turns it off', async () => {
    await editingBlock({ palette: false });
    expect(screen.queryByRole('toolbar', { name: 'Math palette' })).toBeNull();
    expect(field()).toHaveFocus();
  });

  it('takes its names from the labels, English for a template they leave out', async () => {
    await editingBlock({ labels: { palette: 'Palette', paletteItems: { fraction: 'Bruch' } } });
    expect(screen.getByRole('toolbar', { name: 'Palette' })).toBeInTheDocument();
    expect(within(screen.getByRole('toolbar', { name: 'Palette' })).getByRole('button', { name: 'Bruch' })).toBeInTheDocument();
    expect(within(screen.getByRole('toolbar', { name: 'Palette' })).getByRole('button', { name: 'Sum' })).toBeInTheDocument();
  });
});
