// liveworkspace.app's copy of an app's Offline list (liveworkspace/docs/specs/004-index/one-explorer.md "Offline comes
// along", Work Tracker 2018). This origin can't read the app's storage, so the app's doors carry its list in the
// address's fragment; the page takes it as it lands, keeps it here, and shows it read-only.
import { useCallback, useSyncExternalStore } from 'react';
import {
  decodeOfflineCarry,
  offlineCopyKey,
  readOfflineCopy,
  subscribeOfflineCopy,
  takeOfflineCarry,
  writeOfflineCopy,
  type ThisBrowserItem,
} from '@liveworkspace/explorer/this-browser';
import type { AppName } from '@liveworkspace/sites';
import { appOfUrl } from './host';

/** Takes the fragment's carry as the page lands: kept only when it is `app`'s (the app the page is opened from) and
 *  the page was reached from that app's own address (`referrer`), so no other site can put items in someone's
 *  Explorer. The fragment is dropped from the address either way. True when a copy was kept. */
export function takeOfflineCarryOnArrival(
  app: AppName | null,
  referrer: string,
  location: Pick<Location, 'hash' | 'pathname' | 'search'> = window.location,
  history: Pick<History, 'replaceState' | 'state'> = window.history,
): boolean {
  const { payload, rest } = takeOfflineCarry(location.hash);
  if (payload === null) return false;
  history.replaceState(history.state, '', `${location.pathname}${location.search}${rest}`);
  if (!app || appOfUrl(referrer) !== app) return false;
  const carry = decodeOfflineCarry(payload, app);
  return carry ? writeOfflineCopy(carry) : false;
}

const NONE: readonly ThisBrowserItem[] = [];
const reads = new Map<AppName, { raw: string | null; items: readonly ThisBrowserItem[] }>();

function snapshot(app: AppName): readonly ThisBrowserItem[] {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(offlineCopyKey(app));
  } catch {
    return NONE;
  }
  const kept = reads.get(app);
  if (kept?.raw === raw) return kept.items;
  const items = raw ? (readOfflineCopy(app)?.items ?? NONE) : NONE;
  const next = { raw, items: items.length ? items : NONE };
  reads.set(app, next);
  return next.items;
}

/** The app's Offline copy on this origin (live items, newest change first), heard as it changes. Empty for no app
 *  and while prerendered. */
export function useOfflineCopy(app: AppName | null): readonly ThisBrowserItem[] {
  const subscribe = useCallback(
    (onChange: () => void) => (app ? subscribeOfflineCopy(app, onChange) : () => {}),
    [app],
  );
  return useSyncExternalStore(
    subscribe,
    () => (app ? snapshot(app) : NONE),
    () => NONE,
  );
}
