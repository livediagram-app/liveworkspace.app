// @vitest-environment jsdom
// docs/specs/026-plan/forecast.md "Performance": the runs worked in slices with the browser handed back between them,
// one answer kept per input and shared with a run already going, the same answer for the same input.
import { afterEach, describe, expect, it } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { FORECAST_SLICE, FORECAST_RUNS } from '@liveplanner/items';
import {
  forecastAnswer,
  forecastKey,
  forgetForecasts,
  keptForecast,
  useForecastRun,
  type ForecastRunInput,
} from './useForecastRun';

const WHEN: ForecastRunInput = { samples: [2, 3, 0, 5], remaining: 20, question: 'when', weeks: 0 };

afterEach(forgetForecasts);

describe('forecast runs in the editor', () => {
  it('hands the browser back between slices', () => {
    expect(FORECAST_RUNS / FORECAST_SLICE).toBe(10);
  });

  it('keeps one answer per input and shares a run already going', async () => {
    const a = forecastAnswer(WHEN);
    const b = forecastAnswer(WHEN);
    expect(b).toBe(a);
    const answer = await a;
    expect(keptForecast(WHEN)).toBe(answer);
    expect(await forecastAnswer(WHEN)).toBe(answer);
    expect(forecastKey(WHEN)).not.toBe(forecastKey({ ...WHEN, remaining: 21 }));
    expect(forecastKey({ ...WHEN, question: 'how-many', weeks: 4 })).not.toBe(
      forecastKey({ ...WHEN, question: 'how-many', weeks: 5 }),
    );
  });

  it('forgets the oldest past 32 answers', async () => {
    for (let r = 1; r <= 33; r++) await forecastAnswer({ ...WHEN, remaining: r });
    expect(keptForecast({ ...WHEN, remaining: 1 })).toBeUndefined();
    expect(keptForecast({ ...WHEN, remaining: 33 })).toBeDefined();
  });

  it('answers through the hook, null while it runs and for no input', async () => {
    type Props = { input: ForecastRunInput | null };
    const { result, rerender } = renderHook<ReturnType<typeof useForecastRun>, Props>(
      ({ input }) => useForecastRun(input),
      { initialProps: { input: WHEN } },
    );
    expect(result.current).toBeNull();
    await waitFor(() => expect(result.current).not.toBeNull());
    const first = result.current;
    rerender({ input: { ...WHEN, samples: [...WHEN.samples] } });
    expect(result.current).toBe(first);
    rerender({ input: { ...WHEN, question: 'how-many', weeks: 3 } });
    await waitFor(() => expect(result.current?.kind).toBe('how-many'));
    rerender({ input: null });
    expect(result.current).toBeNull();
  });
});
