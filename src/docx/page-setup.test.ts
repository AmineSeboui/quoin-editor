import { describe, expect, it } from 'vitest';
import { pageSetup } from './page-setup';

describe('pageSetup', () => {
  it('gives one inch on every side by default', () => {
    expect(pageSetup({})).toEqual({
      width: 11906,
      height: 16838,
      margins: { top: 1440, right: 1440, bottom: 1440, left: 1440 },
      textWidth: 9026,
    });
  });

  it('turns margins in millimetres into twips and narrows the text width to match', () => {
    const { margins, textWidth } = pageSetup({ page: { margins: { top: 14, right: 14, bottom: 12, left: 14 } } });
    expect(margins).toEqual({ top: 794, right: 794, bottom: 680, left: 794 });
    expect(textWidth).toBe(10318);
  });
});
