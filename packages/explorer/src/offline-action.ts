// The app's action page for an Offline item (liveworkspace/docs/specs/004-index/one-explorer.md "Offline on
// liveworkspace.app"): the Explorer on liveworkspace.app can't write an app's browser storage, so its Sync, Delete,
// Move to Folder, Move to Archived and Bring Back (`unarchive`) on an Offline item are a top-level visit to the app,
// `<app origin>/offline-action?do=…&id=…&return=…`, which does that one thing there and goes straight back. Both sides
// read the address through these, so they can't drift. It is no Explorer page: the app draws it with
// @liveworkspace/workbench's OfflineActionPage.

import {
  isStagingHost,
  PLATFORM_SITE,
  platformOrigins,
  workspaceOriginFor,
} from '@liveworkspace/sites';

export const OFFLINE_ACTION_PATH = '/offline-action';
export const OFFLINE_ACTIONS = ['sync', 'delete', 'move', 'archive', 'unarchive'] as const;
export type OfflineAction = (typeof OFFLINE_ACTIONS)[number];

const DO_PARAM = 'do';
const ID_PARAM = 'id';
const RETURN_PARAM = 'return';
// An offline item's id is the app's own (a UUID): anything longer is no item.
const ID_MAX = 200;

/** The app's action page (`origin`, the app's own, as liveworkspace.app reaches it) asked to run `action` on item `id`,
 *  coming back to `returnTo` (the Explorer's address as it stands). */
export function offlineActionHref(
  origin: string,
  action: OfflineAction,
  id: string,
  returnTo: string,
): string {
  const params = new URLSearchParams({
    [DO_PARAM]: action,
    [ID_PARAM]: id,
    [RETURN_PARAM]: returnTo,
  });
  return `${origin}${OFFLINE_ACTION_PATH}?${params}`;
}

/** What an action page's address asks: one of the five, on an item. Null for anything else. */
export function readOfflineAction(search: string): { action: OfflineAction; id: string } | null {
  const params = new URLSearchParams(search);
  const action = params.get(DO_PARAM) as OfflineAction | null;
  const id = params.get(ID_PARAM);
  if (!action || !OFFLINE_ACTIONS.includes(action) || !id || id.length > ID_MAX) return null;
  return { action, id };
}

const isLocalHost = (host: string) => /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);

/** liveworkspace.app's origins, as an app's page on `host` knows them: staging's from a staging app, the local site
 *  (and its block's first port) on a dev stack, production's two hosts anywhere else. */
export function workspaceOriginsFor(host: string): Set<string> {
  const environment = isStagingHost(host)
    ? 'staging'
    : isLocalHost(host)
      ? 'development'
      : 'production';
  const origins = new Set(platformOrigins(environment));
  // The local stack's own address for the site (NEXT_PUBLIC_LOCAL_ORIGINS), where it isn't the block's first port.
  if (environment === 'development') origins.add(new URL(PLATFORM_SITE.url).origin);
  return origins;
}

function originOf(url: string | null | undefined): URL | null {
  if (!url) return null;
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

/** Where the page goes once done: `raw` when it is the Explorer on one of liveworkspace.app's origins, else
 *  liveworkspace.app's Offline, so the page is no open redirect. */
export function safeOfflineReturn(raw: string | null, host: string): string {
  const url = originOf(raw);
  const explorer =
    url !== null &&
    workspaceOriginsFor(host).has(url.origin) &&
    (url.pathname === '/explorer' || url.pathname.startsWith('/explorer/'));
  return explorer ? url.href : `${workspaceOriginFor(host)}/explorer/offline`;
}

/** Whether the page was opened from liveworkspace.app (its referrer's origin, which the site sends cross-origin), where
 *  the Explorer already asked: anything else asks first, so a link alone never deletes, syncs or brings back anything. */
export function fromWorkspace(referrer: string, host: string): boolean {
  const url = originOf(referrer);
  return url !== null && workspaceOriginsFor(host).has(url.origin);
}
