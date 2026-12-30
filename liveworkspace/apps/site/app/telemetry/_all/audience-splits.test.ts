import { describe, expect, it } from 'vitest';
import {
  buildTelemetrySummary,
  TELEMETRY_SENDERS,
  type TelemetryDailyRow,
  type TelemetrySplitKey,
  type TelemetryWindowKey,
} from '@liveworkspace/telemetry';
import { compareApps, scopeRow, TOTAL, type AudienceScope } from './apps-compared';
import { countingSince, splitSeries, splitView } from './audience-splits';

const NOW = Date.UTC(2027, 0, 20, 15);
const DAY = 86_400_000;
const row = (
  daysBack: number,
  app: TelemetryDailyRow['app'],
  event: string,
  count: number,
): TelemetryDailyRow => {
  const [category, action, type] = event.split('·') as [string, string, string?];
  const day = new Date(NOW - daysBack * DAY).toISOString().slice(0, 10);
  return { day, app, category, action, type: type ?? null, count };
};
const summarise = (...rows: TelemetryDailyRow[]) =>
  buildTelemetrySummary(NOW, 'all', TELEMETRY_SENDERS, rows);

// The split as the section reads it: beside its own tile's numbers.
function view(
  summary: ReturnType<typeof summarise>,
  split: TelemetrySplitKey,
  active: TelemetryWindowKey = 'today',
  scope: AudienceScope = TOTAL,
) {
  const { now, before } = scopeRow(compareApps(summary, active), scope);
  return splitView(summary, scope, split, active, { now: now[split], before: before[split] });
}
const figures = (v: ReturnType<typeof view>) => v.rows.map((r) => [r.title, r.now]);

const busy = summarise(
  row(0, 'livediagram.app', 'Session·SignedIn', 10),
  row(0, 'livediagram.app', 'Session·SignedInWith·Email', 4),
  row(0, 'livediagram.app', 'Session·SignedInWith·GitHub', 1),
  row(0, 'livediagram.app', 'Session·SignedInWith·AlreadySignedIn', 3),
  row(0, 'livediagram.app', 'Session·SignedInWith·Unknown', 1),
  row(0, 'liveplanner.app', 'Session·SignedIn', 2),
  row(0, 'liveplanner.app', 'Session·SignedInWith·Google', 2),
  row(3, 'liveplanner.app', 'Session·SignedIn', 5),
);

describe('a split', () => {
  it('lists every kind in its order and adds up to the total, with what has no kind Not Known', () => {
    const all = view(busy, 'signIns');
    expect(figures(all)).toEqual([
      ['Email', 4],
      ['Google', 2],
      ['GitHub', 1],
      ['Already Signed In', 3],
      // One counted as Unknown, one never counted by method.
      ['Not Known', 2],
    ]);
    expect(all.rows.reduce((n, r) => n + r.now, 0)).toBe(all.total.now);
    expect(all.rows[0]!.share).toBeCloseTo(4 / 12);
  });

  it('follows the app and the window, and has no Not Known row when all is known', () => {
    expect(figures(view(busy, 'signIns', 'today', 'liveplanner.app'))).toEqual([
      ['Email', 0],
      ['Google', 2],
      ['GitHub', 0],
      ['Already Signed In', 0],
    ]);
    expect(figures(view(busy, 'signIns', 'last7', 'liveplanner.app')).at(-1)).toEqual([
      'Not Known',
      5,
    ]);
  });

  it('has no Not Known row for the span before alone', () => {
    const summary = summarise(
      row(0, 'livediagram.app', 'Session·SignedUp', 2),
      row(0, 'livediagram.app', 'Session·SignedUpWith·Email', 2),
      row(1, 'livediagram.app', 'Session·SignedUp', 3),
    );
    expect(figures(view(summary, 'signUps')).map(([title]) => title)).not.toContain('Not Known');
  });

  it('is all Not Known before counting began, and with an answer from before the splits', () => {
    const before = summarise(row(0, 'livediagram.app', 'Participant·Created', 7));
    expect(figures(view(before, 'newVisitors'))).toEqual([
      ['Likely Real', 0],
      ['Likely Bots', 0],
      ['Not Known', 7],
    ]);
    delete before.audience!.splits;
    expect(figures(view(before, 'newVisitors')).at(-1)).toEqual(['Not Known', 7]);
    expect(splitSeries(before, TOTAL, 'newVisitors').at(-1)!.values.at(-1)).toBe(7);
  });

  it('compares a kind only with a span that was counted by kind', () => {
    const counted = (n: number) =>
      view(
        summarise(
          row(0, 'livediagram.app', 'Session·SignedUp', 4),
          row(0, 'livediagram.app', 'Session·SignedUpWith·Email', 4),
          row(1, 'livediagram.app', 'Session·SignedUp', 100),
          row(1, 'livediagram.app', 'Session·SignedUpWith·Email', n),
        ),
        'signUps',
      ).comparable;
    expect(counted(0)).toBe(false);
    expect(counted(50)).toBe(false);
    expect(counted(98)).toBe(true);
    expect(view(summarise(), 'signUps').comparable).toBe(true);
  });
});

describe('the daily split', () => {
  it('adds up to New Visitors every day', () => {
    const summary = summarise(
      row(2, 'livediagram.app', 'Participant·Created', 6),
      row(0, 'livediagram.app', 'Participant·Created', 5),
      row(0, 'livediagram.app', 'Participant·Judged·Real', 3),
      row(0, 'livediagram.app', 'Participant·Judged·Bot', 2),
    );
    const series = splitSeries(summary, TOTAL, 'newVisitors');
    expect(series.map((s) => [s.title, s.values.at(-3), s.values.at(-1)])).toEqual([
      ['Likely Real', 0, 3],
      ['Likely Bots', 0, 2],
      ['Not Known', 6, 0],
    ]);
    const today = splitSeries(summary, 'liveplanner.app', 'newVisitors');
    expect(today).toHaveLength(2);
  });
});

describe('when counting began', () => {
  const since = (...rows: TelemetryDailyRow[]) =>
    countingSince(summarise(...rows), ['signUps', 'signIns']);
  const old = row(9, 'livediagram.app', 'Session·SignedIn', 3);

  it('is the first counted day, over every app, while the days reach behind it', () => {
    expect(
      since(
        old,
        row(4, 'livesites.app', 'Session·SignedUpWith·Email', 1),
        row(2, 'livediagram.app', 'Session·SignedInWith·Email', 1),
      ),
    ).toBe(Date.UTC(2027, 0, 16));
  });

  it('says when nothing is counted yet, and nothing once every day is', () => {
    expect(since(old)).toBe('none');
    expect(since(old, row(9, 'livediagram.app', 'Session·SignedInWith·Email', 3))).toBeNull();
    expect(since()).toBeNull();
  });
});
