// A timed change's card in words, and what is up on a day (docs/specs/040-publishing/timed-changes.md "What people
// see"), with the clock, the zone and the reader's language pinned.
import { describe, expect, it } from 'vitest';
import type { TimedChange } from '@livesites/api-schema/publish';
import { cardWords, nextTurn, roundsNear, upAt } from './timed-words';

const utc = (iso: string) => Date.parse(iso);
const NOW = utc('2026-12-20T10:00:00Z');
const change = (over: Partial<TimedChange> = {}): TimedChange => ({
  rule: 'r1',
  name: 'Closed for the Holidays',
  by: 'Maya Baker',
  state: 'coming',
  from: utc('2026-12-17T09:00:00Z'),
  until: utc('2027-01-02T07:00:00Z'),
  next: null,
  yearly: false,
  timeZone: 'Europe/London',
  parts: [
    { key: 'notice', kind: 'notice', notice: { words: 'We’re closed.' } },
    {
      key: 'a',
      kind: 'text',
      name: 'Words · Tuesday to Sunday',
      now: 'Closed',
      was: 'Tuesday to Sunday',
    },
  ],
  ...over,
});
const say = (over: Partial<TimedChange>) => cardWords(change(over), NOW, 'en-GB');

describe('the card', () => {
  it('says every state, in words and with its own presses', () => {
    expect(say({ yearly: true })).toMatchObject({
      title: 'Goes up Thursday 17 December at 09:00',
      line: 'Comes down Saturday 2 January at 07:00. Every year.',
      acts: ['preview', 'turnOff'],
    });
    expect(say({ state: 'showing' })).toMatchObject({
      title: 'Showing now, until 2 January at 07:00',
      line: 'Only the notice and “Tuesday to Sunday” changed.',
      acts: ['preview', 'down'],
    });
    expect(
      say({
        state: 'down',
        downAt: utc('2027-01-02T07:00:00Z'),
        next: utc('2027-12-17T09:00:00Z'),
      }),
    ).toMatchObject({
      title: 'Came down on 2 January at 07:00',
      line: 'Your page is as you left it. Next: 17 December 2027.',
    });
    expect(say({ check: true })).toMatchObject({
      title: 'Goes up again on 17 December. Still right?',
      acts: ['right', 'changeWords'],
    });
    expect(say({ state: 'showing', lateMs: 40 * 60_000, upAt: NOW - 60_000 }).title).toBe(
      'Went up 40 minutes late, at 09:59',
    );
    expect(
      say({
        state: 'trying',
        tries: 2,
        tryAt: utc('2026-12-20T10:20:00Z'),
        reason: 'Publishing failed',
      }),
    ).toMatchObject({ title: 'Not up yet. Trying again at 10:20', acts: ['try', 'turnOff'] });
    expect(say({ state: 'missed', reason: 'It failed', canPutUp: true }).acts).toEqual(['up']);
    expect(say({ state: 'missed' }).acts).not.toContain('up');
    expect(say({ state: 'stuck' })).toMatchObject({ tone: 'error', acts: ['down'] });
    const lost = change().parts.map((p, i) => (i === 1 ? { ...p, gone: true as const } : p));
    expect(say({ state: 'showing', parts: lost })).toMatchObject({
      title: '“Tuesday to Sunday” was deleted',
      acts: ['pick', 'down'],
    });
    expect(say({ state: 'gone' }).acts).toEqual(['pick']);
    expect(say({ state: 'waiting', waits: 'not_live' })).toMatchObject({
      line: 'It goes up with the site if that is before 2 January.',
      acts: ['publish'],
    });
    expect(say({ state: 'waiting', waits: 'no_copy' }).line).toBe(
      'Publish once first, so this can go live by itself.',
    );
    expect(say({ overlaps: [{ rule: 'r2', name: 'Winter Hours' }] })).toMatchObject({
      line: expect.stringContaining('“Winter Hours” changes the same thing too.'),
      acts: ['preview', 'turnOff', 'both'],
    });
  });

  it('is in the site’s zone, and the reader’s own way of writing a date', () => {
    expect(cardWords(change({ timeZone: 'America/New_York' }), NOW, 'en-US').title).toBe(
      'Goes up Thursday, December 17 at 4:00 AM',
    );
  });
});

describe('a day', () => {
  const at = (iso: string) => upAt([change({ yearly: true })], utc(iso)).length;
  it('shows what is up then, this year and the next ones', () => {
    expect(at('2026-12-17T08:59:00Z')).toBe(0);
    expect(at('2026-12-17T09:00:00Z')).toBe(1);
    expect(at('2027-01-02T07:00:00Z')).toBe(0);
    expect(at('2029-12-25T12:00:00Z')).toBe(1);
    expect(at('2025-12-25T12:00:00Z')).toBe(0);
    expect(roundsNear(change(), NOW)).toHaveLength(1);
  });

  it('orders two by when they went up, and leaves out one taken down', () => {
    const late = change({ rule: 'r2', from: utc('2026-12-19T09:00:00Z') });
    expect(upAt([late, change()], NOW).map((c) => c.rule)).toEqual(['r1', 'r2']);
    const down = change({ state: 'down', downAt: utc('2026-12-18T09:00:00Z') });
    expect(upAt([down], NOW)).toEqual([]);
    expect(upAt([change({ state: 'missed' })], NOW)).toEqual([]);
  });

  it('finds the next turn either way', () => {
    expect(nextTurn([change()], NOW)).toBe(utc('2027-01-02T07:00:00Z'));
    expect(nextTurn([change()], NOW, true)).toBe(utc('2026-12-17T09:00:00Z'));
    expect(nextTurn([change()], utc('2027-02-01T00:00:00Z'))).toBeNull();
    // Standing just past a turn, as a jump leaves it, back goes on to the one before.
    expect(nextTurn([change()], utc('2027-01-02T07:01:00Z'), true)).toBe(
      utc('2026-12-17T09:00:00Z'),
    );
  });
});
