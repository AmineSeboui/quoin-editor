import { englishPageLabels, resolvePageLabels } from './page-labels';

describe('the page labels', () => {
  it('are English by default', () => {
    expect(resolvePageLabels()).toBe(englishPageLabels);
    expect(englishPageLabels).toEqual({ pageBreak: 'Page break', pageBreakDescription: 'Start a new page' });
  });

  it('keep English for a key left out', () => {
    expect(resolvePageLabels({ pageBreak: 'Saut de page' })).toEqual({
      pageBreak: 'Saut de page',
      pageBreakDescription: 'Start a new page',
    });
  });
});
