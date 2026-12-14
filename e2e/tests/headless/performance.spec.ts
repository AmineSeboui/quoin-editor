import { expect, test, type Page } from '@playwright/test';
import { BASELINE_MS, calibrationMs } from '../../support/calibration';
import { caretAt, openHeadless } from '../../support/headless';

// A shared runner is several times slower than the development machine, so there the 1,000 block document is judged
// against the same typing in a 40 block one from the same run, and the 16 ms budget is scaled by how much slower the
// runner is at a fixed DOM workload, never below 1. Noise only adds time, in either document, so one round's ratio
// swings from 2 to 13 on a runner: each document and the calibration are taken at their best of six rounds. Part of
// a keystroke's cost is the same whatever the document, so the ratio climbs towards 25 as that part gets cheaper. At
// their best a runner reads 3 to 7, and a cost that brings the development machine to 80% of a frame reads 11 or more.
const SLOWDOWN_LIMIT = 10;
const ROUNDS = 6;
const CAP_MS = 80;
const FRAME_MS = 16;
const GATE =
  'The 16 ms p95 budget is enforced when CI is not set. A shared runner is held to 16 ms scaled by a calibration, ' +
  'to a ratio against a 40 block document and to a cap.';
const SENTENCE = 'The quick brown fox jumps over the lazy dog again and again.';

const p95 = (timings: number[]) => [...timings].sort((a, b) => a - b)[Math.floor(timings.length * 0.95)];

async function typingP95(page: Page, doc: string, block: number, extra: string): Promise<number> {
  await openHeadless(page, doc, extra);
  await caretAt(page, block, 0);
  await page.evaluate(() => (window.__quoin.timings = []));
  await page.keyboard.type(SENTENCE);
  const timings = await page.evaluate(() => window.__quoin.timings as number[]);
  expect(timings.length).toBeGreaterThanOrEqual(60);
  return p95(timings);
}

const note = (type: string, description: string) => test.info().annotations.push({ type, description });

type Round = {
  readonly small: number;
  readonly large: number;
  readonly calibration: number;
};

async function measureRound(page: Page, extra: string): Promise<Round> {
  const small = await typingP95(page, 'forty', 20, extra);
  const large = await typingP95(page, 'large', 500, extra);
  return { small, large, calibration: await calibrationMs(page) };
}

const best = (rounds: readonly Round[], measure: keyof Round) => Math.min(...rounds.map((round) => round[measure]));

async function expectShared(page: Page, extra: string) {
  if (extra !== '') expect(await page.evaluate(() => window.__quoin.sharedText?.(500))).toContain(SENTENCE);
  if (extra.includes('presence')) await expect(page.locator('.quoin-presence-caret')).toHaveCount(5);
}

// With collaboration on, each keystroke is also written to a Yjs document that sends its update to a second one. Five
// collaborators shown add their selections and carets, one of them in the block being typed in, carried by each key.
const SETTINGS = [
  ['', ''],
  [' with collaboration on', 'collab=1'],
  [' with five collaborators shown', 'collab=1&presence=5'],
];

for (const [setting, extra] of SETTINGS) {
  test(`typing in a 1,000 block document${setting} stays under one frame`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'the budget is set for Chromium');
    note('gate', GATE);
    if (!process.env.CI) {
      const large = await typingP95(page, 'large', 500, extra);
      note('p95 of 1,000 blocks', `${large.toFixed(1)} ms`);
      expect(large).toBeLessThan(FRAME_MS);
      await expectShared(page, extra);
      return;
    }
    test.setTimeout(120_000);
    await typingP95(page, 'forty', 20, extra);
    const rounds: Round[] = [];
    for (let round = 0; round < ROUNDS; round++) rounds.push(await measureRound(page, extra));
    rounds.forEach(({ small, large, calibration }, index) =>
      note(
        `round ${index + 1}`,
        `40 blocks ${small.toFixed(1)} ms, 1,000 blocks ${large.toFixed(1)} ms, ` +
          `scale ${(calibration / BASELINE_MS).toFixed(2)}`,
      ),
    );
    const small = best(rounds, 'small');
    const large = best(rounds, 'large');
    const ratio = large / small;
    const scale = Math.max(1, best(rounds, 'calibration') / BASELINE_MS);
    const budget = FRAME_MS * scale;
    note('p95 of 40 blocks', `${small.toFixed(1)} ms`);
    note('p95 of 1,000 blocks', `${large.toFixed(1)} ms`);
    note('ratio', ratio.toFixed(2));
    note('calibration scale', scale.toFixed(2));
    note('calibrated budget', `${budget.toFixed(1)} ms`);
    expect(ratio).toBeLessThan(SLOWDOWN_LIMIT);
    expect(large).toBeLessThan(CAP_MS);
    expect(large).toBeLessThan(budget);
    await expectShared(page, extra);
  });
}

test('Enter near the top of a 1,000 block document stays under one frame', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the budget is set for Chromium');
  test.skip(Boolean(process.env.CI), 'a shared runner is several times slower, so the frame budget is a gate for the development machine');
  await openHeadless(page, 'large');
  await caretAt(page, 2, 5);
  await page.evaluate(() => (window.__quoin.timings = []));
  for (let i = 0; i < 20; i++) await page.keyboard.press('Enter');
  const timings = await page.evaluate(() => window.__quoin.timings as number[]);
  const sorted = [...timings].sort((a, b) => a - b);
  expect(timings.length).toBeGreaterThanOrEqual(20);
  expect(sorted[Math.floor(sorted.length * 0.95)]).toBeLessThan(16);
});
