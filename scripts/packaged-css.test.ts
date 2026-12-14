// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { describeBuilt, dist } from '../test/support/built-dist';

// Lightning CSS, which Turbopack and Next.js use, does not know ::highlight() and reports a parse failure for it. The
// package's CSS is inlined into the consumer's own stylesheet, so the warning names their file and reads as their
// mistake. Rules a parser may refuse go on the page at runtime instead, from src/view/selection/highlight-style.ts.
const UNPARSED = ['::highlight('];

describeBuilt('the packaged stylesheet', ['styles.css'], () => {
  it('holds no rule a CSS parser in a consumer build would refuse', () => {
    const css = readFileSync(resolve(dist, 'styles.css'), 'utf8');
    for (const syntax of UNPARSED) expect(css).not.toContain(syntax);
  });
});

describeBuilt('the stylesheet of the dom entry', ['dom.css', 'styles.css'], () => {
  const css = readFileSync(resolve(dist, 'dom.css'), 'utf8');

  it('holds the tokens and the rules the editable view draws with, in the layers the canvas stylesheet uses', () => {
    for (const part of ['@layer quoin.base', '--quoin-indicator', '.dark', '[data-quoin-sink]', '.quoin-heading']) {
      expect(css).toContain(part);
    }
  });

  it('holds none of the canvas: no Tailwind, no menus and no opt-in feature', () => {
    for (const part of ['--tw-', 'quoin.utilities', 'quoin-comments', 'quoin-ai', 'quoin-table']) {
      expect(css).not.toContain(part);
    }
    expect(css.length).toBeLessThan(readFileSync(resolve(dist, 'styles.css'), 'utf8').length / 4);
  });
});
