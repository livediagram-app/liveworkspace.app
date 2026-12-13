import { describe, expect, it } from 'vitest';
import { metricKey, type TelemetrySummary } from '@liveworkspace/telemetry';
import { onboardingFigures } from './onboarding-figures';

// liveworkspace/docs/specs/003-accounts/onboarding.md "Behaviour": each step's reached, skipped, completed and left,
// so the drop-off between steps shows.
describe('onboardingFigures', () => {
  const summary = {
    windows: {
      '7d': {
        rows: [
          { category: 'Onboarding', action: 'Reached', type: 'Welcome', count: 10 },
          { category: 'Onboarding', action: 'Reached', type: 'You', count: 8 },
          { category: 'Onboarding', action: 'Skipped', type: 'You', count: 2 },
          { category: 'Onboarding', action: 'Completed', type: 'You', count: 6 },
          { category: 'Onboarding', action: 'Left', type: 'Team', count: 1 },
          { category: 'Onboarding', action: 'Completed', type: 'Start', count: 4 },
          { category: 'Onboarding', action: 'Reached', type: 'Elsewhere', count: 99 },
          { category: 'Intro', action: 'Opened', type: 'Card', count: 9 },
        ],
      },
    },
    previousWindows: {
      '7d': { rows: [{ category: 'Onboarding', action: 'Reached', type: 'Welcome', count: 5 }] },
    },
    daily: {
      days: [Date.UTC(2026, 11, 9), Date.UTC(2026, 11, 10)],
      byMetric: {
        [metricKey('Onboarding', 'Reached', 'Welcome')]: [3, 7],
        [metricKey('Onboarding', 'Completed', 'Start')]: [1, 3],
      },
    },
  } as unknown as TelemetrySummary;

  it('counts each step’s moves, and nothing of another category or step', () => {
    const f = onboardingFigures(summary, '7d' as never);
    expect(f.steps.map((s) => s.step)).toEqual([
      'Welcome',
      'You',
      'Connect',
      'Ai',
      'Tools',
      'Team',
      'Pro',
      'Start',
    ]);
    expect(f.steps[1]).toEqual({ step: 'You', Reached: 8, Skipped: 2, Completed: 6, Left: 0 });
    expect(f.steps[5]!.Left).toBe(1);
    expect(f.started).toEqual({ now: 10, before: 5 });
    expect(f.finished).toEqual({ now: 4, before: 0 });
    expect(f.finishedShare).toBe(0.4);
    expect(f.daily).toEqual({ started: [3, 7], finished: [1, 3] });
    expect(f.counted).toBe(true);
  });

  it('is empty with nothing sent', () => {
    const f = onboardingFigures({ windows: {} } as unknown as TelemetrySummary, '7d' as never);
    expect(f.counted).toBe(false);
    expect(f.finishedShare).toBeNull();
  });
});
