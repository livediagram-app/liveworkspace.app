import { describe, expect, it } from 'vitest';
import { buildTelemetrySummary, type TelemetryDailyRow } from './summary';

const NOW = Date.UTC(2027, 0, 20, 12);
const APPS = ['livediagram.app', 'liveplanner.app'] as const;
const row = (
  day: string,
  action: string,
  type: string | null,
  count: number,
  app: TelemetryDailyRow['app'] = 'livediagram.app',
): TelemetryDailyRow => ({
  day,
  app,
  category: action === 'Judged' || action === 'Created' ? 'Participant' : 'Session',
  action,
  type,
  count,
});
const summarise = (rows: TelemetryDailyRow[]) =>
  buildTelemetrySummary(NOW, 'all', APPS, rows).audience!;

describe('the audience numbers split into kinds', () => {
  it('counts each kind per app, window and day, and leaves the totals alone', () => {
    const totals = [row('2027-01-20', 'SignedUp', null, 3), row('2027-01-20', 'Created', null, 9)];
    const { splits, ...before } = summarise(totals);
    expect(splits!.daily).toEqual({});
    const after = summarise([
      ...totals,
      row('2027-01-20', 'AccountCreated', 'Google', 2),
      row('2027-01-20', 'AccountCreated', 'Email', 1),
      row('2027-01-20', 'Judged', 'Real', 6),
      row('2027-01-20', 'Judged', 'Bot', 3),
      row('2027-01-19', 'AccountSignedIn', 'Unknown', 4, 'liveplanner.app'),
    ]);
    const { splits: kinds, ...totalsAfter } = after;
    expect(totalsAfter).toEqual(before);
    expect(kinds!.windows.today).toEqual({
      'livediagram.app': { signUps: { Google: 2, Email: 1 }, newVisitors: { Real: 6, Bot: 3 } },
    });
    expect(kinds!.windows.last7['liveplanner.app']).toEqual({ signIns: { Unknown: 4 } });
    expect(kinds!.previousWindows.today['liveplanner.app']).toEqual({
      signIns: { Unknown: 4 },
    });
    expect(kinds!.daily['livediagram.app']!.newVisitors!.Bot).toHaveLength(30);
    expect(kinds!.daily['livediagram.app']!.newVisitors!.Bot!.at(-1)).toBe(3);
  });

  it('reads the span before the series for the longest window', () => {
    const { splits } = summarise([row('2026-12-10', 'AccountSignedIn', 'GitHub', 5)]);
    expect(splits!.previousWindows.last30['livediagram.app']).toEqual({ signIns: { GitHub: 5 } });
    expect(splits!.daily).toEqual({});
  });

  it('takes a kind it does not know as Not Known, and skips a name that is no app', () => {
    const { splits } = summarise([
      row('2027-01-20', 'AccountSignedIn', '__proto__', 1),
      row('2027-01-20', 'AccountSignedIn', null, 1),
      row('2027-01-20', 'AccountSignedIn', 'Email', 7, '__proto__' as never),
    ]);
    expect(splits!.windows.today).toEqual({ 'livediagram.app': { signIns: { Unknown: 2 } } });
    expect(({} as Record<string, unknown>).signIns).toBeUndefined();
  });

  it('counts the methods in liveworkspace.app’s name, and never the events counted the old way', () => {
    const { splits } = summarise([
      row('2027-01-20', 'AccountCreated', 'Google', 2, 'liveworkspace.app'),
      row('2027-01-20', 'SignedUpWith', 'Google', 5),
      row('2027-01-20', 'SignedInWith', 'AlreadySignedIn', 9),
    ]);
    expect(splits!.windows.today).toEqual({ 'liveworkspace.app': { signUps: { Google: 2 } } });
  });
});
