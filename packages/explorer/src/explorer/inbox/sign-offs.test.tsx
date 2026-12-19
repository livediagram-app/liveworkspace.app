// Sign-offs in the Inbox (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Inbox", "Sign-offs";
// liveknowledge's courses.md "Sign-off"; Work Tracker 1880): a sign-off waiting on the reader as its signer is a row that
// asks something, listed under Courses and counted until they answer it; its pane says who asks and what they confirm,
// and Open Request opens the course in Study at the page that holds it; each ask notifies once.
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { InboxSignOff } from '@liveworkspace/index-client';
import { createFakeIndex } from '../../test/fakeClient';
import type { InboxData } from '../../data/useInbox';
import { noticeRows } from '../../inbox-notices/rows';
import { inboxSignature } from '../../inbox-notices/watch';
import { Explorer } from '../Explorer';
import { entryPlace, entryTarget } from './inbox-entry-place';
import {
  inboxBadge,
  inboxEntries,
  inboxFilterCounts,
  inboxSections,
  settledOf,
  withoutSettled,
} from './sections';

const NOW = new Date(2026, 11, 16, 12, 0).getTime();
const MIN = 60_000;
const KEY = 'o:liveknowledge:kb-1:co_1:q_1:user_vic';

const signOff = (patch: Partial<InboxSignOff> = {}): InboxSignOff => ({
  id: 'kb-1:co_1:q_1:user_vic',
  app: 'liveknowledge',
  itemId: 'kb-1',
  itemTitle: 'Handbook',
  itemTeamId: 'team_1',
  courseId: 'co_1',
  courseTitle: 'Onboarding',
  stepId: 'st_2',
  questionId: 'q_1',
  learnerId: 'user_vic',
  learnerName: 'Vic Lee',
  what: 'The laptop is set up',
  askedAt: NOW - 5 * MIN,
  ...patch,
});

const data = (signOffs: InboxSignOff[]): InboxData => ({
  threads: [],
  actions: [],
  forms: [],
  signOffs,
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
  it('lists each sign-off under its key, under Courses, counted while unread', () => {
    const d = data([signOff()]);
    const entries = inboxEntries(inboxSections(d, 'user_me'));
    expect(entries.map((e) => [e.key, e.kind])).toEqual([[KEY, 'SignOff']]);
    expect(inboxFilterCounts(entries).courses).toBe(1);
    expect(inboxBadge(d, 'user_me')).toBe(1);
    expect(inboxBadge({ ...d, read: { before: NOW, at: {} } }, 'user_me')).toBeUndefined();
  });

  it('keeps a sign-off settled here out, opens the item, and takes no host verbs', () => {
    const d = data([signOff()]);
    const [entry] = inboxEntries(inboxSections(d, 'user_me'));
    const settled = settledOf(entry!);
    expect(settled).toEqual({ key: KEY, at: NOW - 5 * MIN });
    expect(withoutSettled(d, new Map([[KEY, settled.at]])).signOffs).toEqual([]);
    // Asked again after a decline (a later askedAt): back in.
    expect(
      withoutSettled(data([signOff({ askedAt: NOW })]), new Map([[KEY, settled.at]])).signOffs,
    ).toHaveLength(1);
    expect(entryPlace(entry!)).toEqual({});
    expect(entryTarget(entry!)).toBeNull();
  });

  it('notices each ask once, linking to the step', () => {
    expect(inboxSignature(data([signOff()]))).toBe(`${KEY}@${NOW - 5 * MIN}`);
    expect(noticeRows(data([signOff()]), 'user_me', 'liveknowledge')[0]).toMatchObject({
      key: KEY,
      kind: 'signoff',
      who: 'Vic Lee',
      verb: 'asked you to sign off',
      quote: 'The laptop is set up',
      place: 'Handbook',
      detail: 'Onboarding',
      href: '/document/kb-1?view=courses&course=co_1&step=st_2',
    });
    expect(
      noticeRows(data([signOff({ learnerName: '' })]), 'user_me', 'liveknowledge')[0]!.who,
    ).toBe('Someone');
  });
});

describe('the row and the pane', () => {
  it('says who asks and what they confirm, and opens the request at its step', async () => {
    const onTelemetry = vi.fn();
    const index = createFakeIndex();
    index.inbox.signOffs!.push(signOff());
    renderInbox(index, onTelemetry);
    const row = await screen.findByRole('option', { name: /The laptop is set up/ });
    expect(row.getAttribute('data-inbox-key')).toBe(KEY);
    expect(row.querySelector('[data-inbox-reason="signoff"]')).toBeTruthy();
    expect(within(row).getByText('Asked you to sign off')).toBeTruthy();
    expect(within(row).getByText('Vic Lee')).toBeTruthy();
    const pane = document.querySelector('[data-inbox-reader="SignOff"]') as HTMLElement;
    expect(within(pane).getByText('Vic asked you to sign off')).toBeTruthy();
    expect(within(pane).getAllByText('Onboarding').length).toBeGreaterThan(0);
    expect(pane.querySelector('[data-inbox-sign-off-what]')?.textContent).toBe(
      'The laptop is set up',
    );
    const open = within(pane).getByText('Open Request').closest('a')!;
    expect(open.getAttribute('href')).toBe('/open/kb-1?view=courses&course=co_1&step=st_2');
    fireEvent.click(open);
    expect(onTelemetry).toHaveBeenCalledWith('Selected', 'SignOff');
  });
});
