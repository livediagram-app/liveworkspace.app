'use client';

// A forecast's 10,000 runs (docs/specs/026-plan/forecast.md "Performance"; blueprint forecast.md F3): worked through
// in slices of FORECAST_SLICE with the browser handed back between them, so typing and dragging never wait on it. An
// answer is kept per input (the seed and the inputs), so the tool and its widget never run the same forecast twice,
// and a run for the same input already going is shared.
import { useEffect, useState } from 'react';
import {
  FORECAST_SLICE,
  forecastRng,
  forecastSeed,
  howManyRunner,
  whenRunner,
  type ForecastAnswer,
  type ForecastQuestion,
} from '@liveplanner/items';

export type ForecastRunInput = {
  samples: readonly number[];
  remaining: number;
  question: ForecastQuestion;
  // How Many's whole weeks (When ignores it).
  weeks: number;
};

// The answers kept, newest last; the oldest goes past this many.
const KEEP = 32;
const answers = new Map<string, ForecastAnswer>();
const running = new Map<string, Promise<ForecastAnswer>>();

function seedOf(input: ForecastRunInput): number {
  return forecastSeed([
    ...input.samples,
    -1,
    input.remaining,
    input.question === 'when' ? 0 : 1,
    input.question === 'when' ? 0 : input.weeks,
  ]);
}

export function forecastKey(input: ForecastRunInput): string {
  return `${seedOf(input)}:${input.question}:${input.remaining}:${input.weeks}:${input.samples.join(',')}`;
}

// Hands the browser back before the next slice.
const yieldToBrowser = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

// The answer for `input`, worked in slices; shared with a run for the same input already going.
export function forecastAnswer(input: ForecastRunInput): Promise<ForecastAnswer> {
  const key = forecastKey(input);
  const kept = answers.get(key);
  if (kept) return Promise.resolve(kept);
  const going = running.get(key);
  if (going) return going;
  const work = (async () => {
    const rng = forecastRng(seedOf(input));
    const runner =
      input.question === 'when'
        ? whenRunner(input.samples, input.remaining, rng)
        : howManyRunner(input.samples, input.weeks, input.remaining, rng);
    while (runner.step(FORECAST_SLICE)) await yieldToBrowser();
    const answer = runner.result();
    answers.set(key, answer);
    if (answers.size > KEEP) answers.delete(answers.keys().next().value!);
    running.delete(key);
    return answer;
  })();
  running.set(key, work);
  return work;
}

// The answer kept for `input`, if one is.
export function keptForecast(input: ForecastRunInput): ForecastAnswer | undefined {
  return answers.get(forecastKey(input));
}

// The answer for `input` (null while it runs, and for no input). A change of input abandons the old answer's wait.
export function useForecastRun(input: ForecastRunInput | null): ForecastAnswer | null {
  const key = input ? forecastKey(input) : null;
  const [got, setGot] = useState<{ key: string; answer: ForecastAnswer } | null>(null);
  const kept = input ? keptForecast(input) : undefined;
  useEffect(() => {
    if (!input || !key || answers.has(key)) return;
    let live = true;
    void forecastAnswer(input).then((answer) => {
      if (live) setGot({ key, answer });
    });
    return () => {
      live = false;
    };
    // oxlint-disable-next-line react/exhaustive-deps -- `key` stands for the input, a new array each render
  }, [key]);
  if (kept) return kept;
  return got && got.key === key ? got.answer : null;
}

// For tests: forget every kept answer.
export function forgetForecasts(): void {
  answers.clear();
  running.clear();
}
