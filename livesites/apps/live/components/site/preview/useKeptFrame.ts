'use client';
// The device the editor remembers for a site (site-frame.ts), followed: the Preview is a tab of its own, and a device
// picked in the editor beside it shows here too.
import { useMemo, useSyncExternalStore } from 'react';
import { parseFrame, type FrameDevice } from '../devices';
import { frameKey } from '../site-frame';

const subscribe = (tell: () => void) => {
  window.addEventListener('storage', tell);
  return () => window.removeEventListener('storage', tell);
};

function stored(siteId: string | null): string | null {
  if (!siteId) return null;
  try {
    return localStorage.getItem(frameKey(siteId));
  } catch {
    return null;
  }
}

export function useKeptFrame(siteId: string | null): FrameDevice | null {
  const raw = useSyncExternalStore(
    subscribe,
    () => stored(siteId),
    () => null,
  );
  return useMemo(() => parseFrame(raw), [raw]);
}
