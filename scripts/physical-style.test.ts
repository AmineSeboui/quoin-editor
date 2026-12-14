// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { unexcused } from './physical-inline.mjs';
import { physicalStyles } from './physical-style.mjs';

const found = (source: string) => Object.fromEntries(physicalStyles(source, 'example.tsx'));

describe('physicalStyles', () => {
  it.each([
    ['<div style={{ left: 0, top: 1 }} />', { 0: ['left'] }],
    ['<div style={hidden ? undefined : { paddingRight: 4 }} />', { 0: ['paddingRight'] }],
    ["<div style={{ '--gap': 1, textAlign: 'right' } as CSSProperties} />", { 0: ['textAlign'] }],
    ['const style: CSSProperties = {\n  height: 1,\n  marginLeft: 2,\n};', { 0: ['marginLeft'] }],
    ['const place = (left: number, top: number): CSSProperties => ({ left, top });', { 0: ['left'] }],
    ["function at(): React.CSSProperties {\n  if (none) return { bottom: 0 };\n  return {\n    right: 'auto',\n  };\n}", { 2: ['right'] }],
    ['const band = { height: 1, borderTopRightRadius: 2 } satisfies CSSProperties;', { 0: ['borderTopRightRadius'] }],
    ["const props = { className: 'x', style: { borderLeftWidth: 1 } };", { 0: ['borderLeftWidth'] }],
    ["Object.assign(element.style, { left: '0px', width: '1px' });", { 0: ['left'] }],
    ["element.style.marginRight = '0';", { 0: ['marginRight'] }],
    ["element.style['padding-left'] = '0';", { 0: ['padding-left'] }],
    ["element.style.textAlign = 'left';", { 0: ['textAlign'] }],
    ["element.style.setProperty('border-right', '1px solid');", { 0: ['border-right'] }],
    ["area.style.cssText = 'position:fixed;top:0;left:0;width:1px';", { 0: ['left'] }],
    ['area.style.cssText = `top:${y}px; right:${x}px`;', { 0: ['right'] }],
    ["element.setAttribute('style', 'text-align: right');", { 0: ['text-align'] }],
    ['<div\n  className="handle"\n  style={{ top: 0, left: 1 }}\n/>', { 2: ['left'] }],
    ['const place = (element: HTMLElement) =>\n  Object.assign(element.style, { left: 0 });', { 0: ['left'] }],
    ['const sizes = {\n  wide: 1,\n  narrow: { marginLeft: 0 } as CSSProperties,\n};', { 2: ['marginLeft'] }],
  ])('finds the physical properties %s sets', (source, expected) => {
    expect(found(source)).toEqual(expected);
  });

  it.each([
    'const labels = { joined: (names) => names, left: (names) => names };',
    'const box = { left: rect.left, right: rect.right, top: rect.top };',
    "<div style={{ insetInlineStart: 0, marginInlineEnd: 2, textAlign: 'start', float: 'inline-end' }} />",
    '<div style={{ textAlign: align }} />',
    "<div style={{ '--quoin-left': 1 }} />",
    'element.style.transform = `translate(${left}px, ${top}px)`;',
    'const left = parseFloat(element.style.left);',
    "xmlElement('w:ind', { 'w:left': INDENT });",
    "element.style.setProperty('--quoin-indent', '2');",
    'function at(): CSSProperties {\n  const later = () => ({ left: 0 });\n  return { top: 0 };\n}',
    'const options = { left: 0 }; const style = { ...options };',
  ])('finds nothing physical in %s', (source) => {
    expect(found(source)).toEqual({});
  });

  it('takes a reason on the line above the statement that sets the style, not above each property', () => {
    const lines = [
      '// physical: the paper has a left and a right margin',
      'const style: CSSProperties = {',
      '  paddingLeft: 1,',
      '  paddingRight: 2,',
      '};',
    ];
    const styled = physicalStyles(lines.join('\n'), 'example.ts');
    expect(unexcused(lines, (_line: string, index: number) => styled.has(index))).toEqual({ offenders: [], spent: [] });
    expect(unexcused(lines.slice(1), (_line: string, index: number) => styled.has(index + 1)).offenders).toEqual([0]);
  });
});
