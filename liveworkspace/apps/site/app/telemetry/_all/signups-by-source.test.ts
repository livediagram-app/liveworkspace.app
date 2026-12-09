import { describe, expect, it } from 'vitest';
import {
  buildTelemetrySummary,
  TELEMETRY_SENDERS,
  type TelemetryDailyRow,
} from '@liveworkspace/telemetry';
import { signupsBySource } from './signups-by-source';

// Sign-Ups by Source (liveworkspace/docs/specs/008-telemetry/telemetry.md "Where sign-ups come from"), read from a
// summary the service would build.

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 9, 15);
const MIDNIGHT = Date.UTC(2026, 11, 9);
const iso = (ts: number) => new Date(ts).toISOString().slice(0, 10);

const attributed = (
  ts: number,
  app: TelemetryDailyRow['app'],
  type: string,
  count: number,
): TelemetryDailyRow => ({
  day: iso(ts),
  app,
  category: 'Session',
  action: 'Attributed',
  type,
  count,
});

const summary = buildTelemetrySummary(NOW, 'all', TELEMETRY_SENDERS, [
  attributed(MIDNIGHT, 'livediagram.app', 'ProductHunt', 3),
  attributed(MIDNIGHT, 'liveplanner.app', 'ProductHunt', 2),
  attributed(MIDNIGHT, 'livediagram.app', 'Search', 5),
  attributed(MIDNIGHT, 'livedesign.app', 'MadeWith', 5),
  // A token no channel has is left out.
  attributed(MIDNIGHT, 'livediagram.app', 'Billboard', 9),
  // Yesterday: the span before today.
  attributed(MIDNIGHT - DAY, 'livediagram.app', 'Share', 4),
  attributed(MIDNIGHT - DAY, 'livediagram.app', 'Search', 1),
]);

describe('signupsBySource', () => {
  it('adds the apps, busiest first, with ties in the channels order, and keeps a channel only seen before', () => {
    const { rows, total } = signupsBySource(summary, 'today');
    expect(rows.map((r) => [r.channel, r.now, r.before])).toEqual([
      ['MadeWith', 5, 0],
      ['ProductHunt', 5, 0],
      ['Search', 5, 1],
      ['Share', 0, 4],
    ]);
    expect(total).toEqual({ now: 15, before: 5 });
    expect(rows[0]!.share).toBeCloseTo(1 / 3);
    expect(rows[0]!.title).toBe('Made With Badge');
  });

  it('is empty with nothing attributed', () => {
    const empty = buildTelemetrySummary(NOW, 'all', TELEMETRY_SENDERS, []);
    expect(signupsBySource(empty, 'last7')).toEqual({ rows: [], total: { now: 0, before: 0 } });
  });
});
