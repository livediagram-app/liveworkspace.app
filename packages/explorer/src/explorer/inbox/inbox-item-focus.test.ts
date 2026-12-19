// A Plan card's row in the reading pane (inbox-reading.md "Where it opens, and what it marks"): which rows have a card
// to draw, where on it the pane opens, when a Snooze ends, and Done and Snooze keeping rows out of the list and count.
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  actionKey,
  cardNoticeKey,
  threadKey,
  type CollabCard,
  type InboxAction,
  type InboxCardNotice,
  type InboxThread,
} from '@liveworkspace/index-client';
import type { InboxData } from '../../data/useInbox';
import { withMarks } from '../../data/inbox-read-state';
import { inboxCount, inboxSections } from './inbox-count';
import { inboxEntries, inboxFilterCounts, type InboxEntry } from './sections';
import { inboxFocusOf, itemTarget, sameFocus, snoozeUntil } from './inbox-item-focus';

const NOW = new Date(2026, 11, 15, 14, 30).getTime();
const DAY = 86_400_000;

const card = (patch: Partial<CollabCard> = {}): CollabCard & { id: string } => ({
  id: 'card-1',
  key: 7,
  type: 'task',
  typeLabel: 'Task',
  title: 'Ship it',
  board: { tabId: 'board-tab', elementId: 'board-1', title: 'Backlog', tabName: 'Board' },
  ...patch,
});

const assigned = (patch: Partial<InboxAction> = {}): InboxAction => ({
  app: 'liveplanner',
  itemId: 'plan-1',
  itemTitle: 'Work Tracker',
  itemTeamId: null,
  tabId: 'cards',
  tabName: '',
  elementId: 'card-1',
  actionId: 'card-1',
  elementLabel: 'Ship it',
  name: 'Ship it',
  description: '',
  status: 'open',
  assigneeId: 'user_me',
  assigneeName: 'Me',
  assignerId: 'user_ana',
  assignerName: 'Ana Ruiz',
  teamId: null,
  card: card(),
  createdAt: 1,
  updatedAt: NOW - 60_000,
  ...patch,
});

const cardThread = (patch: Partial<InboxThread> = {}): InboxThread => ({
  app: 'liveplanner',
  itemId: 'plan-1',
  itemTitle: 'Work Tracker',
  itemTeamId: null,
  tabId: 'cards',
  tabName: '',
  elementId: 'thread-9',
  elementLabel: 'Is this ready?',
  resolved: false,
  commentCount: 1,
  latestText: 'Is this ready?',
  latestAuthorName: 'Priya Shah',
  latestAuthorColor: '#f97316',
  latestAuthorId: 'user_priya',
  card: card(),
  mentionsYou: true,
  youCommented: false,
  onYourItem: false,
  firstAt: 1,
  latestAt: NOW - 120_000,
  ...patch,
});

const moved = (patch: Partial<InboxCardNotice> = {}): InboxCardNotice => ({
  id: 'cn:1',
  app: 'liveplanner',
  itemId: 'plan-1',
  itemTitle: 'Work Tracker',
  kind: 'status',
  card: card(),
  from: 'Under Review',
  to: 'Selected for Development',
  by: { id: 'user_priya', name: 'Priya Shah' },
  at: NOW - 180_000,
  ...patch,
});

const data = (over: Partial<InboxData> = {}): InboxData => ({
  actions: [],
  threads: [],
  forms: [],
  ...over,
});

const entries = (d: InboxData): InboxEntry[] => inboxEntries(inboxSections(d, 'user_me', NOW));
const only = (d: InboxData): InboxEntry => entries(d)[0]!;

afterEach(() => vi.useRealTimers());

describe('the focus of a row', () => {
  it('opens a card thread on its thread', () => {
    const e = only(data({ threads: [cardThread()] }));
    expect(inboxFocusOf(e, NOW)).toEqual({ kind: 'thread', threadId: 'thread-9' });
  });

  it('opens a card assigned to the reader on the field naming them: the Assignee, or another person field', () => {
    expect(inboxFocusOf(only(data({ actions: [assigned()] })), NOW)).toEqual({
      kind: 'field',
      field: 'assignee',
    });
    const reviewer = only(data({ actions: [assigned({ actionId: 'card-1~reviewer' })] }));
    expect(inboxFocusOf(reviewer, NOW)).toEqual({ kind: 'field', field: 'reviewer' });
  });

  it('opens a card coming due or past due on its Due day, a later one on its field', () => {
    const tomorrow = new Date(NOW + DAY);
    const day = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const soon = only(data({ actions: [assigned({ card: card({ due: day(tomorrow) }) })] }));
    expect(inboxFocusOf(soon, NOW)).toEqual({ kind: 'due' });
    const past = only(data({ actions: [assigned({ card: card({ due: '2026-12-01' }) })] }));
    expect(inboxFocusOf(past, NOW)).toEqual({ kind: 'due' });
    const later = only(data({ actions: [assigned({ card: card({ due: '2027-02-01' }) })] }));
    expect(inboxFocusOf(later, NOW)).toEqual({ kind: 'field', field: 'assignee' });
  });

  it('opens a moved card on its status, saying from, to, who and when', () => {
    const e = only(data({ cardNotices: [moved()] }));
    expect(inboxFocusOf(e, NOW)).toEqual({
      kind: 'status',
      from: 'Under Review',
      to: 'Selected for Development',
      by: 'Priya Shah',
      at: NOW - 180_000,
    });
  });

  it('opens a card thread from before card threads on the card', () => {
    const old = only(data({ threads: [cardThread({ card: { ...card(), id: undefined } })] }));
    expect(inboxFocusOf(old, NOW)).toEqual({ kind: 'card' });
    expect(itemTarget(old)).toBeNull();
  });

  it('compares focuses by value', () => {
    expect(sameFocus({ kind: 'thread', threadId: 'a' }, { kind: 'thread', threadId: 'a' })).toBe(
      true,
    );
    expect(sameFocus({ kind: 'due' }, { kind: 'card' })).toBe(false);
  });
});

describe('which rows have a card to draw', () => {
  it('gives a liveplanner card row its card, and nothing else one', () => {
    expect(itemTarget(only(data({ threads: [cardThread()] })))).toMatchObject({
      kind: 'CardThread',
      itemId: 'plan-1',
      cardId: 'card-1',
    });
    expect(itemTarget(only(data({ actions: [assigned()] })))).toMatchObject({
      kind: 'Card',
      cardId: 'card-1',
    });
    expect(itemTarget(only(data({ cardNotices: [moved()] })))).toMatchObject({
      kind: 'Card',
      itemId: 'plan-1',
      cardId: 'card-1',
      local: false,
    });
    // An element's thread, another app's card, an Offline plan's card: none.
    expect(itemTarget(only(data({ threads: [cardThread({ card: null })] })))).toBeNull();
    expect(itemTarget(only(data({ actions: [assigned({ app: 'livediagram' })] })))).toBeNull();
    const local = inboxEntries(
      inboxSections(
        { ...data(), actions: [{ ...assigned(), local: true as const }] },
        'user_me',
        NOW,
      ),
    )[0]!;
    expect(itemTarget(local)).toBeNull();
  });
});

describe('Snooze', () => {
  it('ends at 9:00 tomorrow, the reader’s time', () => {
    const until = new Date(snoozeUntil(NOW));
    expect([until.getDate(), until.getHours(), until.getMinutes()]).toEqual([16, 9, 0]);
    // Just after midnight: still the next day's 9:00.
    const early = new Date(snoozeUntil(new Date(2026, 11, 15, 0, 30).getTime()));
    expect([early.getDate(), early.getHours()]).toEqual([16, 9]);
    // The last day of a month rolls over.
    const end = new Date(snoozeUntil(new Date(2026, 11, 31, 18, 0).getTime()));
    expect([end.getFullYear(), end.getMonth(), end.getDate(), end.getHours()]).toEqual([
      2027, 0, 1, 9,
    ]);
  });
});

describe('Done and Snooze keep rows out', () => {
  it('leaves a done row out of the list and the count until it changes', () => {
    const a = assigned();
    const done = { before: 0, at: {}, done: { [actionKey(a)]: a.updatedAt } };
    expect(entries(data({ actions: [a], read: done }))).toEqual([]);
    expect(inboxCount(data({ actions: [a], read: done }), 'user_me')).toBe(0);
    // A change after it was done brings it back.
    const changed = { ...a, updatedAt: a.updatedAt + 1 };
    expect(entries(data({ actions: [changed], read: done }))).toHaveLength(1);
  });

  it('leaves a snoozed row out until its time', () => {
    const t = cardThread();
    const read = { before: 0, at: {}, snoozed: { [threadKey(t)]: NOW + 1000 } };
    expect(entries(data({ threads: [t], read }))).toEqual([]);
    expect(
      inboxEntries(inboxSections(data({ threads: [t], read }), 'user_me', NOW + 2000)),
    ).toHaveLength(1);
  });

  it('lists a card notice under All alone, and counts it while unread', () => {
    const n = moved();
    const all = entries(data({ cardNotices: [n] }));
    expect(all.map((e) => e.kind)).toEqual(['CardNotice']);
    const counts = inboxFilterCounts(all);
    expect(counts.all).toBe(1);
    expect(counts.mine + counts.comments + counts.notices).toBe(0);
    expect(inboxCount(data({ cardNotices: [n] }), 'user_me')).toBe(1);
    const read = { before: 0, at: { [cardNoticeKey(n)]: n.at } };
    expect(inboxCount(data({ cardNotices: [n], read }), 'user_me')).toBe(0);
  });

  it('lays this page’s Done and Snooze over the index’s, and Undo takes them away', () => {
    const base = { before: 0, at: {}, done: { 'a:x': 5 } };
    const over = withMarks(base, {
      at: new Map(),
      before: null,
      done: new Map<string, number | null>([
        ['a:x', null],
        ['a:y', 9],
      ]),
      snoozed: new Map<string, number | null>([['a:z', 100]]),
    });
    expect(over).toEqual({ before: 0, at: {}, done: { 'a:y': 9 }, snoozed: { 'a:z': 100 } });
    // Mark All Read keeps them.
    const all = withMarks(over, { at: new Map(), before: 50 });
    expect(all).toMatchObject({ before: 50, done: { 'a:y': 9 }, snoozed: { 'a:z': 100 } });
  });
});
