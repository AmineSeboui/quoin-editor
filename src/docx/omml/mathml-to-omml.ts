import { fenceItems, fencedXml, tableXml } from './omml-fences';
import { isElement, isFenced, joined, type Item, type Write } from './omml-parts';
import { spaceXml, tokenXml } from './omml-runs';
import { bodyLength, isNary, naryXml, scriptXml } from './omml-scripts';
import { readMathml, type MathNode } from './read-mathml';

const ROWS = new Set(['mrow', 'mstyle', 'mpadded', 'semantics', 'menclose']);
const TOKENS = new Set(['mi', 'mn', 'mo', 'mtext', 'ms']);
const MATH_END = '</math>';

function nodeXml(node: MathNode): string | null {
  if (!isElement(node)) return null;
  if (isNary(node)) return naryXml(node, [], write);
  if (ROWS.has(node.name)) return rowXml(node.children);
  if (TOKENS.has(node.name)) return tokenXml(node, write);
  if (node.name === 'mspace') return spaceXml(node);
  if (node.name === 'mphantom') return '';
  if (node.name === 'mtable') return tableXml(node, write);
  return scriptXml(node, write);
}

function itemsXml(items: readonly Item[]): string | null {
  const out: (string | null)[] = [];
  for (let at = 0; at < items.length; at++) {
    const item = items[at];
    if (isFenced(item)) out.push(fencedXml(item, write));
    else if (isElement(item) && isNary(item)) {
      const rest = items.slice(at + 1);
      const length = bodyLength(rest);
      out.push(naryXml(item, rest.slice(0, length), write));
      at += length;
    } else out.push(nodeXml(item));
  }
  return joined(out);
}

function rowXml(nodes: readonly MathNode[]): string | null {
  return itemsXml(fenceItems(nodes));
}

const write: Write = { node: nodeXml, row: rowXml, items: itemsXml };

/**
 * The OMML inside an `m:oMath` for the `math` element in `mathml`, such as KaTeX writes, or null when the MathML cannot
 * be read or holds an element this does not write.
 */
export function mathmlToOmml(mathml: string): string | null {
  const start = mathml.indexOf('<math');
  const end = mathml.lastIndexOf(MATH_END);
  if (start === -1 || end < start) return null;
  const root = readMathml(mathml.slice(start, end + MATH_END.length));
  return root && isElement(root) ? rowXml(root.children) : null;
}
