// @vitest-environment jsdom

// Reader Insights' panel (docs/specs/012-collaboration/reader-insights.md "The tool"; blueprint RI17 to RI19): the
// totals, each page's reach and time with the biggest drop, the named people and the link readers' line, the range,
// the switch, and every other state: loading, failed, no readers yet, and a plan without the longer history (Work
// Tracker 1971: the last 7 days, 30 Days and All Time locked behind the upgrade prompt).
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReaderInsightsResponse } from '@livedocuments/api-schema';
import { setProForTests } from '@liveworkspace/subscription-ui/testing';

const api = vi.hoisted(() => ({
  apiReaderInsights: vi.fn(),
  apiSetReaderInsights: vi.fn(),
}));
vi.mock('@/lib/api/reader-insights', () => api);
const toast = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock('@/hooks/ui/useToast', () => ({ useToast: () => toast }));
// The owner as this person may see them, and the upgrade's doors: each test sets the view.
const sub = vi.hoisted(() => ({
  view: { status: 'off' } as unknown,
  openUpgrade: vi.fn(),
  openAskAdmin: vi.fn(),
}));
vi.mock('@liveworkspace/subscription-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@liveworkspace/subscription-ui')>()),
  useOwnerView: () => sub.view,
  useUpgrade: () => ({
    inPlace: true,
    openUpgrade: sub.openUpgrade,
    openAskAdmin: sub.openAskAdmin,
  }),
}));

import { ReaderInsightsPanel } from './ReaderInsightsPanel';

const NOW = Date.now();
const DATA: ReaderInsightsResponse = {
  on: true,
  longer: true,
  range: '30d',
  totals: { opens: 23, people: 14, ended: 14 },
  pages: [
    { page: 'a', reached: 23, avgMs: 40_000 },
    { page: 'b', reached: 20, avgMs: 30_000 },
    { page: 'c', reached: 9, avgMs: 12_000 },
  ],
  tabOpens: 23,
  readers: [
    {
      id: 'u1',
      name: 'Ada Lovelace',
      color: '#f00',
      picture: null,
      lastOpenedAt: NOW - 5 * 60_000,
      opens: 2,
      pages: ['a', 'b'],
      ms: 72_000,
    },
  ],
  others: 9,
  kept: 23,
};

const props = {
  documentId: 'd1',
  who: { ownerId: 'u0', shareCode: null },
  tabId: 't1',
  tabName: 'Pitch',
  pageIds: ['a', 'b', 'c', 'd'],
  noun: 'Slide' as const,
  manyTabs: false,
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  setProForTests(null);
  sub.view = { status: 'off' };
});

describe('ReaderInsightsPanel', () => {
  it('shows the totals, each slide’s reach and time, the biggest drop and the people', async () => {
    api.apiReaderInsights.mockResolvedValue(DATA);
    render(<ReaderInsightsPanel {...props} />);
    expect(screen.getByRole('status', { name: 'Loading Reader Insights' })).toBeTruthy();
    // The range waits in its shape until the plan's first is known.
    expect(document.querySelector('[data-reader-range-skeleton]')).not.toBeNull();
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(await screen.findByText('23 opens, 14 people, 61% reached the end')).toBeTruthy();
    // The first read asks for no range; the answer's is the one chosen.
    expect(api.apiReaderInsights).toHaveBeenCalledWith(props.who, 'd1', null, 't1');
    expect(
      (await screen.findByRole('radio', { name: '30 Days' })).getAttribute('aria-checked'),
    ).toBe('true');
    const rows = screen
      .getAllByRole('listitem')
      .filter((li) => li.hasAttribute('data-reader-page'));
    expect(rows.map((r) => r.getAttribute('aria-label'))).toEqual([
      'Slide 1: 23 of 23 opens, 40s on average',
      'Slide 2: 20 of 23 opens, 30s on average',
      'Slide 3: 9 of 23 opens, 12s on average, the biggest drop',
      'Slide 4: 0 of 23 opens, not reached',
    ]);
    expect(screen.getByText(/Biggest drop at Slide 3/).textContent).toContain('11 fewer readers.');
    expect(screen.getByText('Ada Lovelace')).toBeTruthy();
    expect(screen.getByText('Slide 2 of 4')).toBeTruthy();
    expect(screen.getByText('1m 12s')).toBeTruthy();
    expect(screen.getByText('5 minutes ago · 2 opens')).toBeTruthy();
    expect(
      screen.getByText('Plus 9 opens not named: guests, and readers who asked not to be tracked.'),
    ).toBeTruthy();
  });

  it('reads again for another range', async () => {
    api.apiReaderInsights.mockResolvedValue(DATA);
    render(<ReaderInsightsPanel {...props} />);
    await screen.findByText('23 opens, 14 people, 61% reached the end');
    fireEvent.click(await screen.findByRole('radio', { name: '7 Days' }));
    await waitFor(() =>
      expect(api.apiReaderInsights).toHaveBeenLastCalledWith(props.who, 'd1', '7d', 't1'),
    );
    fireEvent.click(await screen.findByRole('radio', { name: 'All Time' }));
    await waitFor(() =>
      expect(api.apiReaderInsights).toHaveBeenLastCalledWith(props.who, 'd1', 'all', 't1'),
    );
  });

  it('says No Readers Yet when nobody has opened it', async () => {
    api.apiReaderInsights.mockResolvedValue({
      ...DATA,
      totals: { opens: 0, people: 0, ended: 0 },
      pages: [],
      tabOpens: 0,
      readers: [],
      others: 0,
      kept: 0,
    });
    render(<ReaderInsightsPanel {...props} />);
    expect(await screen.findByRole('heading', { name: 'No Readers Yet' })).toBeTruthy();
    expect(screen.getByRole('switch', { name: /Record Readers/ })).toBeTruthy();
  });

  it('shows zeros, not the explainer, for a range with no opens when some are kept', async () => {
    api.apiReaderInsights.mockResolvedValue({
      ...DATA,
      range: '7d',
      totals: { opens: 0, people: 0, ended: 0 },
      pages: [],
      tabOpens: 0,
      readers: [],
      others: 0,
      kept: 4,
    });
    render(<ReaderInsightsPanel {...props} />);
    expect(await screen.findByText('No opens in the last 7 days.')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'No Readers Yet' })).toBeNull();
  });

  it('says a failure, and Try Again reads again', async () => {
    api.apiReaderInsights.mockRejectedValueOnce(new Error('no')).mockResolvedValue(DATA);
    render(<ReaderInsightsPanel {...props} />);
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Reader Insights couldn’t load.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(await screen.findByText('23 opens, 14 people, 61% reached the end')).toBeTruthy();
  });

  it('turns recording off at once, says so, and puts it back if the api refuses', async () => {
    api.apiReaderInsights.mockResolvedValue(DATA);
    api.apiSetReaderInsights
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('no'));
    render(<ReaderInsightsPanel {...props} />);
    const sw = await screen.findByRole('switch', { name: /Record Readers/ });
    expect(sw.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(sw);
    expect(api.apiSetReaderInsights).toHaveBeenCalledWith(props.who, 'd1', false);
    expect((await screen.findByRole('status')).textContent).toBe(
      'Recording is off. Readers are not being counted.',
    );
    fireEvent.click(await screen.findByRole('switch', { name: /Record Readers/ }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Reader Insights couldn’t be turned on.'),
    );
    expect(
      (await screen.findByRole('switch', { name: /Record Readers/ })).getAttribute('aria-checked'),
    ).toBe('false');
  });

  describe('on a plan without the longer history (Work Tracker 1971)', () => {
    const FREE: ReaderInsightsResponse = { ...DATA, longer: false, range: '7d', owner: 'p:u0' };
    const view = (action: 'upgrade' | 'ask_admin' | 'none') => ({
      status: 'ready',
      view: { owner: 'p:u0', action, ...(action === 'none' ? {} : { tier: 'free' }) },
    });

    it('shows the last 7 days in full, the switch, and 30 Days and All Time locked with the Pro mark', async () => {
      setProForTests(true);
      sub.view = view('upgrade');
      api.apiReaderInsights.mockResolvedValue(FREE);
      render(<ReaderInsightsPanel {...props} />);
      expect(await screen.findByText('23 opens, 14 people, 61% reached the end')).toBeTruthy();
      expect(
        screen.getAllByRole('listitem').some((li) => li.hasAttribute('data-reader-page')),
      ).toBe(true);
      expect(screen.getByText('Ada Lovelace')).toBeTruthy();
      expect(screen.getByRole('switch', { name: /Record Readers/ })).toBeTruthy();
      const week = await screen.findByRole('radio', { name: '7 Days' });
      expect(week.getAttribute('aria-checked')).toBe('true');
      for (const name of ['30 Days, part of Pro', 'All Time, part of Pro']) {
        const locked = screen.getByRole('radio', { name });
        expect(locked.getAttribute('data-locked')).toBe('true');
        expect(locked.querySelector('[data-pro-badge="mark"]')).not.toBeNull();
      }
      expect(screen.getByRole('note').textContent).toContain(
        'Free shows readers from the last 7 days. Pro shows 30 days and all time, and keeps them for 180 days.',
      );
    });

    it('opens the upgrade on a locked range instead of switching, and never reads it', async () => {
      setProForTests(true);
      sub.view = view('upgrade');
      api.apiReaderInsights.mockResolvedValue(FREE);
      render(<ReaderInsightsPanel {...props} />);
      fireEvent.click(await screen.findByRole('radio', { name: '30 Days, part of Pro' }));
      expect(sub.openUpgrade).toHaveBeenCalledWith({ owner: 'p:u0', limit: 'readerInsights' });
      fireEvent.click(screen.getByRole('radio', { name: 'All Time, part of Pro' }));
      expect(sub.openUpgrade).toHaveBeenCalledTimes(2);
      expect(screen.getByRole('radio', { name: '7 Days' }).getAttribute('aria-checked')).toBe(
        'true',
      );
      expect(api.apiReaderInsights).toHaveBeenCalledTimes(1);
      // The arrow keys stay on the ranges the plan has.
      fireEvent.keyDown(screen.getByRole('radiogroup', { name: 'Range' }), { key: 'ArrowRight' });
      expect(api.apiReaderInsights).toHaveBeenCalledTimes(1);
    });

    it('asks an admin for a team’s member', async () => {
      setProForTests(true);
      sub.view = view('ask_admin');
      api.apiReaderInsights.mockResolvedValue(FREE);
      render(<ReaderInsightsPanel {...props} />);
      fireEvent.click(await screen.findByRole('radio', { name: 'All Time, part of Pro' }));
      expect(sub.openAskAdmin).toHaveBeenCalledWith({ owner: 'p:u0', limit: 'readerInsights' });
      expect(sub.openUpgrade).not.toHaveBeenCalled();
    });

    it('brings the note to an Editor who cannot act on the owner’s plan, naming no plan', async () => {
      setProForTests(true);
      sub.view = view('none');
      api.apiReaderInsights.mockResolvedValue(FREE);
      render(<ReaderInsightsPanel {...props} />);
      const scroll = vi.fn();
      Element.prototype.scrollIntoView = scroll;
      fireEvent.click(await screen.findByRole('radio', { name: '30 Days, part of Pro' }));
      expect(sub.openUpgrade).not.toHaveBeenCalled();
      expect(scroll).toHaveBeenCalled();
      expect(document.activeElement?.hasAttribute('data-reader-pro-note')).toBe(true);
      expect(screen.getByRole('note').textContent).toBe(
        'Readers from the last 7 days are shown for this document.',
      );
    });

    it('locks nothing and shows no note on Pro', async () => {
      setProForTests(true);
      sub.view = view('upgrade');
      api.apiReaderInsights.mockResolvedValue(DATA);
      render(<ReaderInsightsPanel {...props} />);
      await screen.findByText('23 opens, 14 people, 61% reached the end');
      expect(document.querySelector('[data-locked]')).toBeNull();
      expect(screen.queryByRole('note')).toBeNull();
    });
  });

  it('names the tab’s pages on a document of many tabs', async () => {
    api.apiReaderInsights.mockResolvedValue({ ...DATA, readers: [] });
    render(<ReaderInsightsPanel {...props} manyTabs />);
    expect(await screen.findByRole('heading', { name: 'Slides of “Pitch”' })).toBeTruthy();
    expect(screen.getByText('Nobody signed in has opened it yet.')).toBeTruthy();
  });
});
