import { pageGeometry, pageRule } from './page-geometry';

describe('the page geometry', () => {
  it('is A4 with an inch of margin on every side by default', () => {
    expect(pageGeometry(undefined, undefined)).toEqual({
      width: 595.28,
      height: 841.89,
      margin: { top: 72, right: 72, bottom: 72, left: 72 },
    });
  });

  it('takes Letter paper and margins for every side or each side', () => {
    expect(pageGeometry('letter', 36)).toMatchObject({ width: 612, height: 792, margin: { top: 36, left: 36 } });
    expect(pageGeometry('a4', { top: 50, left: 20 }).margin).toEqual({ top: 50, right: 72, bottom: 72, left: 20 });
  });

  it('keeps an inch of text each way, reducing margins that leave less in proportion', () => {
    const { margin } = pageGeometry('letter', { left: 400, right: 200 });
    expect(margin.left + margin.right).toBeCloseTo(612 - 72);
    expect(margin.left / margin.right).toBeCloseTo(2);
  });

  it('prints on paper of its size edge to edge, so the document draws its own margins', () => {
    expect(pageRule(pageGeometry('letter', 10))).toBe('@page{size:612pt 792pt;margin:0}');
  });
});
