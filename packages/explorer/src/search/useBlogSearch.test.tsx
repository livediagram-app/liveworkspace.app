import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import { SEARCH_DEBOUNCE_MS } from './match';
import { SearchPanel, type SearchEntry } from './SearchPanel';

// The blog in a Search panel (liveworkspace/docs/specs/010-site/site.md "Searching the Blog"). The index is kept for the
// page's life, so each test takes the modules fresh.
const guide = (slug: string, title: string, words = '') => ({
  slug,
  title,
  description: '',
  keywords: '',
  words,
  apps: ['livediagram'],
  updated: '2026-12-29',
  minutes: 4,
});
const answer = (list: unknown[]) => ({ ok: true, json: async () => list });
const settle = () => act(async () => {});
let hook: typeof import('./useBlogSearch');
beforeEach(async () => {
  vi.resetModules();
  vi.doMock('react', () => React);
  vi.stubGlobal('location', { host: 'www.livediagram.app' });
  hook = await import('./useBlogSearch');
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('useBlogSearch', () => {
  it('loads nothing until a query is long enough, then once', async () => {
    const fetch = vi.fn(async () => answer([guide('okrs', 'OKRs')]));
    vi.stubGlobal('fetch', fetch);
    const view = renderHook(({ q }) => hook.useBlogSearch(true, q), { initialProps: { q: '' } });
    view.rerender({ q: 'o' });
    expect(fetch).not.toHaveBeenCalled();
    expect(view.result.current).toEqual({ results: [], pending: false });
    view.rerender({ q: 'ok' });
    expect(view.result.current.pending).toBe(true);
    view.rerender({ q: 'okr' });
    await settle();
    expect(view.result.current).toEqual({
      pending: false,
      results: [
        { id: 'blog:okrs', title: 'OKRs', href: 'https://www.liveworkspace.app/blog/okrs' },
      ],
    });
    view.rerender({ q: 'zzz' });
    expect(view.result.current).toEqual({ results: [], pending: false });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('shows three and a row for all of them', async () => {
    vi.stubGlobal('fetch', async () =>
      answer(['a', 'b', 'c', 'd', 'e'].map((s) => guide(s, s.toUpperCase(), 'retro'))),
    );
    const view = renderHook(() => hook.useBlogSearch(true, 'retro'));
    await settle();
    expect(view.result.current.results.map((r) => r.title)).toEqual([
      'A',
      'B',
      'C',
      'All 5 Blog Articles',
    ]);
    expect(view.result.current.results[3]!.href).toBe('https://www.liveworkspace.app/blog?q=retro');
  });

  it('shows nothing when the index can’t be read, and tries again on the next change', async () => {
    const fetch = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(answer([guide('okrs', 'OKRs')]));
    vi.stubGlobal('fetch', fetch);
    const view = renderHook(({ q }) => hook.useBlogSearch(true, q), { initialProps: { q: 'ok' } });
    await settle();
    expect(view.result.current).toEqual({ results: [], pending: false });
    view.rerender({ q: 'okr' });
    await settle();
    expect(view.result.current.results).toHaveLength(1);
  });

  it('asks no live site from a page on this machine', async () => {
    const fetch = vi.fn(async () => answer([guide('okrs', 'OKRs')]));
    vi.stubGlobal('fetch', fetch);
    vi.stubGlobal('location', { host: 'localhost:3615' });
    const view = renderHook(() => hook.useBlogSearch(true, 'okr'));
    await settle();
    expect(view.result.current).toEqual({ results: [], pending: false });
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('the Explorer’s Search panel', () => {
  const entries: SearchEntry[] = [
    { id: 'h', group: 'help', label: 'Retro help', href: '/help/r/', newTab: true },
    { id: 's', group: 'settings', label: 'Retro setting', href: '/explorer?settings=r' },
  ];
  it('lists the blog after items, help and settings, and opens an article in a new tab', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', async () => answer([guide('retro', 'Sprint Retro')]));
    const open = vi.fn();
    vi.stubGlobal('open', open);
    const onOpen = vi.fn();
    render(
      <SearchPanel
        client={createFakeIndex({ items: [makeItem(1, { title: 'Retro board' })] }).client}
        itemHref={(i) => `/open/${i.id}`}
        entries={entries}
        searchBlog
        moreFor={() => [{ id: 'all', label: 'All Results', href: '/explorer/search' }]}
        onOpen={onOpen}
        onClose={vi.fn()}
      />,
    );
    await settle();
    fireEvent.change(screen.getByRole('combobox', { name: 'Search' }), {
      target: { value: 'retro' },
    });
    await act(async () => {
      vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
    });
    await settle();
    expect(screen.getAllByRole('group').map((g) => g.getAttribute('aria-label'))).toEqual([
      'Items',
      'Help',
      'Settings',
      'Blog',
      'More',
    ]);
    const row = within(screen.getByRole('group', { name: 'Blog' })).getByRole('option');
    expect(row.textContent).toBe('Sprint RetroBlog');
    fireEvent.click(row);
    expect(open).toHaveBeenCalledWith(
      'https://www.liveworkspace.app/blog/retro',
      '_blank',
      'noopener,noreferrer',
    );
    expect(onOpen).not.toHaveBeenCalled();
  });
});
