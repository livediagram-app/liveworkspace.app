// Offline on liveworkspace.app (liveworkspace/docs/specs/004-index/one-explorer.md "Offline on liveworkspace.app"): the
// pointers the apps send, as the Explorer's Offline: each in its own app, another browser's not opened, and every verb
// the app's action page, back to the Explorer as it was.
// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ListedOfflinePointer } from '@liveworkspace/index-client';
import { OTHER_BROWSER, pointerHost, useExplorerThisBrowser } from './useExplorerThisBrowser';

const pointer = (over: Partial<ListedOfflinePointer>): ListedOfflinePointer => ({
  id: 'd1',
  app: 'livediagram',
  kind: 'canvas',
  title: 'Map',
  updatedAt: 5,
  here: true,
  ...over,
});

const BACK = 'https://www.liveworkspace.app/explorer/offline';

describe('the pointers as Offline', () => {
  it('is nothing while there are none', () => {
    expect(pointerHost([], true, () => BACK)).toBeNull();
  });

  it('lists each once, in its own app, its last change its making too', () => {
    const host = pointerHost(
      [
        pointer({}),
        pointer({ id: 'p1', app: 'liveplanner', kind: 'plan', title: 'Plan', here: false }),
        pointer({ title: 'Map again', here: false }),
      ],
      true,
      () => BACK,
    )!;
    expect(host.items).toEqual([
      { id: 'd1', title: 'Map', createdAt: 5, updatedAt: 5, lastOpenedAt: null, trashedAt: null },
      { id: 'p1', title: 'Plan', createdAt: 5, updatedAt: 5, lastOpenedAt: null, trashedAt: null },
    ]);
    const [map, plan] = host.items;
    expect(host.elsewhere).toBe(true);
    expect(host.appOf!(map!)).toBe('livediagram');
    expect(host.appOf!(plan!)).toBe('liveplanner');
    expect(host.itemHref(map!)).toMatch(/livediagram\.app\/document\/d1$/);
    expect(host.unavailable!(map!)).toBeNull();
    expect(host.unavailable!(plan!)).toBe(OTHER_BROWSER);
    expect(host.unavailable!({ ...map!, id: 'gone' })).toBe(OTHER_BROWSER);
  });

  it('sends each verb to the item’s app’s action page, back here', () => {
    const go = vi.fn<(href: string) => void>();
    const host = pointerHost([pointer({})], true, () => BACK, go)!;
    const item = host.items[0]!;
    const sync = new URL(host.syncHref!(item));
    expect(sync.host).toMatch(/livediagram\.app$/);
    expect(sync.pathname).toBe('/offline-action');
    expect(Object.fromEntries(sync.searchParams)).toEqual({ do: 'sync', id: 'd1', return: BACK });
    void host.remove!(item);
    host.archive!(item);
    host.move!(item);
    expect(go.mock.calls.map(([href]) => new URL(href).searchParams.get('do'))).toEqual([
      'delete',
      'archive',
      'move',
    ]);
  });

  it('offers no Sync to a guest, who has no account to sync to', () => {
    expect(pointerHost([pointer({})], false, () => BACK)!.syncHref).toBeUndefined();
  });

  it('leaves for the action page by default', () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign });
    try {
      const host = pointerHost([pointer({})], true, () => BACK)!;
      void host.remove!(host.items[0]!);
      expect(assign).toHaveBeenCalledWith(expect.stringContaining('do=delete'));
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('useExplorerThisBrowser on liveworkspace.app', () => {
  it('is the pointers’ host, back to the page as it is', () => {
    window.history.replaceState(null, '', '/explorer/offline?from=livediagram');
    const { result } = renderHook(() => useExplorerThisBrowser(null, true, [pointer({})]));
    const host = result.current.thisBrowser!;
    const sync = new URL(host.syncHref!(host.items[0]!));
    expect(sync.searchParams.get('return')).toBe(window.location.href);
    expect(result.current.itemMenu).toBeUndefined();
  });
});

describe('useExplorerThisBrowser under an app’s address', () => {
  it('is the app’s own list, opened on its own address', () => {
    const { result } = renderHook(() =>
      useExplorerThisBrowser('livediagram', false, [pointer({})]),
    );
    const host = result.current.thisBrowser!;
    expect(host.items).toEqual([]);
    expect(host.elsewhere).toBeUndefined();
    expect(
      host.itemHref({ ...pointer({}), createdAt: 1, lastOpenedAt: null, trashedAt: null }),
    ).toBe('/document/d1');
  });
});
