import { isNamed, mathVal, mathXml, tokenText, type Item, type MathElement, type Write } from './omml-parts';
import type { MathNode } from './read-mathml';

const NARY = new Set([...'∑∏∐∫∬∭⨌∮∯∰∱∲∳⋀⋁⋂⋃⨀⨁⨂⨄⨆']);
const RELATIONS = new Set([...'=≠<>≤≥⩽⩾≈≃≅≡∼∝≪≫→⟶⇒⟹⇔⟺↦']);
const LIMIT_NAMES = new Set('lim max min sup inf limsup liminf det gcd Pr argmax argmin'.split(' '));
const ARITY: ReadonlyMap<string, number> = new Map([
  ['mfrac', 2],
  ['mroot', 2],
  ['msub', 2],
  ['msup', 2],
  ['msubsup', 3],
  ['munder', 2],
  ['mover', 2],
  ['munderover', 3],
]);
const SCRIPTS = new Set(['msub', 'msup', 'msubsup', 'munder', 'mover', 'munderover']);
const BESIDE = new Set(['mo', 'msub', 'msup', 'msubsup']);
const UPPER_ONLY = new Set(['msup', 'mover']);

const ACCENT_MARKS: readonly (readonly string[])[] = [
  ['\u20D7', '→'],
  ['\u20D6', '←'],
  ['\u20E1', '↔'],
  ['\u0302', '^', 'ˆ'],
  ['\u0303', '~', '˜'],
  ['\u0304'],
  ['\u0305', 'ˉ', '¯'],
  ['\u0307', '˙'],
  ['\u0308', '¨'],
  ['\u030C', 'ˇ'],
  ['\u0306', '˘'],
  ['\u0301', 'ˊ', '´'],
  ['\u0300', 'ˋ', '`'],
  ['\u030A', '˚'],
];
const ACCENTS = new Map(ACCENT_MARKS.flatMap(([chr, ...marks]) => [chr, ...marks].map((mark) => [mark, chr] as const)));

const markOf = (item: Item | undefined): string | null => (item && isNamed(item, 'mo') ? tokenText(item) : null);

const hasArity = ({ name, children }: MathElement): boolean => (ARITY.get(name) ?? children.length) === children.length;

function naryChar(node: MathElement): string | null {
  const mark = markOf(SCRIPTS.has(node.name) ? node.children[0] : node);
  return mark !== null && NARY.has(mark) ? mark : null;
}

/** A sum, product, integral or other n-ary operator, bare or with its limits as scripts. */
export const isNary = (node: MathElement): boolean => naryChar(node) !== null;

/** How many of the items after an n-ary operator are its body: those up to the next relation. */
export function bodyLength(items: readonly Item[]): number {
  const end = items.findIndex((item) => RELATIONS.has(markOf(item) ?? ''));
  return end === -1 ? items.length : end;
}

export function naryXml(node: MathElement, body: readonly Item[], write: Write): string | null {
  const chr = naryChar(node);
  if (chr === null || !hasArity(node)) return null;
  const [, one, two] = node.name === 'mo' ? [] : node.children;
  const sub = UPPER_ONLY.has(node.name) ? undefined : one;
  const sup = UPPER_ONLY.has(node.name) ? one : two;
  const props =
    mathVal('chr', chr) +
    mathVal('limLoc', BESIDE.has(node.name) ? 'subSup' : 'undOvr') +
    (sub ? '' : mathVal('subHide', '1')) +
    (sup ? '' : mathVal('supHide', '1'));
  return mathXml(
    'nary',
    mathXml('naryPr', props),
    mathXml('sub', sub ? write.node(sub) : ''),
    mathXml('sup', sup ? write.node(sup) : ''),
    mathXml('e', write.items(body)),
  );
}

function limitName(base: MathNode): boolean {
  const [name, ...rest] = isNamed(base, 'mrow') ? base.children : [base];
  if (!name || !isNamed(name, 'mi') || !rest.every((node) => markOf(node) === '')) return false;
  return LIMIT_NAMES.has((tokenText(name) ?? '').replace(/\s/gu, ''));
}

const groupXml = (e: string | null, chr: string, pos: string, vertJc: string) =>
  mathXml('groupChr', mathXml('groupChrPr', mathVal('chr', chr) + mathVal('pos', pos) + mathVal('vertJc', vertJc)), e);

const barXml = (e: string | null, pos: string) => mathXml('bar', mathXml('barPr', mathVal('pos', pos)), e);

const fractionProps = (fraction: MathElement) =>
  Number.parseFloat(fraction.attrs.linethickness ?? '') === 0 ? mathXml('fPr', mathVal('type', 'noBar')) : '';

function overXml(base: MathNode, over: MathNode, write: Write): string | null {
  const mark = markOf(over) ?? '';
  const e = mathXml('e', write.node(base));
  const accent = ACCENTS.get(mark);
  if (mark === '⏞') return groupXml(e, mark, 'top', 'bot');
  if (mark === '‾') return barXml(e, 'top');
  if (accent) return mathXml('acc', mathXml('accPr', mathVal('chr', accent)), e);
  return mathXml('limUpp', e, mathXml('lim', write.node(over)));
}

function underXml(base: MathNode, under: MathNode, write: Write): string | null {
  const mark = markOf(under);
  const e = mathXml('e', write.node(base));
  if (mark === '⏟') return groupXml(e, mark, 'bot', 'top');
  if (mark === '‾') return barXml(e, 'bot');
  return mathXml('limLow', e, mathXml('lim', write.node(under)));
}

/** Fractions, roots, scripts and over and under scripts; null for any other element. */
export function scriptXml(node: MathElement, write: Write): string | null {
  if (node.name === 'msqrt') {
    const radicand = mathXml('e', write.row(node.children));
    return mathXml('rad', mathXml('radPr', mathVal('degHide', '1')), mathXml('deg'), radicand);
  }
  if (!ARITY.has(node.name) || !hasArity(node)) return null;
  const [base, one, two] = node.children;
  const arg = (name: string, child: MathNode) => mathXml(name, write.node(child));
  switch (node.name) {
    case 'mfrac':
      return mathXml('f', fractionProps(node), arg('num', base), arg('den', one));
    case 'mroot':
      return mathXml('rad', arg('deg', one), arg('e', base));
    case 'msub':
      if (limitName(base)) return mathXml('limLow', arg('e', base), arg('lim', one));
      return mathXml('sSub', arg('e', base), arg('sub', one));
    case 'msup':
      return mathXml('sSup', arg('e', base), arg('sup', one));
    case 'msubsup':
      return mathXml('sSubSup', arg('e', base), arg('sub', one), arg('sup', two));
    case 'mover':
      return overXml(base, one, write);
    case 'munder':
      return underXml(base, one, write);
    default:
      return mathXml('limUpp', mathXml('e', underXml(base, one, write)), arg('lim', two));
  }
}
