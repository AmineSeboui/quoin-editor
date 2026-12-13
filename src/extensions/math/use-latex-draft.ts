import { useRef, useState, type RefObject } from 'react';
import { useIsomorphicLayoutEffect } from '../../view/react/use-isomorphic-layout-effect';
import { editBetween, insertTemplate, mapStops, stopAfter, stopBefore, type FieldRange } from './latex-stops';

type LatexDraft = {
  draft: string;
  /** Takes a value the field was edited to, keeping the stops of the last insert where the edit left them. */
  change(value: string): void;
  /** Takes a value from elsewhere than the field, such as a host's own input, which has no stops. */
  replace(value: string): void;
  /** Writes a palette template over the field's selection and focuses the field at its first placeholder. */
  insert(template: string): void;
  /** Selects the next or previous stop of the last insert, or says there is none. */
  moveToStop(forward: boolean): boolean;
};

const selectionOf = (field: HTMLTextAreaElement): FieldRange => ({ start: field.selectionStart, end: field.selectionEnd });

function select(field: HTMLTextAreaElement, range: FieldRange) {
  field.focus();
  field.setSelectionRange(range.start, range.end);
}

/** The LaTeX being edited, and the placeholders of the last template the palette inserted into the field. */
export function useLatexDraft(latex: string, field: RefObject<HTMLTextAreaElement | null>): LatexDraft {
  const [draft, setDraft] = useState(latex);
  const stops = useRef<FieldRange[]>([]);
  const pending = useRef<FieldRange | null>(null);

  useIsomorphicLayoutEffect(() => {
    const range = pending.current;
    pending.current = null;
    if (range !== null && field.current !== null) select(field.current, range);
  });

  const change = (value: string) => {
    const caret = field.current?.selectionEnd ?? value.length;
    stops.current = mapStops(stops.current, editBetween(draft, value, caret));
    setDraft(value);
  };
  const replace = (value: string) => {
    stops.current = [];
    setDraft(value);
  };
  const insert = (template: string) => {
    const element = field.current;
    if (element === null) return;
    const inserted = insertTemplate(draft, selectionOf(element), template, stops.current);
    stops.current = inserted.stops;
    if (inserted.value === draft) select(element, inserted.selection);
    else pending.current = inserted.selection;
    setDraft(inserted.value);
  };
  const moveToStop = (forward: boolean) => {
    const element = field.current;
    const stop = element && (forward ? stopAfter : stopBefore)(stops.current, selectionOf(element));
    if (!element || !stop) return false;
    element.setSelectionRange(stop.start, stop.end);
    return true;
  };

  return { draft, change, replace, insert, moveToStop };
}
