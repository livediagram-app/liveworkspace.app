import { describe, expect, it } from 'vitest';
import { DEFAULT_SCALE } from './reviews';
import { isBoard, isKeptPhoto, newDetails, readDetails, readName } from './person';

const good = (value: unknown) => {
  const read = readDetails(value);
  if (!read.ok) throw new Error(read.why);
  return read.details;
};
const why = (value: unknown) => {
  const read = readDetails(value);
  return read.ok ? null : read.why;
};

describe('a new person', () => {
  it('starts on fortnightly, nudged as usual, in gold, on the default scale', () => {
    expect(newDetails()).toEqual({
      title: '',
      team: '',
      relation: '',
      since: null,
      email: null,
      photo: null,
      rhythm: 'fortnightly',
      nudge: { mode: 'usual' },
      planned: null,
      actionsTo: null,
      scale: DEFAULT_SCALE,
      style: { colour: 'gold', backdrop: 'dots' },
    });
  });
  it('is named with anything typed, trimmed and cut to fit', () => {
    expect(readName('  Pri ')).toBe('Pri');
    expect(readName('x'.repeat(300))).toHaveLength(200);
    for (const none of ['', '   ', 7, null]) expect(readName(none)).toBeNull();
  });
});

describe('changing details', () => {
  it('reads only what was sent and drops what it does not know', () => {
    expect(good({ title: ' Engineer ', accountId: 'u1' })).toEqual({ title: 'Engineer' });
    expect(good({})).toEqual({});
  });
  it('takes every detail', () => {
    const all = {
      title: 'Engineer',
      team: 'Storefront',
      relation: 'Reports to you',
      since: '2025-03-01',
      email: 'ada@example.com',
      rhythm: 'weekly',
      nudge: { mode: 'days', days: 20 },
      planned: { date: '2027-01-14' },
      scale: ['No', 'Yes'],
      style: { colour: 'navy', backdrop: 'grid' },
    };
    expect(good(all)).toEqual(all);
    expect(good({ nudge: { mode: 'off', days: 4 } })).toEqual({ nudge: { mode: 'off' } });
    expect(good({ nudge: { mode: 'usual' } })).toEqual({ nudge: { mode: 'usual' } });
    // A day only: a time from an older client is left behind.
    expect(good({ planned: { date: '2027-01-14', time: '10:30' } }).planned).toEqual({
      date: '2027-01-14',
    });
    expect(good({ since: null, email: '', planned: null })).toEqual({
      since: null,
      email: null,
      planned: null,
    });
  });
  it('names the field that is wrong', () => {
    for (const nothing of [null, 'x', []]) expect(why(nothing)).toBe('details');
    expect(why({ title: 'x'.repeat(201) })).toBe('title');
    expect(why({ team: 4 })).toBe('team');
    expect(why({ since: '2025-02-30' })).toBe('since');
    for (const email of ['ada', 'a b@c.de', 'a@b.c\nBcc: x@y.z', 5, `${'a'.repeat(250)}@b.co`])
      expect(why({ email })).toBe('email');
    expect(why({ rhythm: 'daily' })).toBe('rhythm');
    for (const nudge of [null, { mode: 'x' }, { mode: 'days', days: 0 }, { mode: 'days' }])
      expect(why({ nudge })).toBe('nudge');
    expect(why({ nudge: { mode: 'days', days: 400 } })).toBe('nudge');
    expect(why({ planned: { date: 'soon' } })).toBe('planned');
    expect(why({ planned: 4 })).toBe('planned');
    expect(why({ scale: ['One'] })).toBe('scale');
    expect(why({ style: { colour: 'pink', backdrop: 'dots' } })).toBe('style');
  });
});

describe('where actions go, and a photo', () => {
  const board = { planId: 'p', board: 'b', column: 'To Do' };
  const read = (value: unknown) => {
    const found = readDetails(value);
    return found.ok ? found.details : found.why;
  };

  it('is a whole board, this file or the Inbox', () => {
    for (const actionsTo of [board, 'file', null])
      expect(read({ actionsTo })).toEqual({ actionsTo });
    expect(read({ actionsTo: { ...board, column: '' } })).toBe('actionsTo');
    expect(read({ actionsTo: 'inbox' })).toBe('actionsTo');
    expect([board, 'file' as const, null, undefined].map(isBoard)).toEqual([
      true,
      false,
      false,
      false,
    ]);
  });

  it('is an id from a gallery or a picture kept here, and never an address', () => {
    const kept = 'data:image/png;base64,AAAA';
    for (const photo of ['image_1', kept, null]) expect(read({ photo })).toEqual({ photo });
    for (const photo of ['https://example.com/a.png', 'data:text/html;base64,AAAA', 4])
      expect(read({ photo })).toBe('photo');
    expect([kept, 'image_1'].map(isKeptPhoto)).toEqual([true, false]);
  });

  it('may be planned for a day, or not at all', () => {
    for (const planned of [{ date: '2027-01-12' }, null])
      expect(read({ planned })).toEqual({ planned });
  });
});
