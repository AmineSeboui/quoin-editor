import { screen } from '@testing-library/react';
import { paragraph } from '../../blocks/test-support/test-canvas';
import { fakeRenderMath, mathBlock, mountMath } from './math-test-canvas';

const around = (latex: string) => [paragraph('p', 'فوق'), mathBlock(latex), paragraph('q', 'تحت')];
const equation = () => screen.getByRole('group', { name: 'Equation' });

beforeEach(() => document.documentElement.setAttribute('dir', 'rtl'));
afterEach(() => document.documentElement.removeAttribute('dir'));

describe('a math block on a right to left page', () => {
  it('draws the formula left to right', () => {
    mountMath(around('\\lim_{x\\to+\\infty}\\frac{2x^2-1}{x^2+3}'), { renderMath: fakeRenderMath });
    expect(equation().querySelector('.quoin-math-rendered')).toHaveAttribute('dir', 'ltr');
  });

  it('shows its LaTeX source left to right when there is no renderer', () => {
    mountMath(around('(MN) /\\!/ (BC)'));
    expect(equation().querySelector('pre.quoin-math-source')).toHaveAttribute('dir', 'ltr');
  });

  it('says it is empty in the direction of the page', () => {
    mountMath(around(''), { renderMath: fakeRenderMath });
    expect(equation().querySelector('.quoin-math-empty')).not.toHaveAttribute('dir');
  });
});
