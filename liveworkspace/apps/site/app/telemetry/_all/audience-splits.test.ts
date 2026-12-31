import { describe, expect, it } from 'vitest';
import {
  buildTelemetrySummary,
  TELEMETRY_SENDERS,
  type TelemetryDailyRow,
  type TelemetryWindowKey,
} from '@liveworkspace/telemetry';
import { compareApps, scopeRow, TOTAL, type AudienceScope } from './apps-compared';
import {
  methodView,
  onPlatform,
  visitorSeries,
  visitorsSince,
  visitorView,
  type MethodSplit,
} from './audience-splits';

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

const methods = (
  summary: ReturnType<typeof summarise>,
  split: MethodSplit,
  active: TelemetryWindowKey = 'today',
  scope: AudienceScope = TOTAL,
) => methodView(summary, scope, split, active, true);
// New visitors as the section reads them: beside the tile's own numbers.
function visitors(summary: ReturnType<typeof summarise>, active: TelemetryWindowKey = 'today') {
  const { now, before } = scopeRow(compareApps(summary, active), TOTAL);
  return visitorView(summary, TOTAL, active, { now: now.newVisitors, before: before.newVisitors });
}
const figures = (v: ReturnType<typeof visitorView>) => v.rows.map((r) => [r.title, r.now, r.share]);

const busy = summarise(
  // The tiles' own events, which the methods take nothing from.
  row(0, 'livediagram.app', 'Session·SignedIn', 40),
  row(0, 'livediagram.app', 'Session·AccountSignedIn·Email', 4),
  row(0, 'livediagram.app', 'Session·AccountSignedIn·GitHub', 1),
  row(0, 'livediagram.app', 'Session·AccountSignedIn·Unknown', 2),
  row(0, 'liveplanner.app', 'Session·AccountSignedIn·Google', 2),
  row(0, 'liveworkspace.app', 'Session·AccountSignedIn·Google', 1),
  row(3, 'liveplanner.app', 'Session·AccountSignedIn·Email', 5),
  // Counted the old way: in nothing.
  row(0, 'liveplanner.app', 'Session·SignedInWith·AlreadySignedIn', 9),
  row(0, 'liveplanner.app', 'Session·SignedInWith·Google', 9),
);

describe('the methods', () => {
  it('have a total of their own, every sender added up, and shares of the known ones alone', () => {
    const all = methods(busy, 'signIns');
    expect(figures(all)).toEqual([
      ['Email', 4, 4 / 8],
      ['Google', 3, 3 / 8],
      ['GitHub', 1, 1 / 8],
      ['Not Known', 2, null],
    ]);
    expect(all.total).toEqual({ now: 10, before: 0, share: 1 });
    expect(onPlatform(busy, 'signIns', 'today')).toBe(1);
    expect(onPlatform(busy, 'signUps', 'today')).toBe(0);
  });

  it('follow the app and the window, with no Not Known row when all is known', () => {
    expect(figures(methods(busy, 'signIns', 'today', 'liveplanner.app'))).toEqual([
      ['Email', 0, 0],
      ['Google', 2, 1],
      ['GitHub', 0, 0],
    ]);
    expect(methods(busy, 'signIns', 'last7', 'liveplanner.app').total.now).toBe(7);
  });

  it('have no shares with none known, and are empty with an answer from before the splits', () => {
    const lost = summarise(row(0, 'livediagram.app', 'Session·AccountCreated·Unknown', 1));
    expect(methods(lost, 'signUps').total).toEqual({ now: 1, before: 0, share: null });
    expect(figures(methods(lost, 'signUps')).map(([, , share]) => share)).toEqual([
      null,
      null,
      null,
      null,
    ]);
    delete lost.audience!.splits;
    expect(methods(lost, 'signUps').total.now).toBe(0);
    expect(onPlatform(lost, 'signUps', 'today')).toBe(0);
  });

  it('compare neither a method nor the total with a span from before the count', () => {
    const view = methodView(busy, TOTAL, 'signIns', 'today', false);
    expect([view.comparable, view.totalComparable]).toEqual([false, false]);
  });
});

describe('new visitors, real or bot', () => {
  it('add up to the tile, all Not Known before counting began and with an older answer', () => {
    const before = summarise(row(0, 'livediagram.app', 'Participant·Created', 7));
    expect(figures(visitors(before))).toEqual([
      ['Likely Real', 0, 0],
      ['Likely Bots', 0, 0],
      ['Not Known', 7, 1],
    ]);
    delete before.audience!.splits;
    expect(figures(visitors(before)).at(-1)).toEqual(['Not Known', 7, 1]);
    expect(visitorSeries(before, TOTAL).at(-1)!.values.at(-1)).toBe(7);
  });

  it('has no Not Known row for the span before alone', () => {
    const summary = summarise(
      row(0, 'livediagram.app', 'Participant·Created', 2),
      row(0, 'livediagram.app', 'Participant·Judged·Real', 2),
      row(1, 'livediagram.app', 'Participant·Created', 3),
    );
    expect(figures(visitors(summary)).map(([title]) => title)).toEqual([
      'Likely Real',
      'Likely Bots',
    ]);
  });

  it('compares a kind only with a span that was counted by kind', () => {
    const counted = (n: number) =>
      visitors(
        summarise(
          row(0, 'livediagram.app', 'Participant·Created', 4),
          row(0, 'livediagram.app', 'Participant·Judged·Real', 4),
          row(1, 'livediagram.app', 'Participant·Created', 100),
          row(1, 'livediagram.app', 'Participant·Judged·Real', n),
        ),
      ).comparable;
    expect(counted(0)).toBe(false);
    expect(counted(50)).toBe(false);
    expect(counted(98)).toBe(true);
    expect(visitors(summarise()).comparable).toBe(true);
  });

  it('adds up to New Visitors every day', () => {
    const summary = summarise(
      row(2, 'livediagram.app', 'Participant·Created', 6),
      row(0, 'livediagram.app', 'Participant·Created', 5),
      row(0, 'livediagram.app', 'Participant·Judged·Real', 3),
      row(0, 'livediagram.app', 'Participant·Judged·Bot', 2),
    );
    expect(
      visitorSeries(summary, TOTAL).map((s) => [s.title, s.values.at(-3), s.values.at(-1)]),
    ).toEqual([
      ['Likely Real', 0, 3],
      ['Likely Bots', 0, 2],
      ['Not Known', 6, 0],
    ]);
    expect(visitorSeries(summary, 'liveplanner.app')).toHaveLength(2);
  });

  it('say when judging began, while the days reach behind it', () => {
    const old = row(9, 'livediagram.app', 'Participant·Created', 3);
    const judged = (back: number) => row(back, 'livesites.app', 'Participant·Judged·Real', 1);
    expect(visitorsSince(summarise(old, judged(2), judged(4)))).toBe(Date.UTC(2027, 0, 16));
    expect(visitorsSince(summarise(old))).toBe('none');
    expect(visitorsSince(summarise(old, judged(9)))).toBeNull();
    expect(visitorsSince(summarise())).toBeNull();
  });
});
