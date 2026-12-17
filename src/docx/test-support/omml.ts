import { JSDOM } from 'jsdom';
import { xmlError } from './word-document';

const { DOMParser } = new JSDOM().window;

const MATH_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/math';
const WORD_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

/** OMML written as the inside of an `m:oMath`, wrapped in one that declares the math and Word namespaces. */
export const wrapOmml = (inner: string): string =>
  `<m:oMath xmlns:m="${MATH_NS}" xmlns:w="${WORD_NS}">${inner}</m:oMath>`;

/** The `m:oMath` around `inner`, parsed; throws when it is not well-formed. */
export function parseOmml(inner: string): Element {
  const xml = wrapOmml(inner);
  const error = xmlError(xml);
  if (error !== null) throw new Error(`${error} in ${xml}`);
  return new DOMParser().parseFromString(xml, 'application/xml').documentElement;
}

export const all = (scope: Element, name: string): Element[] => [...scope.getElementsByTagName(name)];

export function first(scope: Element, name: string): Element {
  const found = scope.getElementsByTagName(name)[0];
  if (!found) throw new Error(`no ${name} in ${scope.outerHTML}`);
  return found;
}

export const kids = (element: Element): string[] => [...element.children].map((child) => child.tagName);

export function childOf(element: Element, name: string): Element {
  const found = [...element.children].find((child) => child.tagName === name);
  if (!found) throw new Error(`no ${name} directly in ${element.outerHTML}`);
  return found;
}

/** The text of every `m:t` under `element`, in order. */
export const mathText = (element: Element): string => all(element, 'm:t').map((text) => text.textContent).join('');

export const runTexts = (element: Element): string[] => all(element, 'm:r').map(mathText);

export const valOf = (scope: Element, name: string): string | null => first(scope, name).getAttribute('m:val');
