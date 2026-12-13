import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { paragraph } from '../../blocks/test-support/test-canvas';
import type { MathInputProps } from './math-feature';
import { mathBlock, mountMath } from './math-test-canvas';

function VisualInput({ id, labelId, value, onChange, displayMode }: MathInputProps) {
  return (
    <input
      id={id}
      aria-labelledby={labelId}
      data-display={displayMode}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === 'Tab' && value.endsWith('{')) event.preventDefault();
      }}
    />
  );
}

const input = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'LaTeX' });

async function editingInline() {
  const user = userEvent.setup();
  const canvas = mountMath([paragraph('p', 'Area $x$ here'), mathBlock('a'), paragraph('q', 'Below')], {
    mathInput: VisualInput,
  });
  await user.click(canvas.host('p').querySelector('[data-quoin-atom="math"]')!);
  return { ...canvas, user, markdown: () => canvas.markdown('p') };
}

describe('a host math input', () => {
  it('takes the place of the field and the palette, named by the label and focused on opening', async () => {
    await editingInline();
    expect(input()).toHaveFocus();
    expect(input()).toHaveValue('x');
    expect(input()).toHaveAttribute('data-display', 'false');
    expect(screen.queryByRole('toolbar', { name: 'Math palette' })).toBeNull();
    expect(document.querySelector('textarea')).toBeNull();
  });

  it('stores what it reports on Enter, as the field would', async () => {
    const { user, markdown } = await editingInline();
    await user.keyboard('^2{Enter}');
    expect(markdown()).toBe('Area $x^2$ here');
  });

  it('moves on to Save with Tab, and stores on Shift+Tab out of the editor', async () => {
    const { user, markdown } = await editingInline();
    await user.keyboard('y');
    await user.tab();
    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();
    await user.tab({ shift: true });
    expect(input()).toHaveFocus();
    await user.tab({ shift: true });
    expect(markdown()).toBe('Area $xy$ here');
  });

  it('keeps a Tab it handles itself', async () => {
    const { user } = await editingInline();
    await user.keyboard('{{');
    fireEvent.keyDown(input(), { key: 'Tab' });
    expect(input()).toHaveFocus();
    expect(screen.getByRole('dialog', { name: 'Edit equation' })).toBeInTheDocument();
  });
});
