import { alignOrUndefined } from '../engine/blocks/data-fields';
import { xmlElement } from './xml';

export type ParagraphProps = {
  readonly style?: string;
  readonly numId?: number;
  readonly level?: number;
  readonly border?: boolean;
  readonly shade?: string;
  readonly indent?: number;
  readonly hanging?: number;
  readonly align?: unknown;
  readonly direction?: 'ltr' | 'rtl';
  /** Whether a paragraph that states no direction runs right to left, as every one of a right to left document does. */
  readonly inheritsRtl?: boolean;
  readonly keepNext?: boolean;
  /** The space before and after the paragraph, in twips. */
  readonly before?: number;
  readonly after?: number;
};

export const INDENT_STEP = 720;

const JUSTIFY: Readonly<Record<string, string>> = { left: 'left', center: 'center', right: 'right', justify: 'both' };

// Word reads left and right as the start and end of a right to left paragraph, so a side of the page is mirrored there.
const MIRRORED: Readonly<Record<string, string>> = { left: 'right', center: 'center', right: 'left', justify: 'both' };
const SIDE: Readonly<Record<string, string>> = { start: 'left', end: 'right' };

function justification({ align, direction, inheritsRtl }: ParagraphProps): string | undefined {
  if (align === 'start' || align === 'end') return SIDE[align];
  const named = alignOrUndefined(align);
  const rtl = direction === undefined ? inheritsRtl : direction === 'rtl';
  return named === undefined ? undefined : (rtl ? MIRRORED : JUSTIFY)[named];
}

const BOTTOM_BORDER = xmlElement(
  'w:pBdr',
  {},
  xmlElement('w:bottom', { 'w:val': 'single', 'w:sz': 6, 'w:space': 1, 'w:color': 'auto' }),
);

function numberingXml({ numId, level }: ParagraphProps): string {
  if (numId === undefined) return '';
  return xmlElement('w:numPr', {}, xmlElement('w:ilvl', { 'w:val': level ?? 0 }) + xmlElement('w:numId', { 'w:val': numId }));
}

/** The paragraph properties as Word reads them, in the order its schema sets. */
function paragraphPropsXml(props: ParagraphProps): string {
  const align = justification(props);
  const indented = (props.indent ?? 0) > 0 || props.hanging !== undefined;
  const spaced = props.before !== undefined || props.after !== undefined;
  const inner = [
    props.style === undefined ? '' : xmlElement('w:pStyle', { 'w:val': props.style }),
    props.keepNext ? xmlElement('w:keepNext') : '',
    numberingXml(props),
    props.border ? BOTTOM_BORDER : '',
    props.shade === undefined ? '' : xmlElement('w:shd', { 'w:val': 'clear', 'w:color': 'auto', 'w:fill': props.shade }),
    props.direction === undefined ? '' : xmlElement('w:bidi', { 'w:val': props.direction === 'ltr' ? 0 : undefined }),
    spaced ? xmlElement('w:spacing', { 'w:before': props.before, 'w:after': props.after }) : '',
    indented ? xmlElement('w:ind', { 'w:left': props.indent ?? 0, 'w:hanging': props.hanging }) : '',
    align === undefined ? '' : xmlElement('w:jc', { 'w:val': align }),
  ].join('');
  return inner === '' ? '' : xmlElement('w:pPr', {}, inner);
}

/** A paragraph of runs already written. */
export const paragraphXml = (props: ParagraphProps, runs: string): string =>
  xmlElement('w:p', {}, paragraphPropsXml(props) + runs);

/** The left indent of a block nested `indent` deep. */
export const indentOf = (indent: number): number => indent * INDENT_STEP;
