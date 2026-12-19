// @vitest-environment jsdom

// Reader Insights' panel (docs/specs/012-collaboration/reader-insights.md "The tool"; blueprint RI17 to RI19): the
// totals, each page's reach and time with the biggest drop, the named people and the link readers' line, the range,
// the switch, and every other state: loading, failed, no readers yet, and not on the owner's tier.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReaderInsightsResponse } from '@livedocuments/api-schema';

const api = vi.hoisted(() => ({
  apiReaderInsights: vi.fn(),
  apiSetReaderInsights: vi.fn(),
}));
vi.mock('@/lib/api/reader-insights', () => api);
const toast = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock('@/hooks/ui/useToast', () => ({ useToast: () => toast }));

import { ReaderInsightsPanel } from './ReaderInsightsPanel';

const NOW = Date.now();
const DATA: ReaderInsightsResponse = {
  on: true,
  included: true,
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
});

describe('ReaderInsightsPanel', () => {
  it('shows the totals, each slide’s reach and time, the biggest drop and the people', async () => {
    api.apiReaderInsights.mockResolvedValue(DATA);
    render(<ReaderInsightsPanel {...props} />);
    expect(screen.getByRole('status', { name: 'Loading Reader Insights' })).toBeTruthy();
    expect(await screen.findByText('23 opens, 14 people, 61% reached the end')).toBeTruthy();
    expect(api.apiReaderInsights).toHaveBeenCalledWith(props.who, 'd1', '30d', 't1');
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
    fireEvent.click(screen.getByRole('radio', { name: '7 Days' }));
    await waitFor(() =>
      expect(api.apiReaderInsights).toHaveBeenLastCalledWith(props.who, 'd1', '7d', 't1'),
    );
    fireEvent.click(screen.getByRole('radio', { name: 'All Time' }));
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
    expect(await screen.findByText('No opens in the last 30 days.')).toBeTruthy();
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

  it('offers no range or switch where the owner’s tier lacks it', async () => {
    api.apiReaderInsights.mockResolvedValue({ ...DATA, included: false, owner: 'p:u0' });
    render(<ReaderInsightsPanel {...props} />);
    expect(await screen.findByRole('heading', { name: 'See Who Read It' })).toBeTruthy();
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('names the tab’s pages on a document of many tabs', async () => {
    api.apiReaderInsights.mockResolvedValue({ ...DATA, readers: [] });
    render(<ReaderInsightsPanel {...props} manyTabs />);
    expect(await screen.findByRole('heading', { name: 'Slides of “Pitch”' })).toBeTruthy();
    expect(screen.getByText('Nobody signed in has opened it yet.')).toBeTruthy();
  });
});
