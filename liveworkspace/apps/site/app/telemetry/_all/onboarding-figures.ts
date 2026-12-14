// The first-run setup's figures (liveworkspace/docs/specs/003-accounts/onboarding.md "Behaviour", Telemetry):
// liveworkspace.app's own `Onboarding` events (PLATFORM_OWN_TELEMETRY_EVENTS), each step reached, skipped, completed
// and left in a window, so drop-off shows step by step, and the welcome reached against the setup finished per day.

import {
  metricKey,
  ONBOARDING_TELEMETRY_ACTIONS,
  ONBOARDING_TELEMETRY_STEPS,
  type OnboardingTelemetryAction,
  type OnboardingTelemetryStep,
  type TelemetrySummary,
  type TelemetryWindow,
  type TelemetryWindowKey,
} from '@liveworkspace/telemetry';

const CATEGORY = 'Onboarding';

type Counts = Record<OnboardingTelemetryAction, number>;
export type OnboardingStepFigures = { step: OnboardingTelemetryStep } & Counts;

type Figures = {
  steps: OnboardingStepFigures[];
  // The welcome reached and the setup finished (Start completed), in the window and the span before.
  started: { now: number; before: number };
  finished: { now: number; before: number };
  // Finished as a share of the welcome reached, or null with none reached.
  finishedShare: number | null;
  daily: { started: number[]; finished: number[] };
  counted: boolean;
};

const zero = (): Counts =>
  Object.fromEntries(ONBOARDING_TELEMETRY_ACTIONS.map((a) => [a, 0])) as Counts;

function windowCounts(window: TelemetryWindow | undefined): Map<string, Counts> {
  const out = new Map<string, Counts>(ONBOARDING_TELEMETRY_STEPS.map((s) => [s, zero()]));
  for (const row of window?.rows ?? []) {
    if (row.category !== CATEGORY || !row.type) continue;
    const counts = out.get(row.type);
    const action = row.action as OnboardingTelemetryAction;
    if (counts && action in counts) counts[action] += row.count;
  }
  return out;
}

export function onboardingFigures(summary: TelemetrySummary, active: TelemetryWindowKey): Figures {
  const now = windowCounts(summary.windows[active]);
  const before = windowCounts(summary.previousWindows?.[active]);
  const days = summary.daily?.days.length ?? 0;
  const series = (action: OnboardingTelemetryAction, step: OnboardingTelemetryStep) =>
    summary.daily?.byMetric?.[metricKey(CATEGORY, action, step)] ??
    Array.from({ length: days }, () => 0);
  const started = { now: now.get('Welcome')!.Reached, before: before.get('Welcome')!.Reached };
  const finished = { now: now.get('Start')!.Completed, before: before.get('Start')!.Completed };
  const daily = { started: series('Reached', 'Welcome'), finished: series('Completed', 'Start') };
  return {
    steps: ONBOARDING_TELEMETRY_STEPS.map((step) => ({ step, ...now.get(step)! })),
    started,
    finished,
    finishedShare: started.now > 0 ? Math.min(1, finished.now / started.now) : null,
    daily,
    counted:
      [...now.values()].some((c) => c.Reached > 0) ||
      daily.started.some((n) => n > 0) ||
      daily.finished.some((n) => n > 0),
  };
}
