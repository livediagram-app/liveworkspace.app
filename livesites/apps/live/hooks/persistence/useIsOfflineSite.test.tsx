// @vitest-environment jsdom
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useIsOfflineSite } from './useIsOfflineSite';

const offline = new Set<string>();
const synced = new Set<string>();
const listeners = new Set<(id: string) => void>();
vi.mock('@/lib/offline/offline-store', () => ({
  isOfflineId: async (id: string) => offline.has(id),
  isOfflineIdSync: (id: string) => synced.has(id),
  subscribeOfflineIds: (l: (id: string) => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
  },
}));

afterEach(() => {
  offline.clear();
  synced.clear();
});

// Offline Mode (docs/specs/006-site/offline-mode.md).
describe('useIsOfflineSite', () => {
  it('seeds from the sync cache, then settles on the async check', async () => {
    synced.add('a');
    const { result } = renderHook(() => useIsOfflineSite('a'));
    expect(result.current).toBe(true);
    await waitFor(() => expect(result.current).toBe(false));
  });

  it('confirms an offline design the sync cache had not seen', async () => {
    offline.add('b');
    const { result } = renderHook(() => useIsOfflineSite('b'));
    await waitFor(() => expect(result.current).toBe(true));
  });

  it('is false the moment there is no site', async () => {
    offline.add('c');
    const initialProps: { id: string | null } = { id: 'c' };
    const { result, rerender } = renderHook(({ id }) => useIsOfflineSite(id), {
      initialProps,
    });
    await waitFor(() => expect(result.current).toBe(true));
    rerender({ id: null });
    expect(result.current).toBe(false);
  });

  // docs/specs/006-site/offline-mode.md "Syncing in place": Sync Site flips it with no reload.
  it('follows the site leaving the store', async () => {
    offline.add('c');
    const { result } = renderHook(() => useIsOfflineSite('c'));
    await waitFor(() => expect(result.current).toBe(true));
    offline.delete('c');
    listeners.forEach((l) => l('c'));
    await waitFor(() => expect(result.current).toBe(false));
  });
});
