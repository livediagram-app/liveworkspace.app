// Where a workspace frame is, and its address (docs/specs/013-workspace/workbench-embeds.md "What renders", blueprint
// "The workspace frame", WB56). A place is an Explorer view or a site. Inside the frame each place has a path
// under /embed/workbench, walked by the frame's own history: Home is /embed/workbench/explorer, a folder
// /embed/workbench/explorer/folder/<id>, every other view its /explorer path under /embed/workbench, and a site
// /embed/workbench/site/<id>. The Explorer (@liveworkspace/explorer) itself keeps speaking its own /explorer
// hrefs; these functions translate both ways, so nothing inside it learns where it runs.

import { explorerPath, viewFromLocation, type ExplorerView } from '@liveworkspace/explorer';
import { WORKSPACE_FRAME_PAGE } from './workbench-frame-path';
import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';

export type WorkspacePlace =
  | { kind: 'explorer'; node: ExplorerView }
  | { kind: 'site'; siteId: string; tabId: string | null; shareCode: string | null };

const FRAME_PREFIX = '/embed/workbench';
const FOLDER_ROOT = `${WORKSPACE_FRAME_PAGE}/folder/`;
const SITE_ROOT = `${FRAME_PREFIX}/site/`;
// The editor's placeholder page name is never a site (lib/legacy-editor-path).
const NOT_A_SITE = 'placeholder';

const HOME: WorkspacePlace = { kind: 'explorer', node: { kind: 'home' } };

// A path segment, percent-escapes undone; null for a malformed one (a lone `%`), which names no folder or design.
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

export function workspaceFramePath(place: WorkspacePlace): string {
  if (place.kind === 'site') {
    const search = new URLSearchParams();
    if (place.shareCode) search.set('s', place.shareCode);
    if (place.tabId) search.set('tab', place.tabId);
    return withQuery(`${SITE_ROOT}${encodeURIComponent(place.siteId)}`, search);
  }
  const { node } = place;
  if (node.kind === 'home') return WORKSPACE_FRAME_PAGE;
  if (node.kind === 'folder') return `${FOLDER_ROOT}${encodeURIComponent(node.id)}`;
  return `${FRAME_PREFIX}${explorerPath(node)}`;
}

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

export function workspacePlaceOf(pathname: string, search: URLSearchParams): WorkspacePlace {
  if (pathname.startsWith(SITE_ROOT)) {
    const id = decoded(withoutTrailingSlashes(pathname.slice(SITE_ROOT.length)));
    if (!id || id.includes('/') || id === NOT_A_SITE) return HOME;
    return {
      kind: 'site',
      siteId: id,
      tabId: search.get('tab'),
      shareCode: search.get('s'),
    };
  }
  const route = explorerRouteOfFrame(pathname, search);
  if (!route) return HOME;
  return { kind: 'explorer', node: viewFromLocation(route.pathname, route.search) };
}

const sameOrigin = (url: URL, origin: string) => url.origin === origin;

// An app href (`/explorer/...`, `/site/<id>...`) as the frame path that shows it, or a frame path as itself; null
// for anything else (the wizard, help, sign-in, another site), which the frame does not hold.
export function framePathOfAppHref(href: string, origin: string): string | null {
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
  if (path.startsWith('/site/')) {
    const id = path.slice('/site/'.length);
    if (!id || id.includes('/') || id === NOT_A_SITE) return null;
    return withQuery(`${SITE_ROOT}${id}`, search);
  }
  return null;
}

// The new-design wizard: inside a workspace frame a new site is made in place instead (WB58).
export function isNewSiteHref(href: string, origin: string): boolean {
  const url = new URL(href, origin);
  return sameOrigin(url, origin) && withoutTrailingSlashes(url.pathname) === '/new';
}

// The same place in a full tab: Open in livesites.
export function appHrefOfPlace(place: WorkspacePlace): string {
  if (place.kind === 'explorer') return explorerPath(place.node);
  const path = `/site/${encodeURIComponent(place.siteId)}`;
  return place.shareCode ? `${path}?s=${encodeURIComponent(place.shareCode)}` : path;
}
