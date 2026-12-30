// Where a workspace frame is, and its address (each product's docs/specs/013-workspace/workbench-embeds.md "What
// renders", blueprint "The workspace frame", WB56). A place is an Explorer view or one of the product's items
// (`noun`, say `design`). Inside the frame each place has a path under /embed/workbench, walked by the frame's own
// history: Home is /embed/workbench/explorer, a folder /embed/workbench/explorer/folder/<id>, every other view its
// /explorer path under /embed/workbench, and an item /embed/workbench/<noun>/<id>. The Explorer
// (@liveworkspace/explorer) itself keeps speaking its own /explorer hrefs; these functions translate both ways, so
// nothing inside it learns where it runs.

import { explorerPath, viewFromLocation, type ExplorerView } from '@liveworkspace/explorer';
import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';
import { WORKSPACE_FRAME_PAGE } from '../workbench/workbench-frame-path';
import type { ItemIdKey } from './workbench-machine';

type ExplorerPlace = { kind: 'explorer'; node: ExplorerView };
type ItemPlace<Noun extends string> = {
  kind: Noun;
  tabId: string | null;
  shareCode: string | null;
} & Record<ItemIdKey<Noun>, string>;

export type WorkspacePlaceOf<Noun extends string> = ExplorerPlace | ItemPlace<Noun>;

const FRAME_PREFIX = '/embed/workbench';
const FOLDER_ROOT = `${WORKSPACE_FRAME_PAGE}/folder/`;
// The editor's placeholder page name is never an item (the products' lib/legacy-editor-path).
const NOT_AN_ITEM = 'placeholder';

const HOME: ExplorerPlace = { kind: 'explorer', node: { kind: 'home' } };

// A path segment, percent-escapes undone; null for a malformed one (a lone `%`), which names no folder or item.
function decoded(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

const withQuery = (path: string, search: URLSearchParams) => {
  const query = search.toString();
  return query ? `${path}?${query}` : path;
};

const sameOrigin = (url: URL, origin: string) => url.origin === origin;

const isExplorerPlace = (place: { kind: string }): place is ExplorerPlace =>
  place.kind === 'explorer';

// The /explorer route a frame path stands for, with its query (the lens's `q`, a team page's `folder`), or null for
// a path outside the frame's Explorer. What the Explorer reads its view from inside the frame.
export function explorerRouteOfFrame(
  pathname: string,
  search: URLSearchParams,
): { pathname: string; search: URLSearchParams } | null {
  const path = withoutTrailingSlashes(pathname);
  if (path === WORKSPACE_FRAME_PAGE) return { pathname: '/explorer/home', search };
  if (!path.startsWith(`${WORKSPACE_FRAME_PAGE}/`)) return null;
  if (path.startsWith(FOLDER_ROOT)) {
    const id = decoded(path.slice(FOLDER_ROOT.length));
    if (id === null) return { pathname: '/explorer/home', search };
    const folder = new URLSearchParams(search);
    folder.set('id', id);
    return { pathname: '/explorer/folder', search: folder };
  }
  return { pathname: path.slice(FRAME_PREFIX.length), search };
}

// The new-item wizard: inside a workspace frame a new item is made in place instead (WB58).
export function isNewItemHref(href: string, origin: string): boolean {
  const url = new URL(href, origin);
  return sameOrigin(url, origin) && withoutTrailingSlashes(url.pathname) === '/new';
}

export function createWorkspacePlaces<Noun extends string>(noun: Noun) {
  type Place = WorkspacePlaceOf<Noun>;
  const ITEM_ROOT = `${FRAME_PREFIX}/${noun}/`;
  const APP_ITEM_ROOT = `/${noun}/`;
  const idOf = (place: ItemPlace<Noun>) =>
    (place as Record<string, unknown>)[`${noun}Id`] as string;

  const itemPlace = (
    id: string,
    { tabId = null, shareCode = null }: { tabId?: string | null; shareCode?: string | null } = {},
  ): Place => ({ kind: noun, [`${noun}Id`]: id, tabId, shareCode }) as Place;

  function workspaceFramePath(place: Place): string {
    if (!isExplorerPlace(place)) {
      const search = new URLSearchParams();
      if (place.shareCode) search.set('s', place.shareCode);
      if (place.tabId) search.set('tab', place.tabId);
      return withQuery(`${ITEM_ROOT}${encodeURIComponent(idOf(place))}`, search);
    }
    const { node } = place;
    if (node.kind === 'home') return WORKSPACE_FRAME_PAGE;
    if (node.kind === 'folder') return `${FOLDER_ROOT}${encodeURIComponent(node.id)}`;
    return `${FRAME_PREFIX}${explorerPath(node)}`;
  }

  function workspacePlaceOf(pathname: string, search: URLSearchParams): Place {
    if (pathname.startsWith(ITEM_ROOT)) {
      const id = decoded(withoutTrailingSlashes(pathname.slice(ITEM_ROOT.length)));
      if (!id || id.includes('/') || id === NOT_AN_ITEM) return HOME;
      return itemPlace(id, { tabId: search.get('tab'), shareCode: search.get('s') });
    }
    const route = explorerRouteOfFrame(pathname, search);
    if (!route) return HOME;
    return { kind: 'explorer', node: viewFromLocation(route.pathname, route.search) };
  }

  // An app href (`/explorer/...`, `/<noun>/<id>...`) as the frame path that shows it, or a frame path as itself; null
  // for anything else (the wizard, help, sign-in, another site), which the frame does not hold.
  function framePathOfAppHref(href: string, origin: string): string | null {
    const url = new URL(href, origin);
    if (!sameOrigin(url, origin)) return null;
    const path = withoutTrailingSlashes(url.pathname);
    const search = url.searchParams;
    if (path === WORKSPACE_FRAME_PAGE || path.startsWith(`${FRAME_PREFIX}/`))
      return withQuery(path, search);
    if (path === '/explorer' || path === '/explorer/home')
      return withQuery(WORKSPACE_FRAME_PAGE, search);
    if (path === '/explorer/folder') {
      const id = search.get('id');
      if (!id) return withQuery(WORKSPACE_FRAME_PAGE, search);
      const rest = new URLSearchParams(search);
      rest.delete('id');
      return withQuery(`${FOLDER_ROOT}${encodeURIComponent(id)}`, rest);
    }
    if (path.startsWith('/explorer/')) return withQuery(`${FRAME_PREFIX}${path}`, search);
    if (path.startsWith(APP_ITEM_ROOT)) {
      const id = path.slice(APP_ITEM_ROOT.length);
      if (!id || id.includes('/') || id === NOT_AN_ITEM) return null;
      return withQuery(`${ITEM_ROOT}${id}`, search);
    }
    return null;
  }

  // The same place in a full tab: Open in the app.
  function appHrefOfPlace(place: Place): string {
    if (isExplorerPlace(place)) return explorerPath(place.node);
    const path = `${APP_ITEM_ROOT}${encodeURIComponent(idOf(place))}`;
    return place.shareCode ? `${path}?s=${encodeURIComponent(place.shareCode)}` : path;
  }

  // The place's view as the workbench hears and logs it: the noun, or the Explorer's own view name.
  function placeView(place: Place): string {
    return isExplorerPlace(place) ? place.node.kind : noun;
  }

  return {
    itemPlace,
    isItemPath: (path: string) => path.startsWith(ITEM_ROOT),
    workspaceFramePath,
    workspacePlaceOf,
    framePathOfAppHref,
    appHrefOfPlace,
    placeView,
  };
}

export type WorkspacePlaces<Noun extends string> = ReturnType<typeof createWorkspacePlaces<Noun>>;
