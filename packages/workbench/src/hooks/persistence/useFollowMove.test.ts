// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { noteMoved, tellStore } from '../../lib/offline/item-moves';
import { oneConversion } from '../../lib/offline/one-conversion';
import { useFollowMove } from './useFollowMove';

// Each product's docs/specs/006-*/offline-mode.md "Edits made while it moves": an item moved in another tab of this
// browser is followed in place.

const kept = new Set<string>();
const listeners = new Set<(id: string) => void>();
const tell = (id: string) => listeners.forEach((l) => l(id));

function follow(over: { serverStored?: boolean; hydrated?: boolean; itemId?: string | null } = {}) {
  const setServerStored = vi.fn();
  const onMoved = vi.fn();
  const hook = renderHook(() =>
    useFollowMove({
      itemId: 'a',
      hydrated: true,
      serverStored: false,
      ...over,
      setServerStored,
      subscribeOfflineIds: (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      isOfflineIdSync: (id) => kept.has(id),
      onMoved,
    }),
  );
  return { hook, setServerStored, onMoved };
}

beforeEach(() => tellStore({ name: 'app-offline', check: async () => {} }));
afterEach(() => {
  kept.clear();
  listeners.clear();
  localStorage.clear();
  tellStore(null);
});

describe('useFollowMove', () => {
  it('opens the room when the item went to the server, and closes it when it came here', () => {
    const toServer = follow();
    noteMoved('a', 'server');
    tell('a');
    expect(toServer.setServerStored).toHaveBeenCalledExactlyOnceWith(true);
    expect(toServer.onMoved).toHaveBeenCalledTimes(1);
    toServer.hook.unmount();
    const toHere = follow({ serverStored: true });
    kept.add('a');
    tell('a');
    expect(toHere.setServerStored).toHaveBeenCalledExactlyOnceWith(false);
  });

  it('leaves alone another item, one deleted here, one still loading and one it already shows', () => {
    const deleted = follow();
    tell('a');
    noteMoved('a', 'server');
    tell('b');
    const loading = follow({ hydrated: false });
    const there = follow({ serverStored: true });
    const none = follow({ itemId: null });
    deleted.hook.unmount();
    tell('a');
    for (const { setServerStored } of [deleted, loading, there, none])
      expect(setServerStored).not.toHaveBeenCalled();
  });

  it('leaves this tab’s own move to the tab that makes it', async () => {
    const own = follow();
    await oneConversion('a', async () => {
      noteMoved('a', 'server');
      tell('a');
    });
    expect(own.setServerStored).not.toHaveBeenCalled();
  });
});
