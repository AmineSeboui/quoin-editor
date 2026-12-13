/** A range of the LaTeX field, in UTF-16 offsets as a textarea counts them. */
export type FieldRange = { readonly start: number; readonly end: number };

/** The text an edit replaced: `removed` characters at `from` gave way to `inserted` new ones. */
export type FieldEdit = { readonly from: number; readonly removed: number; readonly inserted: number };

/** Marks a placeholder in a template; it is never written into the LaTeX. */
export const PLACEHOLDER = '□';

export type InsertedTemplate = { value: string; selection: FieldRange; stops: FieldRange[] };

/**
 * Writes a template over the selection. The selected text fills its first placeholder. Its stops are its placeholders
 * and the end of the insert, and the caret goes to the first placeholder still empty, or after a template with none.
 * Written in a stop of an earlier insert, it takes that stop's place among the others; written elsewhere, it ends them.
 */
export function insertTemplate(
  value: string,
  selection: FieldRange,
  template: string,
  stops: readonly FieldRange[] = [],
): InsertedTemplate {
  const selected = value.slice(selection.start, selection.end);
  const parts = template.split(PLACEHOLDER);
  const slots: FieldRange[] = [];
  let text = parts[0];
  parts.slice(1).forEach((part, at) => {
    const fill = at === 0 ? selected : '';
    const start = selection.start + text.length;
    slots.push({ start, end: start + fill.length });
    text += fill + part;
  });
  const end = selection.start + text.length;
  const written = value.slice(0, selection.start) + text + value.slice(selection.end);
  const own = slots.length === 0 ? [] : [...slots, { start: end, end }];
  const container = holding(stops, selection);
  const edit = { from: selection.start, removed: selection.end - selection.start, inserted: text.length };
  const outer = container === -1 ? [] : mapStops(stops.filter((_, at) => at !== container), edit);
  const all = [...outer, ...own].sort((a, b) => a.start - b.start || a.end - b.end);
  const caret = slots.length === 0 ? { start: end, end } : own[selected === '' ? 0 : 1];
  return { value: written, selection: caret, stops: all };
}

const sharedStart = (a: string, b: string) => {
  let at = 0;
  while (at < a.length && at < b.length && a[at] === b[at]) at++;
  return at;
};

const sharedEnd = (a: string, b: string) => {
  let at = 0;
  while (at < a.length && at < b.length && a[a.length - 1 - at] === b[b.length - 1 - at]) at++;
  return at;
};

/** The edit that turned `before` into `after`, read with the caret `after` left, which ends what was typed. */
export function editBetween(before: string, after: string, caret: number): FieldEdit {
  const tail = Math.min(after.length - caret, sharedEnd(before, after));
  const from = Math.min(sharedStart(before, after), Math.min(before.length, after.length) - tail);
  return { from, removed: before.length - tail - from, inserted: after.length - tail - from };
}

/** The stops after an edit: the one it fell in grows or shrinks, later ones move, and one whose edge it crossed goes. */
export function mapStops(stops: readonly FieldRange[], edit: FieldEdit): FieldRange[] {
  const editEnd = edit.from + edit.removed;
  const delta = edit.inserted - edit.removed;
  return stops.flatMap((stop) => {
    if (edit.from >= stop.start && editEnd <= stop.end) return [{ start: stop.start, end: stop.end + delta }];
    if (editEnd <= stop.start) return [{ start: stop.start + delta, end: stop.end + delta }];
    return edit.from >= stop.end ? [stop] : [];
  });
}

/** The smallest stop the selection lies in, or -1. */
function holding(stops: readonly FieldRange[], selection: FieldRange): number {
  let found = -1;
  stops.forEach((stop, at) => {
    const within = selection.start >= stop.start && selection.end <= stop.end;
    if (within && (found === -1 || stop.end - stop.start <= stops[found].end - stops[found].start)) found = at;
  });
  return found;
}

export function stopAfter(stops: readonly FieldRange[], selection: FieldRange): FieldRange | undefined {
  const at = holding(stops, selection);
  return at === -1 ? stops.find((stop) => stop.start >= selection.end) : stops[at + 1];
}

export function stopBefore(stops: readonly FieldRange[], selection: FieldRange): FieldRange | undefined {
  const at = holding(stops, selection);
  return at === -1 ? [...stops].reverse().find((stop) => stop.end <= selection.start) : stops[at - 1];
}
