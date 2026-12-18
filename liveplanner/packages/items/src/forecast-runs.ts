// Forecast's seeded runs (docs/specs/026-plan/forecast.md "The answers"; blueprint forecast.md F1): a Monte Carlo of
// 10,000 futures, each drawing whole sample weeks at random, with replacement, from the plan's real history. Every
// draw comes from one generator seeded from the inputs, so the same inputs give the same answer anywhere. A runner
// steps through its runs in slices (the editor hands the browser back between them); the answer does not depend on
// the slicing. Pure.

import { percentileOf } from './flow-metrics';

// How many runs a forecast makes, and how many to a slice (DEFAULTS D182).
export const FORECAST_RUNS = 10_000;
export const FORECAST_SLICE = 1_000;
// The longest a run may go, in weeks: 10 years (D184).
export const FORECAST_WEEKS_MAX = 520;
// Past this share of runs at the cap, the 85% answer is "more than 10 years".
export const FORECAST_BEYOND_SHARE = 0.15;
// The likelihood chart runs to the week this share of runs has finished by.
export const FORECAST_CHART_TOP = 0.95;

// A seed from the inputs: FNV-1a over each number's 32 bits, so a change to any input changes the seed.
export function forecastSeed(parts: readonly number[]): number {
  let h = 0x811c9dc5;
  for (const p of parts) {
    let n = Math.trunc(p) | 0;
    for (let i = 0; i < 4; i++) {
      h ^= n & 0xff;
      h = Math.imul(h, 0x01000193);
      n >>>= 8;
    }
  }
  return h >>> 0;
}

// mulberry32: a small, fast generator of floats in [0, 1), the same sequence for the same seed.
export function forecastRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export type ForecastLikelihood = { week: number; share: number };
export type WhenAnswer = {
  kind: 'when';
  // The weeks from today by which half, and 85%, of the runs had finished; null past the cap.
  p50: number | null;
  p85: number | null;
  // The share of runs still going at the cap.
  beyond: number;
  // How likely the work is done by the end of each week, from week 1 to the chart's top.
  likelihood: ForecastLikelihood[];
};
export type HowManyAnswer = {
  kind: 'how-many';
  // At least this many cards finished in 85%, and 50%, of the runs, never more than were left.
  p85: number;
  p50: number;
};
export type ForecastAnswer = WhenAnswer | HowManyAnswer;

// A forecast worked through in slices: `step` makes up to `count` more runs and says whether any are left.
export type ForecastRunner<A extends ForecastAnswer = ForecastAnswer> = {
  step: (count: number) => boolean;
  result: () => A;
};

const draw = (samples: readonly number[], rng: () => number) =>
  samples[Math.floor(rng() * samples.length)]!;

// When will `remaining` cards be done: each run adds a drawn week at a time until it has finished them, or reaches
// FORECAST_WEEKS_MAX; the week it ends in is counted.
export function whenRunner(
  samples: readonly number[],
  remaining: number,
  rng: () => number,
  runs: number = FORECAST_RUNS,
): ForecastRunner<WhenAnswer> {
  const ends = new Uint32Array(FORECAST_WEEKS_MAX + 1);
  let done = 0;
  const canFinish = samples.some((n) => n > 0);
  return {
    step(count) {
      const until = Math.min(runs, done + count);
      for (; done < until; done++) {
        let total = 0;
        let week = 0;
        if (remaining <= 0) {
          ends[0]!++;
          continue;
        }
        // A history that can never finish the work runs every run to the cap.
        while (total < remaining && week < FORECAST_WEEKS_MAX) {
          total += draw(samples, rng);
          week++;
        }
        ends[total >= remaining ? week : FORECAST_WEEKS_MAX]!++;
      }
      return done < runs;
    },
    result() {
      return whenAnswerOf(ends, done, remaining, canFinish);
    },
  };
}

// The share of runs finished by each week, read off the histogram; a run at the cap that had not finished is
// counted as beyond it.
function whenAnswerOf(
  ends: Uint32Array,
  runs: number,
  remaining: number,
  canFinish: boolean,
): WhenAnswer {
  if (runs === 0) return { kind: 'when', p50: null, p85: null, beyond: 0, likelihood: [] };
  if (remaining <= 0) return { kind: 'when', p50: 0, p85: 0, beyond: 0, likelihood: [] };
  // A run that hit the cap may have finished on its very last week; only `canFinish` histories reach it that way, and
  // the cap's count is then read as beyond: one week either way past ten years tells nobody anything.
  const beyondRuns = ends[FORECAST_WEEKS_MAX]!;
  const beyond = canFinish ? beyondRuns / runs : 1;
  const likelihood: ForecastLikelihood[] = [];
  let p50: number | null = null;
  let p85: number | null = null;
  let finished = 0;
  for (let week = 1; week < FORECAST_WEEKS_MAX; week++) {
    finished += ends[week]!;
    const share = finished / runs;
    likelihood.push({ week, share });
    if (p50 === null && share >= 0.5) p50 = week;
    if (p85 === null && share >= 0.85) p85 = week;
    if (share >= FORECAST_CHART_TOP) break;
  }
  // Trailing weeks with no new finishes past the last that had one are kept: the chart reads the plateau.
  return { kind: 'when', p50, p85, beyond, likelihood };
}

// How many cards by `weeks` from now: each run adds `weeks` drawn weeks; 85% of runs finished at least the 15th
// percentile, half at least the median, each capped at `remaining`.
export function howManyRunner(
  samples: readonly number[],
  weeks: number,
  remaining: number,
  rng: () => number,
  runs: number = FORECAST_RUNS,
): ForecastRunner<HowManyAnswer> {
  const totals = new Float64Array(runs);
  let done = 0;
  const span = Math.max(0, Math.min(FORECAST_WEEKS_MAX, Math.floor(weeks)));
  return {
    step(count) {
      const until = Math.min(runs, done + count);
      for (; done < until; done++) {
        let total = 0;
        for (let w = 0; w < span; w++) total += draw(samples, rng);
        totals[done] = total;
      }
      return done < runs;
    },
    result() {
      const sorted = [...totals.subarray(0, done)].sort((a, b) => a - b);
      const cap = (n: number | null) => Math.min(Math.max(0, remaining), n ?? 0);
      return {
        kind: 'how-many',
        p85: cap(percentileOf(sorted, 15)),
        p50: cap(percentileOf(sorted, 50)),
      };
    },
  };
}

// A whole forecast at once (tests, and a caller with no browser to hand back to).
export function runForecast<A extends ForecastAnswer>(runner: ForecastRunner<A>): A {
  while (runner.step(FORECAST_SLICE));
  return runner.result();
}

// Whole weeks from `todayDay` to `byDay` (both day numbers); 0 when under a week away.
export function forecastWeeksBetween(todayDay: number, byDay: number): number {
  return Math.max(0, Math.floor((byDay - todayDay) / 7));
}
