import { describe, expect, it } from 'vitest';
import {
  buildTelemetrySummary,
  TELEMETRY_SENDERS,
  type TelemetryDailyRow,
} from '@liveworkspace/telemetry';
import { methodsBegan, methodsComparable } from './methods-began';
import { methodsBeganNote, methodsCounted } from './methods-counted';
import { isRetiredSignInMethod } from './retired-sign-in-methods';
import { TEST_APPS } from './test-apps';

const NOW = Date.UTC(2027, 0, 20, 15);
const DAY = 86_400_000;
const dayStart = (daysBack: number) => Date.UTC(2027, 0, 20) - daysBack * DAY;
const row = (daysBack: number, action: string, count = 1): TelemetryDailyRow => {
  const day = new Date(NOW - daysBack * DAY).toISOString().slice(0, 10);
  const [name = '', type] = action.split('·');
  return {
    day,
    app: 'livediagram.app',
    category: 'Session',
    action: name,
    type: type ?? null,
    count,
  };
};
const summarise = (...rows: TelemetryDailyRow[]) =>
  buildTelemetrySummary(NOW, 'all', TELEMETRY_SENDERS, rows);
const created = (daysBack: number) => row(daysBack, 'AccountCreated·Email');
const old = (daysBack: number) => row(daysBack, 'SignedInWith·AlreadySignedIn');
const other: TelemetryDailyRow = { ...row(20, 'Created'), category: 'Document' };

describe('when the methods began to be counted', () => {
  it('is the first day with one, when a day was counted the old way before it or on it', () => {
    expect(methodsBegan(summarise(old(6), created(4), row(2, 'AccountSignedIn·GitHub')))).toBe(
      dayStart(4),
    );
    expect(methodsBegan(summarise(old(4), created(4)))).toBe(dayStart(4));
  });

  it('is the first day with one, when many arrivals before it had no method', () => {
    expect(methodsBegan(summarise(row(9, 'SignedIn', 6), row(8, 'SignedUp', 4), created(4)))).toBe(
      dayStart(4),
    );
  });

  it('is nothing to say once the days are past it: a few arrivals with no method are second apps', () => {
    expect(methodsBegan(summarise(row(29, 'SignedIn', 9), created(27)))).toBeNull();
    expect(methodsBegan(summarise(other))).toBeNull();
    expect(methodsBegan({ ...summarise(), daily: undefined })).toBeNull();
  });

  it('is none while people arrive and nothing is counted this way', () => {
    expect(methodsBegan(summarise(row(1, 'SignedIn')))).toBe('none');
    expect(methodsBegan(summarise(old(1)))).toBe('none');
  });

  it('is said in a line, or not at all', () => {
    expect(methodsBeganNote(null)).toBeNull();
    expect(methodsBeganNote('none')).toBe('Nothing has been counted this way yet.');
    expect(methodsBeganNote(dayStart(4))).toMatch(
      /^Counted this way since (16 Jan|Jan 16), so earlier days have none\.$/,
    );
  });
});

describe('a change against the span before', () => {
  const comparable = (...rows: TelemetryDailyRow[]) =>
    methodsCounted(summarise(...rows)).comparable;

  it('waits until the whole of that span was counted this way', () => {
    // Yesterday was the first day, so only part of it was counted.
    expect(comparable(old(5), created(1))).toEqual({ today: false, last7: false, last30: false });
    expect(comparable(old(5), created(2))).toEqual({ today: true, last7: false, last30: false });
    expect(comparable(old(20), created(14))).toEqual({ today: true, last7: true, last30: false });
    expect(comparable(old(1))).toEqual({ today: false, last7: false, last30: false });
  });

  it('reads the 30 days behind the last 30 for the longest window', () => {
    expect(comparable(old(40), created(39), created(1)).last30).toBe(false);
    expect(comparable(created(40), created(1), other).last30).toBe(true);
    expect(comparable(row(40, 'SignedIn', 50), created(1)).last30).toBe(false);
    expect(comparable().last30).toBe(true);
    expect(methodsComparable({ ...summarise(), previousWindows: undefined }, 'last30', null)).toBe(
      true,
    );
  });
});

describe('the count it took over from', () => {
  it('is retired in every app, and the new one and the tiles are not', () => {
    expect(isRetiredSignInMethod('Participant', 'SignedInWith')).toBe(false);
    for (const { config } of TEST_APPS) {
      for (const action of ['SignedUpWith', 'SignedInWith'])
        expect(config.isRetired('Session', action, 'AlreadySignedIn')).toBe(true);
      for (const action of ['SignedUp', 'SignedIn', 'AccountCreated', 'AccountSignedIn'])
        expect(config.isRetired('Session', action, null)).toBe(false);
    }
  });

  it('is explained nowhere: each app’s sentences are for the new count', () => {
    for (const { name, config } of TEST_APPS) {
      const made = config.explain('Session', 'AccountCreated', 'Google');
      const back = config.explain('Session', 'AccountSignedIn', 'Email');
      expect(made).toContain(`liveworkspace account from ${name}`);
      expect(back).toContain(`from ${name}`);
      expect(made + back).not.toMatch(/already signed in to liveworkspace|AlreadySignedIn/i);
    }
  });
});
