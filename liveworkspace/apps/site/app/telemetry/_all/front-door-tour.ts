// The front door tour's figures (liveworkspace/docs/specs/006-media/tours.md "Telemetry"): liveworkspace.app's own
// `Intro` events (PLATFORM_OWN_TELEMETRY_EVENTS), each step's total in a window and the span before it, and as a
// 30-day daily series.

import {
  metricKey,
  PLATFORM_OWN_TELEMETRY_EVENTS,
  type TelemetrySummary,
  type TelemetryWindow,
  type TelemetryWindowKey,
} from '@liveworkspace/telemetry';

const CATEGORY = 'Intro';

export const INTRO_STEPS = ['Opened', 'Played', 'Selected', 'Ended', 'Closed', 'Refused'] as const;
export type IntroStep = (typeof INTRO_STEPS)[number];

// Each step's types, as the platform's vocabulary lists them (Opened by Card or Chapter, Selected by Chapter, the
// rest untyped), so the daily series adds every type up.
const TYPES = PLATFORM_OWN_TELEMETRY_EVENTS as Record<string, readonly (string | null)[]>;
const typesOf = (step: IntroStep) => TYPES[`${CATEGORY}·${step}`] ?? [null];

type Figures = {
  steps: Record<IntroStep, { now: number; before: number }>;
  daily: Record<IntroStep, number[]>;
  // Watched to the end as a share of started in the window, or null with nothing started.
  endedShare: number | null;
  counted: boolean;
};

function windowCounts(window: TelemetryWindow | undefined): Record<IntroStep, number> {
  const out = Object.fromEntries(INTRO_STEPS.map((s) => [s, 0])) as Record<IntroStep, number>;
  for (const row of window?.rows ?? []) {
    if (row.category !== CATEGORY) continue;
    const step = row.action as IntroStep;
    if (step in out) out[step] += row.count;
  }
  return out;
}

export function introFigures(summary: TelemetrySummary, active: TelemetryWindowKey): Figures {
  const now = windowCounts(summary.windows[active]);
  const before = windowCounts(summary.previousWindows?.[active]);
  const days = summary.daily?.days.length ?? 0;
  const byMetric = summary.daily?.byMetric ?? {};
  const daily = Object.fromEntries(
    INTRO_STEPS.map((step) => {
      const sum = Array.from({ length: days }, () => 0);
      for (const type of typesOf(step)) {
        byMetric[metricKey(CATEGORY, step, type)]?.forEach((count, i) => {
          sum[i] = (sum[i] ?? 0) + count;
        });
      }
      return [step, sum];
    }),
  ) as Record<IntroStep, number[]>;
  return {
    steps: Object.fromEntries(
      INTRO_STEPS.map((s) => [s, { now: now[s], before: before[s] }]),
    ) as Figures['steps'],
    daily,
    endedShare: now.Played > 0 ? now.Ended / now.Played : null,
    counted: INTRO_STEPS.some((s) => daily[s].some((n) => n > 0)),
  };
}
