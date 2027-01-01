// On a Date, every year (liveworkspace/docs/specs/018-automations/automations.md "Triggers every app has"): across the
// year's end, 29 February, and the nights the clocks change. Every moment is pinned.
import { describe, expect, it } from 'vitest';
import { dateSpans, firesOn, latestMissed, nextMoment } from './schedule';
import { onDateTrigger, onDateWords, DATE_END_DATA } from './item/on-date';
import type { AutomationOnDate } from './types';
import { readOnDate } from './validate-scheduled';

const utc = (iso: string) => Date.parse(iso);
const LONDON = 'Europe/London';
const christmas: AutomationOnDate = {
  kind: 'on_date',
  on: '2026-12-17',
  at: '09:00',
  until: { on: '2027-01-02', at: '07:00' },
  yearly: true,
};

describe('every year', () => {
  it('goes from one end to the next start, across the year’s end', () => {
    const starts: string[] = [];
    let at = utc('2026-06-01T00:00:00Z');
    for (let i = 0; i < 5; i += 1) {
      at = nextMoment(christmas, LONDON, at)!;
      starts.push(new Date(at).toISOString());
    }
    expect(starts).toEqual([
      '2026-12-17T09:00:00.000Z',
      '2027-01-02T07:00:00.000Z',
      '2027-12-17T09:00:00.000Z',
      '2028-01-02T07:00:00.000Z',
      '2028-12-17T09:00:00.000Z',
    ]);
  });

  it('never comes before its first', () => {
    expect(nextMoment(christmas, LONDON, utc('2020-01-01T00:00:00Z'))).toBe(
      utc('2026-12-17T09:00:00Z'),
    );
    expect(firesOn(christmas, '2025-12-17')).toBe(false);
    expect(firesOn(christmas, '2026-01-02')).toBe(false);
    expect(firesOn(christmas, '2031-12-17')).toBe(true);
    expect(firesOn(christmas, '2031-01-02')).toBe(true);
  });

  it('runs on 28 February in a year with no 29th', () => {
    const leap: AutomationOnDate = { kind: 'on_date', on: '2028-02-29', at: '09:00', yearly: true };
    const days = [2028, 2029, 2030, 2031, 2032].map((y) =>
      new Date(nextMoment(leap, 'UTC', Date.UTC(y, 0, 15))!).toISOString().slice(0, 10),
    );
    expect(days).toEqual(['2028-02-29', '2029-02-28', '2030-02-28', '2031-02-28', '2032-02-29']);
    // Both ends on the 28th: the end keeps its day after the start.
    const pair: AutomationOnDate = {
      ...leap,
      on: '2028-02-28',
      until: { on: '2028-02-29', at: '09:00' },
    };
    for (const s of dateSpans(pair, 'UTC', Date.UTC(2029, 5, 1)))
      expect(s.end!).toBeGreaterThan(s.start);
  });

  it('keeps its own clock as the clocks change, and a skipped time runs at the next that is', () => {
    const night: AutomationOnDate = {
      kind: 'on_date',
      on: '2026-03-29',
      at: '01:30',
      yearly: true,
    };
    // 29 March 2026: 01:30 does not exist in London.
    expect(nextMoment(night, LONDON, utc('2026-01-01T00:00:00Z'))).toBe(
      utc('2026-03-29T01:00:00Z'),
    );
    // 2027's is an ordinary summer night (the clocks change on the 28th).
    expect(nextMoment(night, LONDON, utc('2027-01-01T00:00:00Z'))).toBe(
      utc('2027-03-29T00:30:00Z'),
    );
  });

  it('runs a missed one within a day, and only the latest', () => {
    expect(latestMissed(christmas, LONDON, 0, utc('2028-01-02T08:00:00Z'))).toBe(
      utc('2028-01-02T07:00:00Z'),
    );
    expect(latestMissed(christmas, LONDON, 0, utc('2028-01-04T08:00:00Z'))).toBeNull();
  });

  it('says the end’s moment is the end, each year', () => {
    const def = onDateTrigger(true);
    const data = (iso: string) => def.momentData!(christmas, utc(iso), LONDON);
    expect(data('2029-01-02T07:00:00Z')).toEqual({ [DATE_END_DATA]: true });
    expect(data('2028-12-17T09:00:00Z')).toEqual({});
  });

  it('reads as every year', () => {
    expect(onDateWords(christmas)).toBe('On 17 Dec Every Year at 9:00 until 2 Jan at 7:00');
  });
});

describe('the check', () => {
  const read = (over: object, ends = true) => readOnDate({ ...christmas, ...over }, ends);
  it('keeps yearly where there is no end too, and drops false', () => {
    expect(readOnDate({ on: '2026-12-17', at: '09:00', yearly: true }, false)).toEqual({
      kind: 'on_date',
      on: '2026-12-17',
      at: '09:00',
      yearly: true,
    });
    expect(read({ yearly: false })).not.toHaveProperty('yearly');
  });
  it('refuses a time round that runs into the next, and anything but true or false', () => {
    expect(() => read({ until: { on: '2027-12-17', at: '09:00' } })).toThrow(/less than a year/);
    expect(() => read({ until: { on: '2027-12-17', at: '08:45' } })).not.toThrow();
    expect(() => read({ yearly: 'yes' })).toThrow(/true or false/);
  });
});
