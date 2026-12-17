import { xmlElement } from '../xml';
import type { MathNode } from './read-mathml';

export type MathElement = Extract<MathNode, { readonly name: string }>;

/** Part of a row between two paired delimiters, split at its middle ones; an empty character is a missing delimiter. */
export type Fenced = {
  readonly open: string;
  readonly close: string;
  readonly separator: string;
  readonly parts: readonly (readonly Item[])[];
};

export type Item = MathNode | Fenced;

/** Writes a node, a row of nodes, or a row whose delimiters are paired; null for anything it cannot write. */
export type Write = {
  readonly node: (node: MathNode) => string | null;
  readonly row: (nodes: readonly MathNode[]) => string | null;
  readonly items: (items: readonly Item[]) => string | null;
};

export const isFenced = (item: Item): item is Fenced => 'parts' in item;

export const isElement = (item: Item): item is MathElement => 'name' in item;

export const isNamed = (item: Item, name: string): item is MathElement => isElement(item) && item.name === name;

const NEGATIVE_SPACE = /\s\u2063/gu;
const INVISIBLE = /[\u2061-\u2064]/gu;

/** A token's text without invisible operators or the negative spaces KaTeX writes; null when it holds an element. */
export function tokenText(token: MathElement): string | null {
  let text = '';
  for (const child of token.children) {
    if (!('text' in child)) return null;
    text += child.text;
  }
  return text.replace(NEGATIVE_SPACE, '').replace(INVISIBLE, '');
}

export const joined = (parts: readonly (string | null)[]): string | null =>
  parts.every((part): part is string => part !== null) ? parts.join('') : null;

/** An OMML element around its parts, or null when one of them is null. */
export function mathXml(name: string, ...parts: (string | null)[]): string | null {
  const inner = joined(parts);
  return inner === null ? null : xmlElement(`m:${name}`, {}, inner);
}

export const mathVal = (name: string, value: string): string => xmlElement(`m:${name}`, { 'm:val': value });
