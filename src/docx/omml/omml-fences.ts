import {
  isElement,
  isNamed,
  mathVal,
  mathXml,
  tokenText,
  type Fenced,
  type Item,
  type MathElement,
  type Write,
} from './omml-parts';
import type { MathNode } from './read-mathml';

const OPENERS = new Set([...'([{⟨⌊⌈⟦⟮']);
const CLOSERS = new Set([...')]}⟩⌋⌉⟧⟯']);
const BRACES = new Set(['{', '}']);
const SHOWN: ReadonlyMap<string, string> = new Map([
  ['∣', '|'],
  ['∥', '‖'],
]);

type Middle = { readonly node: MathElement; readonly char: string };
type Frame = { readonly open: string; readonly parts: Item[][]; readonly middles: Middle[] };

function delimiterOf(node: MathNode): string | null {
  if (!isNamed(node, 'mo') || (node.attrs.fence !== 'true' && node.attrs.stretchy !== 'true')) return null;
  const char = tokenText(node);
  return char !== null && [...char].length <= 1 ? char : null;
}

function roleOf(node: MathElement, char: string, at: number, nodes: readonly MathNode[], top: Frame | undefined) {
  if (nodes.length > 1 && at === 0) return 'open';
  if (nodes.length > 1 && at === nodes.length - 1) return 'close';
  if (OPENERS.has(char)) return 'open';
  if (CLOSERS.has(char)) return top ? 'close' : 'plain';
  if (top && node.attrs.fence === 'true' && node.attrs.stretchy !== 'true') return 'middle';
  if (top?.open === char) return 'close';
  return nodes.slice(at + 1).some((next) => delimiterOf(next) === char) ? 'open' : 'plain';
}

function fenced(frame: Frame, close: string): Fenced {
  const { open, parts, middles } = frame;
  const separator = middles[0]?.char ?? '';
  if (middles.every((middle) => middle.char === separator)) return { open, close, separator, parts };
  const joinedParts = parts.flatMap((part, at) => (at === 0 ? part : [middles[at - 1].node, ...part]));
  return { open, close, separator: '', parts: [joinedParts] };
}

/** A row with its delimiters paired: those that open and close it, then by their characters inside it. */
export function fenceItems(nodes: readonly MathNode[]): Item[] {
  const row: Item[] = [];
  const frames: Frame[] = [];
  const add = (item: Item) => {
    const frame = frames[frames.length - 1];
    (frame ? frame.parts[frame.parts.length - 1] : row).push(item);
  };
  nodes.forEach((node, at) => {
    const char = delimiterOf(node);
    if (char === null || !isElement(node)) return add(node);
    const top = frames[frames.length - 1];
    const role = roleOf(node, char, at, nodes, top);
    if (role === 'open') frames.push({ open: char, parts: [[]], middles: [] });
    else if (role === 'middle' && top) {
      top.middles.push({ node, char });
      top.parts.push([]);
    } else if (role === 'close') add(fenced(frames.pop() ?? { open: '', parts: [row.splice(0)], middles: [] }, char));
    else add(node);
  });
  for (let frame = frames.pop(); frame; frame = frames.pop()) add(fenced(frame, ''));
  return row;
}

function systemTable({ open, close, parts }: Fenced): MathElement | null {
  const [table] = parts.length === 1 && parts[0].length === 1 ? parts[0] : [];
  const sides = [open, close];
  const loneBrace = sides.includes('') && sides.some((side) => BRACES.has(side));
  return table && isNamed(table, 'mtable') && loneBrace ? table : null;
}

const shown = (char: string) => SHOWN.get(char) ?? char;

/** A delimiter with its parts; a system of one column in a lone brace as an equation array. */
export function fencedXml(fenced: Fenced, write: Write): string | null {
  const { open, close, separator, parts } = fenced;
  const between = parts.length > 1 ? mathVal('sepChr', shown(separator)) : '';
  const props = mathVal('begChr', shown(open)) + between + mathVal('endChr', shown(close));
  const system = systemTable(fenced);
  const inner = system
    ? [mathXml('e', tableXml(system, write, true))]
    : parts.map((part) => mathXml('e', write.items(part)));
  return mathXml('d', mathXml('dPr', props), ...inner);
}

function rowsOf(table: MathElement): MathElement[][] | null {
  const rows: MathElement[][] = [];
  for (const row of table.children) {
    if (!isNamed(row, 'mtr')) return null;
    const cells = row.children.filter((cell): cell is MathElement => isNamed(cell, 'mtd'));
    if (cells.length !== row.children.length) return null;
    rows.push(cells);
  }
  return rows.length > 0 ? rows : null;
}

function alignsOf(table: MathElement, width: number): string[] {
  const given = (table.attrs.columnalign ?? '').split(/\s+/).filter(Boolean);
  return Array.from({ length: width }, (_, at) => {
    const align = given[Math.min(at, given.length - 1)];
    return align === 'left' || align === 'right' ? align : 'center';
  });
}

const columnXml = (align: string) => mathXml('mc', mathXml('mcPr', mathVal('count', '1') + mathVal('mcJc', align)));

/** A table as a matrix, its rows padded to the widest; as an equation array when `system` and one column wide. */
export function tableXml(table: MathElement, write: Write, system = false): string | null {
  const rows = rowsOf(table);
  if (!rows) return null;
  const width = Math.max(1, ...rows.map((row) => row.length));
  const cellXml = (cell: MathElement | undefined) => mathXml('e', cell ? write.row(cell.children) : '');
  if (system && width === 1) return mathXml('eqArr', ...rows.map((row) => cellXml(row[0])));
  const aligns = alignsOf(table, width);
  const columns = aligns.every((align) => align === 'center') ? [] : aligns.map(columnXml);
  const props = columns.length > 0 ? mathXml('mPr', mathXml('mcs', ...columns)) : '';
  const rowXml = (row: MathElement[]) => mathXml('mr', ...Array.from({ length: width }, (_, at) => cellXml(row[at])));
  return mathXml('m', props, ...rows.map(rowXml));
}
