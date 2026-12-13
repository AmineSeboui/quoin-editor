import { paragraph } from '../../blocks/test-support/test-canvas';
import { fakeRenderMath, mountMath } from './math-test-canvas';

const formulaIn = (host: HTMLElement) => host.querySelector<HTMLElement>('[data-quoin-atom="math"]')!;
const arabicLine = () => [paragraph('p', 'نعتبر الدالة $f(x)=2x-1$ هنا')];

beforeEach(() => document.documentElement.setAttribute('dir', 'rtl'));
afterEach(() => document.documentElement.removeAttribute('dir'));

describe('an inline math formula on a right to left page', () => {
  it('runs left to right, isolated from the words around it', () => {
    const { host } = mountMath(arabicLine(), { renderMath: fakeRenderMath });
    expect(formulaIn(host('p'))).toHaveAttribute('dir', 'ltr');
    expect(formulaIn(host('p')).querySelector('.fake-math')).toHaveTextContent('f(x)=2x-1');
  });

  it('shows its LaTeX source left to right when there is no renderer', () => {
    const { host } = mountMath(arabicLine());
    expect(formulaIn(host('p'))).toHaveClass('quoin-math-source');
    expect(formulaIn(host('p'))).toHaveAttribute('dir', 'ltr');
  });

  it('leaves the words around it to the direction of the page', () => {
    const { host } = mountMath(arabicLine(), { renderMath: fakeRenderMath });
    expect(host('p')).not.toHaveAttribute('dir', 'ltr');
  });
});
