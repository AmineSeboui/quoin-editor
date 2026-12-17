import { mathmlToOmml } from './omml/mathml-to-omml';

export function equationOf(mathml: (latex: string, display: boolean) => string, latex: string, display: boolean): string | null {
  try {
    const omml = mathmlToOmml(mathml(latex, display));
    return omml ? `<m:oMath>${omml}</m:oMath>` : null;
  } catch {
    return null;
  }
}
