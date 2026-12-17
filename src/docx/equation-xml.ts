import { mathmlToOmml } from './omml/mathml-to-omml';

export function equationOf(mathml: (latex: string, display: boolean) => string, latex: string, display: boolean): string | null {
  try {
    const omml = mathmlToOmml(mathml(latex, display));
    return omml ? `<m:oMath>${omml}</m:oMath>` : null;
  } catch {
    return null;
  }
}

const MATH_RUN = /<m:r>((?:<m:rPr>.*?<\/m:rPr>)?)(?:<w:rPr>(.*?)<\/w:rPr>)?<m:t/g;

/** The equation with every run of it in `color`, six hex digits, after the run's math properties as the schema orders them. */
export const colorEquation = (omml: string, color: string): string =>
  omml.replace(MATH_RUN, (_, math: string, word = '') => `<m:r>${math}<w:rPr>${word}<w:color w:val="${color}"/></w:rPr><m:t`);
