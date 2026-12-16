// Courses in the Inbox (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Inbox", "Courses";
// liveknowledge's courses.md "Where it shows"): a course asked of the reader is a row that asks something, so it is
// counted until they pass; its Courses filter shows while there is one; its pane says when it is due and how far they
// are, and Start Course (or Continue) opens the knowledgebase at the course; a new askedAt notifies once.
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { InboxCourse } from '@liveworkspace/index-client';
import { DAY_MONTH } from '@liveworkspace/ui/date-format';
import { createFakeIndex } from '../../test/fakeClient';
import type { InboxData } from '../../data/useInbox';
import { noticeRows } from '../../inbox-notices/rows';
import { inboxSignature } from '../../inbox-notices/watch';
import { withQuery } from '../../place';
import { Explorer } from '../Explorer';
import { entryPlace, entryTarget } from './inbox-entry-place';
import { courseWords, leadGlyph } from './InboxRows';
import {
  INBOX_FILTER_TELEMETRY,
  inboxBadge,
  inboxEntries,
  inboxFilterCounts,
  inboxSections,
  settledOf,
  shownFilters,
  withoutSettled,
} from './sections';

const NOW = new Date(2026, 11, 15, 12, 0).getTime();
const MIN = 60_000;
const DAY = 24 * 60 * MIN;

const course = (patch: Partial<InboxCourse> = {}): InboxCourse => ({
  id: 'kb-1:co_1',
  app: 'liveknowledge',
  itemId: 'kb-1',
  itemTitle: 'Handbook',
  itemTeamId: 'team_1',
  courseId: 'co_1',
  title: 'Security Basics',
  steps: 5,
  done: 0,
  dueAt: NOW + 3 * DAY,
  askedBy: { id: 'user_bo', name: 'Bo Chen' },
  askedAt: NOW - 5 * MIN,
  ...patch,
});

const data = (courses: InboxCourse[]): InboxData => ({
  threads: [],
  actions: [],
  forms: [],
  courses,
});

function renderInbox(index: ReturnType<typeof createFakeIndex>, onTelemetry = vi.fn()) {
  return render(
    <Explorer
      app="liveknowledge"
      client={index.client}
      view={{ kind: 'inbox' }}
      onNavigate={vi.fn()}
      itemHref={(i) => `/open/${i.id}`}
      onCreate={vi.fn()}
      viewerId="user_me"
      inbox={{ onTelemetry }}
    />,
  );
}

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});
afterEach(() => {
  vi.useRealTimers();
});

describe('the model', () => {
  it('lists each course under its key, counted in the badge while unread', () => {
    const d = data([course(), course({ courseId: 'co_2', id: 'kb-1:co_2', askedAt: NOW - MIN })]);
    const entries = inboxEntries(inboxSections(d, 'user_me'));
    expect(entries.map((e) => e.key)).toEqual([
      'c:liveknowledge:kb-1:co_2',
      'c:liveknowledge:kb-1:co_1',
    ]);
    expect(entries[0]!.kind).toBe('Course');
    expect(inboxBadge(d, 'user_me')).toBe(2);
    const read = { ...d, read: { before: NOW, at: {} } };
    expect(inboxBadge(read, 'user_me')).toBeUndefined();
  });

  it('offers Courses only while there is one, and reports its change as Courses', () => {
    const none = inboxFilterCounts([]);
    expect(shownFilters(none, 'all')).not.toContain('courses');
    expect(shownFilters(none, 'courses')).toContain('courses');
    const one = inboxFilterCounts(inboxEntries(inboxSections(data([course()]), 'user_me')));
    expect(one.courses).toBe(1);
    expect(shownFilters(one, 'all')).toContain('courses');
    expect(INBOX_FILTER_TELEMETRY.courses).toBe('Courses');
  });

  it('keeps a course settled here out, opens the item, and takes no host verbs', () => {
    const d = data([course()]);
    const [entry] = inboxEntries(inboxSections(d, 'user_me'));
    const settled = settledOf(entry!);
    expect(settled).toEqual({ key: 'c:liveknowledge:kb-1:co_1', at: NOW - 5 * MIN });
    expect(withoutSettled(d, new Map([[settled.key, settled.at]])).courses).toEqual([]);
    expect(entryPlace(entry!)).toEqual({});
    expect(entryTarget(entry!)).toBeNull();
    expect(leadGlyph(entry!)).toBe('course');
  });

  it('says when a course is due, or overdue, and how far the reader is', () => {
    expect(courseWords(course({ dueAt: new Date(2026, 11, 18, 9).getTime() }), NOW)).toEqual([
      `Due ${DAY_MONTH.format(new Date(2026, 11, 18, 9))}`,
    ]);
    expect(courseWords(course({ dueAt: NOW - DAY, done: 2 }), NOW)).toEqual([
      'Overdue',
      '2 of 5 pages',
    ]);
    expect(courseWords(course({ dueAt: undefined }), NOW)).toEqual([]);
  });

  it('notices a course someone else asked, once per askedAt, linking to the course', () => {
    expect(inboxSignature(data([course()]))).toBe(`c:liveknowledge:kb-1:co_1@${NOW - 5 * MIN}:0`);
    const rows = noticeRows(data([course()]), 'user_me', 'liveknowledge');
    expect(rows[0]).toMatchObject({
      key: 'c:liveknowledge:kb-1:co_1',
      at: NOW - 5 * MIN,
      kind: 'course',
      who: 'Bo Chen',
      verb: 'asked you to complete a course',
      place: 'Handbook',
      detail: 'Security Basics',
      href: '/document/kb-1?view=courses&course=co_1',
    });
    // Their own ask is never news; a course nobody is named for is Someone's.
    expect(
      noticeRows(
        data([course({ askedBy: { id: 'user_me', name: 'Me' } })]),
        'user_me',
        'liveknowledge',
      ),
    ).toEqual([]);
    expect(
      noticeRows(data([course({ askedBy: undefined })]), 'user_me', 'liveknowledge')[0]!.who,
    ).toBe('Someone');
  });

  it('adds a query before a hash and beside one already there', () => {
    expect(withQuery('/open/kb-1', { view: 'courses', course: 'a b' })).toBe(
      '/open/kb-1?view=courses&course=a+b',
    );
    expect(withQuery('/open/kb-1?s=code#t=x', { view: 'courses' })).toBe(
      '/open/kb-1?s=code&view=courses#t=x',
    );
  });
});

describe('the row and the pane', () => {
  it('says who asked, the due date and progress, and starts the course', async () => {
    const onTelemetry = vi.fn();
    const index = createFakeIndex();
    index.inbox.courses!.push(course());
    renderInbox(index, onTelemetry);
    const row = await screen.findByRole('option', { name: /Security Basics/ });
    expect(row.getAttribute('data-inbox-key')).toBe('c:liveknowledge:kb-1:co_1');
    expect(row.querySelector('[data-inbox-reason="course"]')).toBeTruthy();
    expect(within(row).getByText('Asked you to complete a course')).toBeTruthy();
    expect(within(row).getByText(`Due ${DAY_MONTH.format(NOW + 3 * DAY)}`)).toBeTruthy();
    const pane = document.querySelector('[data-inbox-reader="Course"]') as HTMLElement;
    expect(within(pane).getByText('Bo asked you to complete a course')).toBeTruthy();
    expect(within(pane).getByText('Not started · 5 pages')).toBeTruthy();
    expect(screen.getByRole('option', { name: /Courses \(1\)/ })).toBeTruthy();
    const start = within(pane).getByText('Start Course').closest('a')!;
    expect(start.getAttribute('href')).toBe('/open/kb-1?view=courses&course=co_1');
    fireEvent.click(start);
    expect(onTelemetry).toHaveBeenCalledWith('Selected', 'Course');
  });

  it('offers Continue once started', async () => {
    const index = createFakeIndex();
    index.inbox.courses!.push(course({ done: 2, askedBy: undefined }));
    renderInbox(index);
    const row = await screen.findByRole('option', { name: /Security Basics/ });
    expect(within(row).getByText('2 of 5 pages')).toBeTruthy();
    expect(within(row).getByText('Someone')).toBeTruthy();
    const pane = document.querySelector('[data-inbox-reader="Course"]') as HTMLElement;
    expect(within(pane).getByText('2 of 5 pages done')).toBeTruthy();
    expect(within(pane).getByText('Continue')).toBeTruthy();
  });
});
