import { describe, expect, it } from 'vitest';
import type { ForYouResponse } from '@liveknowledge/api-schema';
import {
  askedLine,
  countLabel,
  dueLine,
  forYouModel,
  nextReviewLine,
  peopleLine,
  watchedLine,
  type ForYouInput,
} from './for-you';

// docs/specs/030-knowledgebase/sidebar-views.md "For You": its groups and their order, who sees what, the count,
// snoozes, and the words each row says.
const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 9, 12);
const ME = 'user_me';
const page = (id: string, name: string, knowledge?: unknown) => ({ id, name, knowledge });
const EMPTY: ForYouResponse = { reading: [], watching: [], suggestions: [], questions: [] };

function input(over: Partial<ForYouInput> = {}): ForYouInput {
  return {
    pages: [],
    fieldsOf: (p) => (p as { knowledge?: unknown }).knowledge,
    every: 90,
    now: NOW,
    self: ME,
    caller: { account: ME, role: 'edit', agent: null },
    verifies: true,
    server: EMPTY,
    recent: [],
    activeId: null,
    snoozed: {},
    watchSeenAt: 0,
    nameOf: (id) => (id === 'user_sam' ? 'Sam' : undefined),
    ...over,
  };
}

const pending = (by = 'user_sam', at = NOW - DAY) => ({
  approval: { state: 'pending', requestedBy: by, requestedAt: at },
});

describe('forYouModel', () => {
  it('orders the groups, counts what waits and never Watching or Jump Back In', () => {
    const pages = [
      page('a', 'Expenses', pending()),
      page('b', 'On-call', { owner: ME, verifiedAt: NOW - 100 * DAY, verifiedBy: ME }),
      page('c', 'Holidays'),
      page('d', 'Deploys'),
    ];
    const model = forYouModel(
      input({
        pages,
        server: {
          reading: [
            { tab: 'c', title: 'Holidays', askedAt: NOW - 3 * DAY },
            { tab: 'd', title: 'Deploys', askedAt: NOW - 2 * DAY, readAt: NOW - DAY },
          ],
          watching: [
            {
              tab: 'd',
              title: 'Deploys',
              kinds: ['saved'],
              actors: ['Mo', 'Sam', 'Li'],
              actorCount: 3,
              latestAt: NOW,
            },
          ],
          suggestions: [{ tab: 'c', title: 'Holidays', count: 2 }],
          questions: [{ key: 'k', question: 'How do I roll back?', asked: 3, lastAt: NOW }],
        },
        recent: ['d', 'a'],
        activeId: 'd',
      }),
    );
    expect(model.sections.map((s) => s.group)).toEqual([
      'waiting',
      'due',
      'reading',
      'watching',
      'jump',
    ]);
    expect(model.sections[0]!.items.map((i) => [i.kind, i.reason])).toEqual([
      ['approval', 'Sam asked for your approval'],
      ['suggestions', '2 edits suggested by agents'],
      ['question', 'Asked 3 times, no page answers it'],
    ]);
    expect(model.sections[1]!.items[0]).toMatchObject({
      tab: 'b',
      reason: 'Due 10 days ago',
      action: 'verify',
    });
    expect(model.sections[2]!.progress).toEqual({ read: 1, asked: 2 });
    expect(model.sections[3]!.items[0]).toMatchObject({
      reason: 'Mo and 2 others edited it',
      fresh: true,
      counts: false,
    });
    // The open page is never offered to jump back to.
    expect(model.sections[4]!.items.map((i) => i.tab)).toEqual(['a']);
    expect(model.count).toBe(5);
  });

  it('gives a Viewer what a Viewer can act on, and nobody their own approval request', () => {
    const viewer = forYouModel(
      input({
        caller: { account: ME, role: 'view', agent: null },
        verifies: false,
        pages: [
          page('a', 'A', pending()),
          page('b', 'B', { owner: ME, verifiedAt: NOW - 100 * DAY }),
        ],
      }),
    );
    expect(viewer.sections).toEqual([]);
    const asker = forYouModel(input({ pages: [page('a', 'A', pending(ME))] }));
    expect(asker.count).toBe(0);
  });

  it('hides a snoozed occurrence, and shows a new one at once', () => {
    const pages = [page('a', 'A', pending('user_sam', NOW - DAY))];
    const key = forYouModel(input({ pages })).sections[0]!.items[0]!.key;
    const snoozed = { [key]: NOW + DAY };
    expect(forYouModel(input({ pages, snoozed })).count).toBe(0);
    // Asked again: a new request, a new key.
    const again = [page('a', 'A', pending('user_sam', NOW - 60_000))];
    expect(forYouModel(input({ pages: again, snoozed })).count).toBe(1);
    // A snooze past its Monday is over.
    expect(forYouModel(input({ pages, snoozed: { [key]: NOW - 1 } })).count).toBe(1);
  });

  it('says today and tomorrow by the reader’s calendar days, not by 24-hour steps', () => {
    const at = (d: number, h: number) => new Date(2026, 11, d, h).getTime();
    // 08:00 on the 9th: due at 20:00 that day is today, at 20:00 on the 10th tomorrow, at 01:00 on the 11th in 2 days.
    expect(nextReviewLine(at(9, 20), at(9, 8))).toBe('Your next review is due today.');
    expect(nextReviewLine(at(10, 20), at(9, 8))).toBe('Your next review is due tomorrow.');
    expect(nextReviewLine(at(11, 1), at(9, 23))).toBe('Your next review is due in 2 days.');
    // Asked or due at 20:00 on the 8th, read at 08:00 on the 9th: yesterday, though under 24 hours ago.
    expect(askedLine(at(8, 20), at(9, 8))).toBe('Asked yesterday');
    expect(dueLine(at(8, 20), at(9, 8))).toBe('Due yesterday');
    expect(askedLine(at(9, 1), at(9, 8))).toBe('Asked today');
  });

  it('says when the next review is due once nothing waits, and has no due pages under Never', () => {
    const pages = [page('b', 'B', { owner: ME, verifiedAt: NOW - 84 * DAY })];
    const model = forYouModel(input({ pages }));
    expect(model.count).toBe(0);
    expect(nextReviewLine(model.nextReviewAt!, NOW)).toBe('Your next review is due in 6 days.');
    const never = forYouModel(
      input({
        every: 'never',
        pages: [page('b', 'B', { owner: ME, verifiedAt: NOW - 400 * DAY })],
      }),
    );
    expect(never.sections).toEqual([]);
    expect(never.nextReviewAt).toBeUndefined();
  });
});

describe('the words', () => {
  it('reads as people say it', () => {
    expect(dueLine(NOW, NOW)).toBe('Due today');
    expect(dueLine(NOW - DAY, NOW)).toBe('Due yesterday');
    expect(askedLine(NOW - 3 * DAY, NOW)).toBe('Asked 3 days ago');
    expect(peopleLine(['Mo'])).toBe('Mo');
    expect(peopleLine(['Mo', 'Sam'])).toBe('Mo and Sam');
    expect(peopleLine(['Mo', 'Sam'], 2)).toBe('Mo and Sam');
    expect(peopleLine(['Mo'], 2)).toBe('Mo and 1 other');
    expect(watchedLine({ kinds: ['saved', 'approved'], actors: ['Sam'], actorCount: 1 })).toBe(
      'Approved by Sam',
    );
    expect(watchedLine({ kinds: ['moved'], actors: ['Sam'], actorCount: 1 })).toBe('Moved by Sam');
    expect(countLabel(7)).toBe('7');
    expect(countLabel(120)).toBe('99+');
  });
});
