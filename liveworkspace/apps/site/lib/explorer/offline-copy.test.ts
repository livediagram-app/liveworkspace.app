// @vitest-environment jsdom
// liveworkspace.app's copy of an app's Offline list (liveworkspace/docs/specs/004-index/one-explorer.md "Offline comes
// along", Work Tracker 2018): taken from the fragment only from the app's own address, dropped from the address
// always, and read and heard here.
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  encodeOfflineCarry,
  OFFLINE_CARRY_PARAM,
  readOfflineCopy,
  writeOfflineCopy,
} from '@liveworkspace/explorer/this-browser';
import { siteOfApp, type AppName } from '@liveworkspace/sites';
import { takeOfflineCarryOnArrival, useOfflineCopy } from './offline-copy';

const MAP = {
  id: 'm1',
  title: 'Untitled Mind Map',
  createdAt: 1,
  updatedAt: 2,
  lastOpenedAt: 3,
  trashedAt: null,
};
const FROM_APP = `${siteOfApp('livediagram').url}/document/m1`;
const land = (hash: string) =>
  window.history.replaceState(null, '', `/explorer?from=livediagram${hash}`);

afterEach(() => {
  localStorage.clear();
  window.history.replaceState(null, '', '/');
});

describe('takeOfflineCarryOnArrival', () => {
  it('keeps the app’s carry from the app’s own address and drops it from the address', () => {
    land(`#${OFFLINE_CARRY_PARAM}=${encodeOfflineCarry('livediagram', [MAP])}&tab=1`);
    expect(takeOfflineCarryOnArrival('livediagram', FROM_APP)).toBe(true);
    expect(readOfflineCopy('livediagram')?.items.map((i) => i.title)).toEqual([
      'Untitled Mind Map',
    ]);
    expect(window.location.hash).toBe('#tab=1');
    expect(window.location.search).toBe('?from=livediagram');
  });

  it('refuses a carry from anywhere else, for another app, or with no app, and still drops it', () => {
    const payload = encodeOfflineCarry('livediagram', [MAP]);
    for (const [app, referrer] of [
      ['livediagram', 'https://example.com/'],
      ['livediagram', ''],
      ['liveplanner', FROM_APP],
      [null, FROM_APP],
    ] as const) {
      land(`#${OFFLINE_CARRY_PARAM}=${payload}`);
      expect(takeOfflineCarryOnArrival(app, referrer)).toBe(false);
      expect(window.location.hash).toBe('');
    }
    expect(readOfflineCopy('livediagram')).toBeNull();
    // Not a carry the app made.
    land(`#${OFFLINE_CARRY_PARAM}=garbage`);
    expect(takeOfflineCarryOnArrival('livediagram', FROM_APP)).toBe(false);
  });

  it('does nothing without a carry', () => {
    land('#tab=1');
    expect(takeOfflineCarryOnArrival('livediagram', FROM_APP)).toBe(false);
    expect(window.location.hash).toBe('#tab=1');
  });
});

describe('useOfflineCopy', () => {
  it('reads the app’s copy and hears it change, one array per change', () => {
    const initialProps: { app: AppName | null } = { app: 'livediagram' };
    const { result, rerender } = renderHook(({ app }) => useOfflineCopy(app), { initialProps });
    expect(result.current).toEqual([]);
    act(() => {
      writeOfflineCopy({ app: 'livediagram', at: 1, n: 1, items: [MAP] });
    });
    const first = result.current;
    expect(first.map((i) => i.id)).toEqual(['m1']);
    rerender({ app: 'livediagram' });
    expect(result.current).toBe(first);
    rerender({ app: null });
    expect(result.current).toEqual([]);
  });
});
