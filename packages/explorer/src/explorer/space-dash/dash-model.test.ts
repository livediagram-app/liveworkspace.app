// What a space's Dashboard works out from its reads (dash-model.ts): counts and bytes in words, the most used pictures,
// the storage split, who is doing what, and when, each run once per change of its inputs and linear in them.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import type { TeamMember } from '../../data/teams';
import type { GalleryImage, GalleryUsage } from '../../library/types';
import { DAY_MONTH } from '@liveworkspace/ui/date-format';
import {
  agoWords,
  bytesWords,
  countWords,
  editorName,
  EDITING_NOW_MS,
  peopleRows,
  storageSplit,
  topImages,
  whenWords,
  trashLine,
} from './dash-model';

const image = (id: string, over: Partial<GalleryImage> = {}): GalleryImage => ({
  id,
  byteSize: 1024,
  width: 1,
  height: 1,
  ...over,
});
const usage = (uses: Record<string, string[]>): GalleryUsage => ({
  uses: Object.fromEntries(
    Object.entries(uses).map(([id, items]) => [id, items.map((i) => ({ id: i, title: i }))]),
  ),
  unchecked: new Set(),
});
const member = (id: string, over: Partial<TeamMember> = {}): TeamMember => ({
  id,
  userId: `user_${id}`,
  email: `${id}@x.test`,
  name: id.toUpperCase(),
  role: 'member',
  status: 'joined',
  ...over,
});

describe('words', () => {
  it('writes counts with a plus past the cap, and bytes as storage is written', () => {
    expect(countWords({ count: 214, more: false })).toBe('214');
    expect(countWords({ count: 999, more: true })).toBe('999+');
    expect(bytesWords(12)).toBe('12 B');
    expect(bytesWords(1500)).toBe('1.5 KB');
    expect(bytesWords(500_000_000)).toBe('500 MB');
    expect(bytesWords(3.2e9)).toBe('3.2 GB');
    expect(bytesWords(640_000)).toBe('640 KB');
    expect(bytesWords(-5)).toBe('0 B');
  });

  it('names an editor by the team, by the index, as an agent for its person, or as you', () => {
    const members = new Map([['user_ada', 'Ada Kowal']]);
    expect(editorName({ id: 'user_ada', name: null }, 'user_me', members)).toBe('Ada Kowal');
    expect(editorName({ id: 'user_x', name: 'Xi' }, 'user_me', members)).toBe('Xi');
    expect(editorName({ id: 'user_me', name: null }, 'user_me', members)).toBe('You');
    expect(
      editorName({ id: 'user_me', name: null, agent: 'Claude Code' }, 'user_me', members),
    ).toBe('Claude Code for you');
    expect(editorName({ id: 'user_ada', name: null, agent: 'Claude Code' }, null, members)).toBe(
      'Claude Code for Ada Kowal',
    );
    expect(editorName({ id: null, name: null }, 'user_me', members)).toBeNull();
    expect(editorName(null, 'user_me', members)).toBeNull();
  });
});

describe('when', () => {
  const NOW = new Date(2026, 11, 10, 15, 0).getTime();
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  it('says how long ago, short, and the day once it was another', () => {
    expect(agoWords(NOW - 20_000, NOW)).toBe('just now');
    expect(agoWords(NOW - 12 * 60_000, NOW)).toBe('12 min ago');
    expect(agoWords(NOW - 3 * 3_600_000, NOW)).toBe('3 hr ago');
    expect(agoWords(new Date(2026, 11, 9, 23, 0).getTime(), NOW)).toBe('Yesterday');
    expect(agoWords(new Date(2026, 11, 7, 12, 0).getTime(), NOW)).toMatch(/^\p{L}+\.?$/u);
    expect(agoWords(new Date(2026, 10, 3, 12, 0).getTime(), NOW)).toMatch(/3/);
  });

  it('writes Activity’s time as the clock today, and as the day before that', () => {
    expect(whenWords(new Date(2026, 11, 10, 9, 5).getTime(), NOW)).toMatch(/9.05|09.05/);
    expect(whenWords(new Date(2026, 11, 9, 9, 5).getTime(), NOW)).toBe('Yesterday');
  });
});

describe('Most Used Images', () => {
  it('ranks the pictures nothing leaves out by how many items place them, and counts those items', () => {
    const { top, items } = topImages(
      [
        image('a', { createdAt: 1 }),
        image('b', { createdAt: 2 }),
        image('c', { createdAt: 3 }),
        image('unused'),
      ],
      usage({ a: ['x'], b: ['x', 'y'], c: ['z'] }),
    );
    expect(top.map((t) => [t.image.id, t.uses])).toEqual([
      ['b', 2],
      ['c', 1],
      ['a', 1],
    ]);
    expect(items).toBe(3);
  });

  it('keeps to six, in linear time over a large gallery', () => {
    const images = Array.from({ length: 20_000 }, (_, i) => image(`i${i}`));
    const uses = usage(Object.fromEntries(images.map((im, i) => [im.id, [`d${i % 97}`]])));
    let top: ReturnType<typeof topImages> | null = null;
    expect(cpuMsOf(() => (top = topImages(images, uses)))).toBeLessThan(cpuBudgetMs(400));
    expect(top!.top).toHaveLength(6);
  });
});

describe('Image Storage', () => {
  it('splits the bytes by format, from the type or the name, the rest as Other', () => {
    const split = storageSplit([
      image('a', { contentType: 'image/png', byteSize: 300 }),
      image('b', { name: 'photo.JPG', byteSize: 200 }),
      image('c', { contentType: 'image/svg+xml', byteSize: 50 }),
      image('d', { contentType: 'image/avif', byteSize: 25 }),
    ]);
    expect(split.total).toBe(575);
    expect(split.count).toBe(4);
    expect(split.parts).toEqual([
      { format: 'PNG', bytes: 300 },
      { format: 'JPEG', bytes: 200 },
      { format: 'SVG', bytes: 50 },
      { format: 'Other', bytes: 25 },
    ]);
  });
});

describe('People', () => {
  it('puts those editing now first, then the most recently active, then the rest by name; joined only', () => {
    const now = 10_000_000;
    const rows = peopleRows(
      [
        member('zed'),
        member('amy'),
        member('bob'),
        member('kai', { status: 'invited', userId: null }),
        member('cal'),
      ],
      [
        { at: now - 60 * 60_000, editorId: 'user_bob', title: 'Spec' },
        { at: now - 60_000, editorId: 'user_cal', title: 'Roadmap' },
        { at: now - 2 * 60 * 60_000, editorId: 'user_cal', title: 'Older' },
        { at: now, editorId: null, title: 'An agent’s' },
      ],
      now,
    );
    expect(rows.map((r) => [r.member.id, r.editing, r.last?.title ?? null])).toEqual([
      ['cal', true, 'Roadmap'],
      ['bob', false, 'Spec'],
      ['amy', false, null],
      ['zed', false, null],
    ]);
    // Editing now is within the window and no longer.
    const edge = peopleRows(
      [member('amy')],
      [{ at: 0, editorId: 'user_amy', title: 't' }],
      EDITING_NOW_MS,
    );
    expect(edge[0]!.editing).toBe(false);
  });
});

describe('the Trash stat’s line (Work Tracker 1687)', () => {
  const T = Date.UTC(2026, 11, 10, 15, 0);
  const D = 24 * 60 * 60 * 1000;
  const trash = (over: Partial<Parameters<typeof trashLine>[0]> = {}) => ({
    count: { count: 3, more: false },
    soon: 0,
    soonBy: null,
    nextAt: T + 5 * D,
    items: [],
    ...over,
  });

  it('says how long the Trash keeps things when it is empty, by this page’s count too', () => {
    expect(
      trashLine(trash({ count: { count: 0, more: false }, nextAt: null }), null, T, 7),
    ).toEqual({ words: 'Kept for 7 days', soon: false });
    // The last one just restored here: empty at once.
    expect(trashLine(trash(), 0, T, 30)).toEqual({ words: 'Kept for 30 days', soon: false });
  });

  it('says the first due at the next clean-up, then those leaving soon, then the next date', () => {
    const due = trash({
      nextAt: T - 1,
      items: [
        { trashedAt: T - 30 * D, purgeAt: T - 1 },
        { trashedAt: T - 31 * D, purgeAt: null },
        { trashedAt: T - D, purgeAt: T + 29 * D },
      ],
    });
    expect(trashLine(due, null, T, 30)).toEqual({ words: '2 go at the next clean-up', soon: true });
    expect(
      trashLine(
        trash({ nextAt: T - 1, items: [{ trashedAt: T - 30 * D, purgeAt: T - 1 }] }),
        null,
        T,
        30,
      ),
    ).toEqual({ words: '1 goes at the next clean-up', soon: true });
    expect(trashLine(trash({ soon: 2, soonBy: T + 2 * D, nextAt: T + D }), null, T, 30)).toEqual({
      words: `2 leaving by ${DAY_MONTH.format(T + 2 * D)}`,
      soon: true,
    });
    expect(trashLine(trash(), null, T, 30)).toEqual({
      words: `Next goes on ${DAY_MONTH.format(T + 5 * D)}`,
      soon: false,
    });
  });
});
