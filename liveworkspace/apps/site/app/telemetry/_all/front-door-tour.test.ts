import { describe, expect, it } from 'vitest';
import { metricKey, type TelemetrySummary } from '@liveworkspace/telemetry';
import { introFigures } from './front-door-tour';

// liveworkspace/docs/specs/006-media/tours.md "Telemetry": the front door tour's own events, every type added up.
describe('introFigures', () => {
  const summary = {
    windows: {
      '7d': {
        rows: [
          { category: 'Intro', action: 'Opened', type: 'Card', count: 6 },
          { category: 'Intro', action: 'Opened', type: 'Chapter', count: 2 },
          { category: 'Intro', action: 'Played', type: null, count: 5 },
          { category: 'Intro', action: 'Ended', type: null, count: 2 },
          { category: 'Kit', action: 'Started', type: 'SoftwareProject', count: 9 },
        ],
      },
    },
    daily: {
      days: ['2026-12-08', '2026-12-09'],
      byMetric: {
        [metricKey('Intro', 'Opened', 'Card')]: [1, 5],
        [metricKey('Intro', 'Opened', 'Chapter')]: [0, 2],
        [metricKey('Intro', 'Selected', 'Chapter')]: [0, 3],
      },
    },
  } as unknown as TelemetrySummary;

  it('counts each step across its types, and nothing of another category', () => {
    const f = introFigures(summary, '7d' as never);
    expect(f.steps.Opened.now).toBe(8);
    expect(f.steps.Played.now).toBe(5);
    expect(f.endedShare).toBe(0.4);
    expect(f.daily.Opened).toEqual([1, 7]);
    expect(f.daily.Selected).toEqual([0, 3]);
    expect(f.counted).toBe(true);
  });
});
