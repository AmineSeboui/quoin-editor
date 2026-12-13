import { editBetween, insertTemplate, mapStops, stopAfter, stopBefore } from './latex-stops';

describe('inserting a template', () => {
  it('writes it at the caret, the caret in its first placeholder, with a stop after it', () => {
    const inserted = insertTemplate('x+', { start: 2, end: 2 }, '\\frac{□}{□}');
    expect(inserted.value).toBe('x+\\frac{}{}');
    expect(inserted.selection).toEqual({ start: 8, end: 8 });
    expect(inserted.stops).toEqual([
      { start: 8, end: 8 },
      { start: 10, end: 10 },
      { start: 11, end: 11 },
    ]);
  });

  it('puts the selected text in its first placeholder and the caret in the next', () => {
    const inserted = insertTemplate('a+b', { start: 0, end: 3 }, '\\frac{□}{□}');
    expect(inserted.value).toBe('\\frac{a+b}{}');
    expect(inserted.stops[0]).toEqual({ start: 6, end: 9 });
    expect(inserted.selection).toEqual({ start: 11, end: 11 });
  });

  it('leaves the caret after a template with no placeholder, keeping no stops', () => {
    const inserted = insertTemplate('x', { start: 1, end: 1 }, '\\leq ');
    expect(inserted).toEqual({ value: 'x\\leq ', selection: { start: 6, end: 6 }, stops: [] });
  });

  it('nests in the placeholder it is written in, which gives way to its stops, keeping the stops around it', () => {
    const limit = insertTemplate('', { start: 0, end: 0 }, '\\lim_{□ \\to □}');
    expect(limit.stops).toEqual([
      { start: 6, end: 6 },
      { start: 11, end: 11 },
      { start: 12, end: 12 },
    ]);
    const infinity = insertTemplate(limit.value, { start: 11, end: 11 }, '\\infty ', limit.stops);
    expect(infinity.value).toBe('\\lim_{ \\to \\infty }');
    expect(infinity.stops).toEqual([
      { start: 6, end: 6 },
      { start: 19, end: 19 },
    ]);
    const fraction = insertTemplate(limit.value, { start: 11, end: 11 }, '\\frac{□}{□}', limit.stops);
    expect(fraction.stops).toEqual([
      { start: 6, end: 6 },
      { start: 17, end: 17 },
      { start: 19, end: 19 },
      { start: 20, end: 20 },
      { start: 21, end: 21 },
    ]);
  });

  it('forgets the stops of an earlier insert when written outside them', () => {
    const fraction = insertTemplate('', { start: 0, end: 0 }, '\\frac{□}{□}');
    expect(insertTemplate(`${fraction.value}+`, { start: 10, end: 10 }, '\\leq ', fraction.stops).stops).toEqual([]);
  });

  it('replaces the selection with a template that has no placeholder', () => {
    expect(insertTemplate('a<=b', { start: 1, end: 3 }, '\\leq ').value).toBe('a\\leq b');
  });
});

describe('the edit between two values', () => {
  it('reads typing at the caret, even beside a character it repeats', () => {
    expect(editBetween('\\sqrt{}', '\\sqrt{}}', 7)).toEqual({ from: 6, removed: 0, inserted: 1 });
    expect(editBetween('ab', 'axb', 2)).toEqual({ from: 1, removed: 0, inserted: 1 });
  });

  it('reads a deletion and a replacement', () => {
    expect(editBetween('abc', 'ac', 1)).toEqual({ from: 1, removed: 1, inserted: 0 });
    expect(editBetween('abcd', 'aXd', 2)).toEqual({ from: 1, removed: 2, inserted: 1 });
  });
});

describe('the stops after an edit', () => {
  const stops = [
    { start: 6, end: 6 },
    { start: 8, end: 8 },
    { start: 9, end: 9 },
  ];

  it('grow the placeholder typed in and move the ones after it', () => {
    expect(mapStops(stops, { from: 6, removed: 0, inserted: 3 })).toEqual([
      { start: 6, end: 9 },
      { start: 11, end: 11 },
      { start: 12, end: 12 },
    ]);
  });

  it('move all of them for typing before the insert and none for typing after it', () => {
    expect(mapStops(stops, { from: 0, removed: 0, inserted: 1 })[0]).toEqual({ start: 7, end: 7 });
    expect(mapStops(stops, { from: 12, removed: 0, inserted: 1 })).toEqual(stops);
  });

  it('drop a placeholder whose edge a deletion crosses', () => {
    expect(mapStops([{ start: 6, end: 9 }], { from: 5, removed: 2, inserted: 0 })).toEqual([]);
  });
});

describe('moving between stops', () => {
  const stops = [
    { start: 6, end: 9 },
    { start: 11, end: 11 },
    { start: 12, end: 12 },
  ];

  it('goes on from the placeholder holding the caret, and back', () => {
    expect(stopAfter(stops, { start: 7, end: 7 })).toEqual({ start: 11, end: 11 });
    expect(stopBefore(stops, { start: 11, end: 11 })).toEqual({ start: 6, end: 9 });
  });

  it('goes on to the first stop past a caret held by none', () => {
    expect(stopAfter(stops, { start: 10, end: 10 })).toEqual({ start: 11, end: 11 });
    expect(stopBefore(stops, { start: 10, end: 10 })).toEqual({ start: 6, end: 9 });
  });

  it('finds none past either end', () => {
    expect(stopAfter(stops, { start: 12, end: 12 })).toBeUndefined();
    expect(stopBefore(stops, { start: 6, end: 9 })).toBeUndefined();
    expect(stopAfter([], { start: 0, end: 0 })).toBeUndefined();
  });
});
