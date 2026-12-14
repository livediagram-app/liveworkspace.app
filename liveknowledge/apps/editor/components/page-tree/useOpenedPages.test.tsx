// @vitest-environment jsdom
// What a reader opens in the page tree (knowledgebases-and-pages.md "The page tree"): nothing at first, then what they
// open, kept per knowledgebase across a reload (Work Tracker 1486).
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { openParentsOf } from '@/lib/page-tree-open';
import { useOpenedPages } from './useOpenedPages';

beforeEach(() => window.localStorage.clear());

describe('useOpenedPages', () => {
  it('opens nothing by default', () => {
    const { result } = renderHook(() => useOpenedPages('k1'));
    expect(result.current.opened.size).toBe(0);
  });

  it('keeps what the reader opens across a reload, and lets them close it again', () => {
    const first = renderHook(() => useOpenedPages('k1'));
    act(() => first.result.current.onSetOpen('a', true));
    expect([...first.result.current.opened]).toEqual(['a']);
    first.unmount();

    const reloaded = renderHook(() => useOpenedPages('k1'));
    expect([...reloaded.result.current.opened]).toEqual(['a']);
    act(() => reloaded.result.current.onSetOpen('a', false));
    expect(reloaded.result.current.opened.size).toBe(0);
    reloaded.unmount();
    expect(renderHook(() => useOpenedPages('k1')).result.current.opened.size).toBe(0);
  });

  it('changes nothing for a page already as asked', () => {
    const { result } = renderHook(() => useOpenedPages('k1'));
    const before = result.current.opened;
    act(() => result.current.onSetOpen('a', false));
    expect(result.current.opened).toBe(before);
  });

  it('keeps each knowledgebase its own, read again when another opens', () => {
    const { result, rerender } = renderHook(({ id }) => useOpenedPages(id), {
      initialProps: { id: 'k1' },
    });
    act(() => result.current.onSetOpen('a', true));
    rerender({ id: 'k2' });
    expect(result.current.opened.size).toBe(0);
    rerender({ id: 'k1' });
    expect([...result.current.opened]).toEqual(['a']);
  });

  it('creating a subpage opens its parent in the tree on screen, and only in its own knowledgebase', () => {
    const { result } = renderHook(() => useOpenedPages('k1'));
    const pages = [{ id: 'a' }, { id: 'b', parent: 'a' }, { id: 'new', parent: 'b' }];
    act(() => openParentsOf('k1', pages, ['new']));
    expect([...result.current.opened].sort()).toEqual(['a', 'b']);
    const before = result.current.opened;
    act(() => openParentsOf('k2', pages, ['new']));
    expect(result.current.opened).toBe(before);
  });

  it('opens it even where this browser keeps nothing', () => {
    const { result } = renderHook(() => useOpenedPages('k1'));
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    try {
      act(() => openParentsOf('k1', [{ id: 'a' }, { id: 'new', parent: 'a' }], ['new']));
      expect([...result.current.opened]).toEqual(['a']);
    } finally {
      setItem.mockRestore();
    }
  });

  it('opens the first page by default; a reader who closes it keeps it closed across a reload (Work Tracker 1489)', () => {
    const first = renderHook(() => useOpenedPages('k1', 'a'));
    expect([...first.result.current.opened]).toEqual(['a']);
    const before = first.result.current.opened;
    act(() => first.result.current.onSetOpen('a', true));
    expect(first.result.current.opened).toBe(before);
    act(() => first.result.current.onSetOpen('a', false));
    expect(first.result.current.opened.has('a')).toBe(false);
    first.unmount();

    const reloaded = renderHook(() => useOpenedPages('k1', 'a'));
    expect(reloaded.result.current.opened.has('a')).toBe(false);
    act(() => reloaded.result.current.onSetOpen('a', true));
    expect(reloaded.result.current.opened.has('a')).toBe(true);
    reloaded.unmount();
    expect(renderHook(() => useOpenedPages('k1', 'a')).result.current.opened.has('a')).toBe(true);
  });

  describe('the open page, revealed once (Work Tracker 1622)', () => {
    // Guides > (Setup > Steps, Deploy), Notes
    const pages = [
      { id: 'g' },
      { id: 's', parent: 'g' },
      { id: 'x', parent: 's' },
      { id: 'd', parent: 'g' },
      { id: 'n' },
    ];
    const hook = (
      activeId: string | null,
      list: readonly { id: string; parent?: string }[] = pages,
    ) =>
      renderHook(({ id, tabs }) => useOpenedPages('k1', null, tabs, id), {
        initialProps: { id: activeId, tabs: list },
      });

    it('opens the pages above a page opened by its link, and keeps them', () => {
      const { result, unmount } = hook('x');
      expect([...result.current.opened].sort()).toEqual(['g', 's']);
      unmount();
      // Written to this browser like any other open.
      expect([...renderHook(() => useOpenedPages('k1')).result.current.opened].sort()).toEqual([
        'g',
        's',
      ]);
    });

    it('lets the reader close the open page’s parent, and a render or a sync does not open it again', () => {
      const { result, rerender } = hook('x');
      act(() => result.current.onSetOpen('s', false));
      act(() => result.current.onSetOpen('g', false));
      expect(result.current.opened.size).toBe(0);
      // A sync: a new list, the same tree.
      rerender({ id: 'x', tabs: pages.map((p) => ({ ...p })) });
      expect(result.current.opened.size).toBe(0);
      rerender({ id: 'x', tabs: pages });
      expect(result.current.opened.size).toBe(0);
    });

    it('opens a page the reader moves to one level deep, its subpages’ own subpages closed', () => {
      const { result, rerender } = hook('n');
      act(() => result.current.onSetOpen('s', true));
      expect(result.current.opened.has('s')).toBe(true);
      rerender({ id: 'g', tabs: pages });
      expect([...result.current.opened]).toEqual(['g']);
    });

    it('reveals again when the open page moves under another page', () => {
      const { result, rerender } = hook('x');
      act(() => result.current.onSetOpen('g', false));
      act(() => result.current.onSetOpen('s', false));
      const moved = pages.map((p) => (p.id === 'x' ? { id: 'x', parent: 'd' } : p));
      rerender({ id: 'x', tabs: moved });
      expect([...result.current.opened].sort()).toEqual(['d', 'g']);
    });

    it('opens the first page it loads on as it was left, and only its ancestors', () => {
      window.localStorage.setItem(
        'liveknowledge:v3:page-tree-opened',
        JSON.stringify({ k1: ['s'] }),
      );
      // The open page arrives before the list: its ancestors are revealed once the list comes.
      const { result, rerender } = hook('g', []);
      expect([...result.current.opened]).toEqual(['s']);
      rerender({ id: 'g', tabs: pages });
      expect([...result.current.opened]).toEqual(['s']);
      // No open page reveals nothing and keeps the last one for the next move.
      rerender({ id: null, tabs: pages });
      rerender({ id: 'd', tabs: pages });
      expect([...result.current.opened]).toEqual(['s', 'g']);
    });

    it('opens one level deep from a chevron too', () => {
      const { result } = hook('n');
      act(() => result.current.onSetOpen('s', true));
      act(() => result.current.onSetOpen('g', true));
      expect([...result.current.opened]).toEqual(['g']);
    });

    it('starts again for another knowledgebase', () => {
      const { result, rerender } = renderHook(({ doc }) => useOpenedPages(doc, null, pages, 'x'), {
        initialProps: { doc: 'k1' },
      });
      act(() => result.current.onSetOpen('g', false));
      rerender({ doc: 'k2' });
      expect([...result.current.opened].sort()).toEqual(['g', 's']);
    });
  });
});
