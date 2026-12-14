import { describe, expect, it } from 'vitest';
import type { TelemetrySummary } from '@liveworkspace/telemetry';
import { pickFigures } from './pick-figures';

const row = (category: string, action: string, type: string, count: number) => ({
  category,
  action,
  type,
  count,
});

describe('pickFigures', () => {
  it('counts each token of one category and action, now and before, in the given order', () => {
    const summary = {
      windows: {
        '7d': {
          rows: [
            row('Workspace', 'Selected', 'Apps.One', 3),
            row('Workspace', 'Selected', 'Apps.One', 2),
            row('Onboarding', 'Selected', 'Apps.One', 9),
          ],
        },
      },
      previousWindows: { '7d': { rows: [row('Workspace', 'Selected', 'Widget.Added', 4)] } },
    } as unknown as TelemetrySummary;
    expect(
      pickFigures(summary, '7d' as never, 'Workspace', 'Selected', ['Widget.Added', 'Apps.One']),
    ).toEqual([
      { type: 'Widget.Added', now: 0, before: 4 },
      { type: 'Apps.One', now: 5, before: 0 },
    ]);
  });
});
