// @vitest-environment jsdom
// Meetings in Tools (liveworkspace/docs/specs/004-index/item-calls.md "Meetings"): the item's calls listed by day, one
// opened in place, and what a call left behind.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const { itemCalls, startItemCall, listItems, track, toastError, toastWarning, prefs } = vi.hoisted(
  () => ({
    itemCalls: vi.fn(),
    startItemCall: vi.fn(),
    listItems: vi.fn(),
    track: vi.fn(),
    toastError: vi.fn(),
    toastWarning: vi.fn(),
    prefs: { current: {} },
  }),
);
vi.mock('../../lib/index-client', () => ({
  indexClient: { itemCalls, startItemCall, listItems },
}));
vi.mock('../../hooks/ui/useToast', () => ({
  useToast: () => ({ success: vi.fn(), error: toastError, warning: toastWarning }),
}));
vi.mock('../../bindings', () => ({
  workbench: {
    track,
    readPreferences: () => prefs.current,
    api: { currentBearer: async () => null },
  },
}));

import type { ItemMeeting } from '@liveworkspace/index-client';
import { emitSourceChanged } from '../sheet-links/sheet-link-signal';
import { ItemCallHost } from './ItemCallHost';
import { setCallSource } from './item-call-store';
import {
  groupByDay,
  liveFor,
  meetingDay,
  meetingLength,
  meetingWhen,
  meetingWho,
  peopleWords,
} from './meeting-words';
import { MEETINGS_PAGE } from './MeetingsScreen';
import { forgetKeptSpaces } from './StartCallPopover';
import { resetCallChooser } from './call-chooser-store';
import {
  LINK,
  ENTRY,
  meeting,
  reads,
  fakeTab,
  nested,
  Tools,
  Editor,
  flush,
  space,
} from './item-call-test-kit';

beforeAll(async () => {
  await import('./MeetingsScreen');
  await import('./StartCallPopover');
});

beforeEach(() => {
  itemCalls.mockResolvedValue(reads(null));
  listItems.mockResolvedValue({ items: [] });
  window.name = '';
});

afterEach(() => {
  cleanup();
  act(() => setCallSource(null));
  act(() => resetCallChooser());
  forgetKeptSpaces();
  prefs.current = {};
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe('Meetings', () => {
  // Grouped by day: the clock is pinned (only Date, so promises and timers run as ever).
  const NOW = new Date(2026, 11, 10, 15, 0).getTime();
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    nested.current = null;
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const row = (id: string) => document.querySelector<HTMLElement>(`[data-meeting-row="${id}"]`);
  const days = () =>
    [...document.querySelectorAll('[data-meetings-day]')].map((s) =>
      s.getAttribute('data-meetings-day'),
    );
  const ended = (over: Partial<ItemMeeting>) =>
    meeting({ live: false, people: 0, endedAt: (over.startedAt ?? NOW) + 25 * 60_000, ...over });
  const history = () =>
    reads(meeting({ startedAt: NOW - 600_000 }), [
      meeting({ startedAt: NOW - 600_000 }),
      ended({
        id: 'ic_2',
        spaceId: 's0',
        link: '',
        startedAt: NOW - 2 * 3_600_000,
        endedAt: NOW - 2 * 3_600_000 + 32 * 60_000,
        names: ['Ada', 'Ben', 'Cy', 'Di', 'Ed', 'Flo'],
      }),
      ended({
        id: 'ic_0',
        spaceId: null,
        startedAt: NOW - 3 * 86_400_000,
        summary: { title: 'Retro notes', link: 'https://kb/p1' },
        plan: { id: 'p1', title: 'Sprint', link: 'https://plan/p1' },
        you: true,
      }),
    ]);

  async function openMeetings(props: Parameters<typeof Editor>[0] = {}) {
    render(<Editor {...props} />);
    await flush();
    fireEvent.click(screen.getByText('Tool Meetings'));
    await flush();
  }

  it('opens inside Tools: the live call pinned with Join, then the meetings under their days', async () => {
    listItems.mockResolvedValue({ items: [space('s1', 'Design Room'), space('s0', 'Team Room')] });
    itemCalls.mockResolvedValue(history());
    await openMeetings();
    expect(track).toHaveBeenCalledWith('UI', 'Opened', 'Meetings');
    // One read of the Spaces, for their names.
    expect(listItems).toHaveBeenCalledTimes(1);
    const live = document.querySelector<HTMLElement>('[data-meetings-live]')!;
    expect(live.textContent).toContain('Live now · 10 min');
    expect(live.textContent).toContain('Design Room');
    expect(live.textContent).toContain('Ada, Ben and Cy');
    // The live call is pinned, not listed again.
    expect(row('ic_1')).toBeNull();
    expect(days()).toEqual(['Today', meetingDay(NOW - 3 * 86_400_000, NOW)]);
    const today = row('ic_2')!;
    expect(today.textContent).toContain('32 min');
    expect(today.textContent).toContain('Team Room');
    expect(today.textContent).toContain('Ada, Ben, Cy and 3 more');
    expect(today.textContent).toContain('+2');
    expect(today.textContent).not.toContain('Summary');
    const older = row('ic_0')!;
    expect(older.textContent).toContain('Summary');
    expect(older.textContent).toContain('Actions');
    expect(older.textContent).toContain('You started it');
    const tab = fakeTab(true);
    vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    fireEvent.click(live.querySelector('[data-meetings-join]')!);
    expect(tab.location.href).toBe(ENTRY);
    expect(track).toHaveBeenCalledWith('UI', 'Opened', 'ItemCall');
  });

  it('opens a meeting in place, and the band’s back returns to its row', async () => {
    itemCalls.mockResolvedValue(history());
    await openMeetings();
    fireEvent.click(row('ic_0')!);
    const heading = await screen.findByRole('heading', {
      name: meetingWhen(NOW - 3 * 86_400_000, NOW),
    });
    expect(document.activeElement).toBe(heading);
    expect(nested.current).not.toBeNull();
    const detail = document.querySelector<HTMLElement>('[data-meeting-detail="ic_0"]')!;
    expect(detail.textContent).toContain('25 min');
    expect(detail.textContent).toContain('3 people');
    expect(detail.textContent).toContain('You started it');
    expect(detail.textContent).toContain('None');
    expect(screen.getByRole('link', { name: /Retro notes/ }).getAttribute('href')).toBe(
      'https://kb/p1',
    );
    expect(screen.getByRole('link', { name: /Sprint/ }).getAttribute('href')).toBe(
      'https://plan/p1',
    );
    fireEvent.click(screen.getByRole('link', { name: /Retro notes/ }));
    expect(track).toHaveBeenCalledWith('UI', 'Opened', 'MeetingSummary');
    expect(screen.getByRole('link', { name: /Open the Space/ }).getAttribute('href')).toBe(LINK);
    // Who came, everyone, first come.
    const came = within(detail).getAllByRole('listitem');
    expect(came).toHaveLength(3);
    expect(came[1]!.textContent).toContain('Ben');
    act(() => nested.current!.back());
    await waitFor(() => expect(document.activeElement).toBe(row('ic_0')));
    expect(nested.current).toBeNull();
    expect(document.querySelector('[data-meeting-detail]')).toBeNull();
  });

  it('says when nothing was kept and nobody came, with no Space to open', async () => {
    itemCalls.mockResolvedValue(
      reads(null, [ended({ id: 'ic_9', link: '', names: [], startedAt: NOW - 3_600_000 })]),
    );
    await openMeetings();
    fireEvent.click(row('ic_9')!);
    expect(await screen.findByText('Nothing was saved from this meeting.')).toBeTruthy();
    expect(screen.getByText('Nobody joined.')).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Open the Space/ })).toBeNull();
    expect(row('ic_9')).toBeNull();
  });

  it('shows Join on a meeting that goes live again while open', async () => {
    itemCalls.mockResolvedValue(reads(null, [ended({ id: 'ic_5', startedAt: NOW - 3_600_000 })]));
    await openMeetings();
    fireEvent.click(row('ic_5')!);
    await screen.findByText('Nothing was saved from this meeting.');
    const again = meeting({ id: 'ic_5', startedAt: NOW - 3_600_000 });
    itemCalls.mockResolvedValue(reads(again, [again]));
    act(() => emitSourceChanged({ app: 'livediagram', itemId: 'D1', sheetIds: [], calls: true }));
    const join = await waitFor(() => {
      const at = document.querySelector<HTMLElement>('[data-meeting-join]');
      expect(at).not.toBeNull();
      return at!;
    });
    expect(screen.getByText('Live now')).toBeTruthy();
    const tab = fakeTab(true);
    vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    fireEvent.click(join);
    expect(tab.location.href).toBe(ENTRY);
  });

  it('draws skeleton rows until the calls are read, never a spinner or a Loading line', async () => {
    itemCalls.mockReturnValue(new Promise(() => undefined));
    await openMeetings();
    expect(screen.getByRole('status', { name: 'Loading meetings' })).toBeTruthy();
    expect(screen.queryByText(/Loading meetings…/)).toBeNull();
    // The footer is there from the first frame.
    expect(document.querySelector('[data-meetings-start="start"]')).not.toBeNull();
  });

  it('says when there are none yet, for an account and for a guest', async () => {
    await openMeetings();
    expect(await screen.findByText('No meetings yet')).toBeTruthy();
    expect(screen.getByText(/Start one below/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close Tools' }));
    expect(screen.queryByText('No meetings yet')).toBeNull();
    cleanup();
    listItems.mockClear();
    await openMeetings({ signedIn: false });
    expect(await screen.findByText(/Calls about it show here/)).toBeTruthy();
    // A guest can't start a call: no footer, and no read of Spaces.
    expect(document.querySelector('[data-meetings-start]')).toBeNull();
    expect(listItems).not.toHaveBeenCalled();
  });

  it('Start New Meeting opens the same Start a Call popover as Call, from the footer', async () => {
    listItems.mockResolvedValue({ items: [space('s1', 'Design Room')] });
    await openMeetings();
    const start = document.querySelector<HTMLElement>('[data-meetings-start="start"]')!;
    expect(start.textContent).toBe('Start New Meeting');
    expect(
      screen.getByText('Choose a Space or a Meeting, then it opens in a new tab.'),
    ).toBeTruthy();
    fireEvent.click(start);
    expect(await screen.findByRole('heading', { name: 'Start a Call' })).toBeTruthy();
    expect(start.getAttribute('aria-expanded')).toBe('true');
    expect(startItemCall).not.toHaveBeenCalled();
    // Start Call starts as Call's does: the tab opened in the press.
    const tab = fakeTab(true);
    const open = vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    startItemCall.mockResolvedValue({ call: meeting({ people: 0 }), started: true });
    fireEvent.click(document.querySelector<HTMLElement>('[data-start-call-go]')!);
    expect(open).toHaveBeenCalledWith('', 'lw-call-D1');
    await flush();
    // Never chosen: A New Meeting, the default (Work Tracker 2032).
    expect(startItemCall).toHaveBeenCalledWith(
      'D1',
      { code: 'link1' },
      '@meeting',
      expect.any(String),
      'team-pod',
    );
  });

  it('is a taller button on a phone, and Join Call while someone is in a call', async () => {
    itemCalls.mockResolvedValue(reads(meeting({ startedAt: NOW - 600_000 })));
    render(
      <>
        <ItemCallHost app="livediagram" itemId="D1" title="Retro" signedIn enabled />
        <Tools sheet />
      </>,
    );
    await flush();
    fireEvent.click(screen.getByText('Tool Meetings'));
    await flush();
    const join = document.querySelector<HTMLElement>('[data-meetings-start="join"]')!;
    expect(join.className).toContain('h-[50px]');
    expect(screen.getByText('3 people in it now. It opens in a new tab.')).toBeTruthy();
    const tab = fakeTab(true);
    vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    fireEvent.click(join);
    expect(tab.location.href).toBe(ENTRY);
  });

  it('draws a long history in pages as the list scrolls', async () => {
    const watched: { fire: () => void } = { fire: () => undefined };
    class FakeObserver {
      readonly cb: IntersectionObserverCallback;
      constructor(cb: IntersectionObserverCallback) {
        this.cb = cb;
      }
      observe() {
        watched.fire = () =>
          this.cb(
            [{ isIntersecting: true } as IntersectionObserverEntry],
            this as unknown as IntersectionObserver,
          );
      }
      disconnect() {}
    }
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    const many = Array.from({ length: MEETINGS_PAGE + 20 }, (_, i) =>
      ended({ id: `m${i}`, startedAt: NOW - (i + 1) * 3_600_000 }),
    );
    itemCalls.mockResolvedValue(reads(null, many));
    await openMeetings();
    expect(document.querySelectorAll('[data-meeting-row]')).toHaveLength(MEETINGS_PAGE);
    act(() => watched.fire());
    expect(document.querySelectorAll('[data-meeting-row]')).toHaveLength(MEETINGS_PAGE + 20);
    expect(document.querySelector('[data-meetings-more]')).toBeNull();
    vi.unstubAllGlobals();
  });

  it('draws every page at once where the browser has no IntersectionObserver', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const many = Array.from({ length: MEETINGS_PAGE + 5 }, (_, i) =>
      ended({ id: `m${i}`, startedAt: NOW - (i + 1) * 3_600_000 }),
    );
    itemCalls.mockResolvedValue(reads(null, many));
    await openMeetings();
    expect(document.querySelectorAll('[data-meeting-row]')).toHaveLength(MEETINGS_PAGE + 5);
    vi.unstubAllGlobals();
  });

  it('names no Space when the Spaces can’t be read or the Space is gone', async () => {
    listItems.mockRejectedValue(new Error('offline'));
    itemCalls.mockResolvedValue(reads(null, [ended({ id: 'ic_3', startedAt: NOW - 3_600_000 })]));
    await openMeetings();
    expect(row('ic_3')!.textContent).not.toContain('Room');
  });

  it('words when, how long and who', () => {
    const now = new Date(2026, 10, 23, 15, 0).getTime();
    expect(meetingWhen(now - 3_600_000, now)).toMatch(/^Today, /);
    expect(meetingWhen(now - 86_400_000, now)).toMatch(/^Yesterday, /);
    expect(meetingWhen(now - 5 * 86_400_000, now)).not.toMatch(/^(Today|Yesterday)/);
    expect(meetingDay(now - 5 * 86_400_000, now)).toMatch(/18/);
    expect(meetingLength({ startedAt: 0, endedAt: null })).toBeNull();
    expect(meetingLength({ startedAt: 0, endedAt: 10_000 })).toBe('1 min');
    expect(meetingLength({ startedAt: 0, endedAt: 60 * 60_000 })).toBe('1 hr');
    expect(meetingLength({ startedAt: 0, endedAt: 65 * 60_000 })).toBe('1 hr 5 min');
    expect(liveFor(now - 12 * 60_000, now)).toBe('12 min');
    expect(meetingWho([])).toBe('Nobody joined');
    expect(meetingWho(['Ada'])).toBe('Ada');
    expect(meetingWho(['Ada', 'Ben'])).toBe('Ada and Ben');
    expect(meetingWho(['A', 'B', 'C', 'D', 'E'])).toBe('A, B, C and 2 more');
    expect(peopleWords(1)).toBe('1 person');
    expect(peopleWords(4)).toBe('4 people');
    const at = (h: number) => meeting({ id: `g${h}`, startedAt: now - h * 3_600_000 });
    expect(groupByDay([at(1), at(2), at(30), at(80)], now).map((g) => g.day)).toEqual([
      'Today',
      'Yesterday',
      meetingDay(now - 80 * 3_600_000, now),
    ]);
  });
});
