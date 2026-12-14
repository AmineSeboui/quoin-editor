// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { physicalClasses, physicalCss, unexcused } from './physical-inline.mjs';

describe('physicalClasses', () => {
  it.each([
    ['absolute right-0 top-0', ['right-0']],
    ['-ml-2 pl-[3px] mr-(--gap)', ['-ml-2', 'pl-[3px]', 'mr-(--gap)']],
    ['md:pr-4 hover:left-0 group-hover/void:right-px left-0!', ['md:pr-4', 'hover:left-0', 'group-hover/void:right-px', 'left-0!']],
    ['top-1/2 left-1/2 -translate-x-1/2', ['left-1/2']],
    ['border-l-4 border-r border-l-info', ['border-l-4', 'border-r', 'border-l-info']],
    ['rounded-l-md rounded-tr rounded-bl-lg', ['rounded-l-md', 'rounded-tr', 'rounded-bl-lg']],
    ['text-left float-right clear-left scroll-ml-4 scroll-pr-2', ['text-left', 'float-right', 'clear-left', 'scroll-ml-4', 'scroll-pr-2']],
    ['pointer-coarse:before:left-1/2', ['pointer-coarse:before:left-1/2']],
    ['in-data-[selected=true]:ml-1', ['in-data-[selected=true]:ml-1']],
  ])('finds the physical classes in %s', (line, found) => {
    expect(physicalClasses(line)).toEqual(found);
  });

  it.each([
    'ms-2 pe-4 start-0 end-0 -start-1 inset-x-0 px-2 mx-auto',
    'border-s-4 border-e rounded-s-md rounded-ee text-start text-end float-start',
    'rtl:left-auto ltr:ml-2 rtl:hover:pr-4',
    "xmlElement('w:ind', { 'w:left': INDENT })",
    "const side = rtl ? 'left' : 'right';",
    "key === 'ArrowLeft' || key === 'ArrowRight'",
    "previousMatch: 'Résultat précédent', next: 'próximo bloco'",
    'A right-click on the handle, on a right-to-left page',
    "const SCALED = /^(p|px|ps|pl|pr)-/; const sides = ['pr', 'pl'];",
    'see https://tailwindcss.com/docs/left-0',
    '// absolute right-0 used to cover the start',
    ' * as left-0 did',
    '{/* the old ml-2 */}',
  ])('finds nothing physical in %s', (line) => {
    expect(physicalClasses(line)).toEqual([]);
  });
});

describe('physicalCss', () => {
  it.each(['  margin-left: 0;', '  padding-right: 1rem;', '  left: 0;', '  text-align: right;', '  border-top-left-radius: 2px;', '  @apply ml-2;'])(
    'calls %s physical',
    (line) => expect(physicalCss(line)).toBe(true),
  );

  it.each(['  margin-inline-start: 0;', '  inset-inline-end: 0;', '  text-align: start;', '.quoin .pl-2 { color: red; }', '  @apply ms-2;'])(
    'leaves %s alone',
    (line) => expect(physicalCss(line)).toBe(false),
  );
});

describe('unexcused', () => {
  const physical = (line: string) => line.includes('PHYSICAL');

  it('names a physical line with no reason above it', () => {
    expect(unexcused(['ok', 'PHYSICAL'], physical)).toEqual({ offenders: [1], spent: [] });
  });

  it('accepts a reason on the line above or on the line itself', () => {
    expect(unexcused(['// physical: centred', 'PHYSICAL', 'PHYSICAL /* physical: pinned */'], physical)).toEqual({
      offenders: [],
      spent: [],
    });
  });

  it('names a reason above a line that is not physical', () => {
    expect(unexcused(['// physical: centred', 'logical'], physical)).toEqual({ offenders: [], spent: [1] });
  });
});
