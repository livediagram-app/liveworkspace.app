import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  FORECAST_MIN_WEEKS,
  FORECAST_WINDOW_DEFAULT,
  forecastHistory,
  forecastWindowOf,
  isForecastSettings,
} from './forecast';
import {
  FORECAST_RUNS,
  FORECAST_SLICE,
  FORECAST_WEEKS_MAX,
  forecastRng,
  forecastSeed,
  forecastWeeksBetween,
  howManyRunner,
  runForecast,
  whenRunner,
} from './forecast-runs';
import type { FlowCard } from './flow-metrics';
import { DAY_MS } from './plan-view-dates';
import { isPlanViewSettings, type StatusPhase } from './plan-views';

// docs/specs/026-plan/forecast.md; blueprint forecast.md F1, F2, F4.

const phases = new Map<string, StatusPhase>([
  ['todo', 'todo'],
  ['doing', 'doing'],
  ['done', 'done'],
  ['released', 'done'],
]);
// Flow day 20,000 is a Friday; 19,998 the Wednesday of its week, which starts on Monday 19,996.
const TODAY = 20_000;
const at = (day: number) => day * DAY_MS + 3_600_000;
const finishedOn = (id: string, day: number, type = 'task'): FlowCard => ({
  id,
  type,
  createdAt: at(day - 5),
  since: at(day - 5),
  moves: [
    [at(day - 1), 'todo', 'doing'],
    [at(day), 'doing', 'done'],
  ],
});

describe('forecast history', () => {
  it('reads 90 days unless 30 or 180 is picked', () => {
    expect(FORECAST_WINDOW_DEFAULT).toBe(90);
    expect(forecastWindowOf({})).toBe(90);
    expect(forecastWindowOf({ rangeDays: 30 })).toBe(30);
    expect(forecastWindowOf({ rangeDays: 180 })).toBe(180);
    expect(forecastWindowOf({ rangeDays: 14 })).toBe(90);
  });

  it('samples whole Monday weeks only, leaving out the running week and a part first week', () => {
    // A 30-day window from 19,971 (a Wednesday) to 20,000: whole weeks start 19,975, 19,982, 19,989 (the running one,
    // 19,996, is left out, and so is 19,968's, which the window starts partway through).
    const cards = [
      finishedOn('a', 19_976),
      finishedOn('b', 19_977),
      finishedOn('c', 19_990),
      finishedOn('d', 19_997), // this week: not sampled
      finishedOn('e', 19_972), // the part first week: not sampled
    ];
    const h = forecastHistory(cards, phases, TODAY, 30);
    expect(h.samples).toEqual([2, 0, 1]);
    expect(h.weeksWithFinishes).toBe(2);
    expect(h.enough).toBe(false);
  });

  it(`needs ${FORECAST_MIN_WEEKS} weeks with a finished card`, () => {
    const cards = [finishedOn('a', 19_976), finishedOn('b', 19_983), finishedOn('c', 19_990)];
    expect(forecastHistory(cards, phases, TODAY, 30).enough).toBe(true);
  });

  it("counts a finish by the flow charts' rule: once, into Done from outside it, of the scope's types", () => {
    const twice: FlowCard = {
      ...finishedOn('a', 19_976),
      moves: [
        [at(19_975), 'todo', 'done'],
        [at(19_976), 'done', 'released'], // Done to Done finishes nothing again
        [at(19_983), 'released', 'doing'],
        [at(19_984), 'doing', 'done'], // its last finish counts, once
      ],
    };
    const bug = finishedOn('b', 19_990, 'bug');
    const h = forecastHistory([twice, bug], phases, TODAY, 30, new Set(['task']));
    expect(h.samples).toEqual([0, 1, 0]);
  });
});

describe('forecast runs', () => {
  it('is seeded: the same inputs give the same answer, other inputs another', () => {
    const seed = forecastSeed([3, 5, 0, 8, 40]);
    expect(forecastSeed([3, 5, 0, 8, 40])).toBe(seed);
    expect(forecastSeed([3, 5, 0, 8, 41])).not.toBe(seed);
    const a = runForecast(whenRunner([3, 5, 0, 8], 40, forecastRng(seed)));
    const b = runForecast(whenRunner([3, 5, 0, 8], 40, forecastRng(seed)));
    expect(a).toEqual(b);
    const r = forecastRng(7);
    const first = [r(), r(), r()];
    const again = forecastRng(7);
    expect([again(), again(), again()]).toEqual(first);
    expect(first.every((x) => x >= 0 && x < 1)).toBe(true);
  });

  it('gives the same answer however it is sliced', () => {
    const whole = runForecast(whenRunner([1, 2, 6, 0, 4], 30, forecastRng(11)));
    const sliced = whenRunner([1, 2, 6, 0, 4], 30, forecastRng(11));
    while (sliced.step(137));
    expect(sliced.result()).toEqual(whole);
  });

  it('answers When: a steady 5 a week finishes 20 cards in 4 weeks, every run', () => {
    const a = runForecast(whenRunner([5, 5, 5], 20, forecastRng(1)));
    expect(a.p50).toBe(4);
    expect(a.p85).toBe(4);
    expect(a.beyond).toBe(0);
    expect(a.likelihood.at(-1)).toEqual({ week: 4, share: 1 });
    expect(a.likelihood[0]).toEqual({ week: 1, share: 0 });
  });

  it('puts the 85% week at or after the 50% one on mixed history', () => {
    const a = runForecast(whenRunner([0, 2, 9, 4, 1, 6], 60, forecastRng(3)));
    expect(a.p50).not.toBeNull();
    expect(a.p85!).toBeGreaterThanOrEqual(a.p50!);
    // The shares rise and the chart stops at 95%.
    for (let i = 1; i < a.likelihood.length; i++)
      expect(a.likelihood[i]!.share).toBeGreaterThanOrEqual(a.likelihood[i - 1]!.share);
    expect(a.likelihood.at(-1)!.share).toBeGreaterThanOrEqual(0.95);
  });

  it('stops a run at 10 years and says how many did', () => {
    const a = runForecast(whenRunner([0, 0, 1], 400, forecastRng(5), 200));
    expect(a.p85).toBeNull();
    expect(a.beyond).toBeGreaterThan(0.15);
    const never = runForecast(whenRunner([0, 0], 3, forecastRng(5), 50));
    expect(never).toMatchObject({ p50: null, p85: null, beyond: 1 });
  });

  it('answers nothing left at once, and nothing for no runs', () => {
    expect(runForecast(whenRunner([2], 0, forecastRng(1)))).toMatchObject({ p50: 0, p85: 0 });
    expect(whenRunner([2], 5, forecastRng(1)).result()).toMatchObject({
      p50: null,
      likelihood: [],
    });
  });

  it('answers How Many: at least the 15th and 50th percentile, never past what is left', () => {
    const steady = runForecast(howManyRunner([3, 3], 4, 100, forecastRng(2)));
    expect(steady).toEqual({ kind: 'how-many', p85: 12, p50: 12 });
    const capped = runForecast(howManyRunner([3, 3], 4, 7, forecastRng(2)));
    expect(capped).toEqual({ kind: 'how-many', p85: 7, p50: 7 });
    const mixed = runForecast(howManyRunner([0, 1, 2, 10], 6, 500, forecastRng(9)));
    expect(mixed.p85).toBeLessThanOrEqual(mixed.p50);
    expect(runForecast(howManyRunner([4], 0, 10, forecastRng(1)))).toMatchObject({
      p85: 0,
      p50: 0,
    });
  });

  it('counts whole weeks to a day', () => {
    expect(forecastWeeksBetween(100, 106)).toBe(0);
    expect(forecastWeeksBetween(100, 107)).toBe(1);
    expect(forecastWeeksBetween(100, 130)).toBe(4);
    expect(forecastWeeksBetween(100, 90)).toBe(0);
  });

  it('keeps a slice well under a frame, and the worst case (every run to the cap) bounded', () => {
    const slice = cpuMsOf(() =>
      whenRunner([0, 0, 0, 1], 5_000, forecastRng(1)).step(FORECAST_SLICE),
    );
    expect(slice).toBeLessThan(cpuBudgetMs(40));
    const whole = cpuMsOf(() =>
      runForecast(whenRunner([0, 0, 1], 100_000, forecastRng(1), FORECAST_RUNS)),
    );
    expect(whole).toBeLessThan(cpuBudgetMs(400));
    expect(FORECAST_WEEKS_MAX).toBe(520);
  });
});

describe('forecast settings', () => {
  it('accepts a board, filter or project scope and its question', () => {
    expect(isForecastSettings({ scope: 'board', board: 'b1' })).toBe(true);
    expect(isForecastSettings({ scope: 'filter', board: 'b1', question: 'when' })).toBe(true);
    expect(
      isForecastSettings({
        scope: 'project',
        project: 'c1',
        question: 'how-many',
        by: '2027-02-12',
      }),
    ).toBe(true);
  });

  it('refuses anything else', () => {
    for (const bad of [
      null,
      [],
      'board',
      { scope: 'sprint', board: 'b1' },
      { scope: 'board' },
      { scope: 'project' },
      { scope: 'project', project: 'c1', board: 'b1' },
      { scope: 'board', board: 'b1', project: 'c1' },
      { scope: 'board', board: 'x'.repeat(65) },
      { scope: 'board', board: 'b1', question: 'why' },
      { scope: 'board', board: 'b1', by: '12 Feb' },
      { scope: 'board', board: 'b1', extra: 1 },
    ])
      expect(isForecastSettings(bad)).toBe(false);
  });

  it('is checked on a plan view, only on a Forecast', () => {
    expect(isPlanViewSettings({ view: 'forecast' })).toBe(true);
    expect(
      isPlanViewSettings({
        view: 'forecast',
        rangeDays: 180,
        forecast: { scope: 'board', board: 'b' },
      }),
    ).toBe(true);
    expect(isPlanViewSettings({ view: 'forecast', forecast: { scope: 'board' } })).toBe(false);
    expect(
      isPlanViewSettings({ view: 'throughput', forecast: { scope: 'board', board: 'b' } }),
    ).toBe(false);
  });
});
