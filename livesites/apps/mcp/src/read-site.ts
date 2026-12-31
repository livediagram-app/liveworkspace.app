// read_site (docs/specs/015-api/mcp-server.md §4.2; docs/specs/024-agents/site-views.md "Where
// views are made"): a site read as its site view, or its comment threads, fitted to a token budget. The stored
// elements on request (`format: "json"`), a PNG only with `image: true`.
import { defaultTabOf, tabIdNamed } from '@liveworkspace/mcp-kit/tab-named';
import { type SiteResponse, type TabResponse, type TabViewName } from '@livesites/api-schema';
import { ApiError, apiJson, apiText, clientFor } from './api';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { tabPreview } from './image-result';
import { laidOutPagesOf, resolvePage, type LaidOutPage, type Tab } from '@livesites/design';
import { READ_SITE_DEFAULT_BUDGET, listedTabsOf } from '@livesites/agent-verbs/mcp';
import { siteViewOf } from '@livesites/agent-verbs';
import type { Breakpoint } from '@livesites/design/site';
import { pictureAsked, sitePicture } from './site-picture';
import { deepLink, errorResult, textResult, viewResult, type ToolResult } from './tool-helpers';

type ReadSiteArgs = {
  siteId: string;
  tabId?: string;
  view?: TabViewName | 'site';
  budget?: number;
  ref?: string;
  all?: boolean;
  format?: 'view' | 'json';
  image?: boolean;
  // With image, one page alone (an id, a route, a place or a name).
  page?: string | number;
  // With image, the width a site's page is drawn at; Desktop when absent.
  breakpoint?: Breakpoint;
};

// `W/"41"` → 41.
export function revFromEtag(etag: string | null): number | null {
  const match = etag === null ? null : /^W\/"(\d+)"$/.exec(etag);
  return match ? Number(match[1]) : null;
}

function viewQuery(args: ReadSiteArgs, view: TabViewName, budget: number): string {
  const query = new URLSearchParams({ view, door: 'mcp', budget: String(budget) });
  if (args.all) query.set('all', '1');
  return query.toString();
}

// A view the api refused (a parameter it does not take): model-correctable, so a result in the api's words rather than
// a thrown error.
function refusedView(err: unknown): ToolResult | null {
  if (!(err instanceof ApiError) || (err.status !== 400 && err.status !== 404)) return null;
  let body: unknown;
  try {
    body = JSON.parse(err.body);
  } catch {
    return null;
  }
  const message: unknown =
    typeof body === 'object' && body !== null ? Reflect.get(body, 'message') : null;
  return typeof message === 'string' ? errorResult(message) : null;
}

export async function readSiteItem(
  env: Env,
  token: string,
  args: ReadSiteArgs,
): Promise<ToolResult> {
  const budget = args.budget ?? READ_SITE_DEFAULT_BUDGET;
  const asJson = args.format === 'json';
  const view = args.view ?? 'site';
  console.info('[mcp] read_site', {
    view: asJson ? 'json' : view,
    image: args.image === true,
    budget,
  });

  const { site: siteItem } = await apiJson<SiteResponse>(
    env,
    token,
    `/sites/${encodeURIComponent(args.siteId)}`,
  );
  const summary =
    args.tabId === undefined
      ? defaultTabOf(siteItem.tabs)
      : siteItem.tabs.find((t) => t.id === tabIdNamed(siteItem.tabs, args.tabId!));
  // An id, or a name one tab alone has; an unknown one is named back in the refusal below.
  const tabId = summary?.id ?? args.tabId;
  if (tabId === undefined) return errorResult('That site has no tabs.');
  // Every tab, in order, so a caller can read the others.
  const tabs = listedTabsOf(siteItem.tabs);
  if (!summary)
    return errorResult(
      `No tab "${tabId}" in this site. Tabs: ${tabs.map((t) => `${t.name} (${t.id})`).join(', ')}.`,
    );
  const tabPath = `/sites/${encodeURIComponent(siteItem.id)}/tabs/${encodeURIComponent(tabId)}`;
  const auth = { env, token, siteId: siteItem.id };

  // Both need the plain tab: the site view is made from it, and `format: "json"` is its stored elements.
  if (asJson || view === 'site') {
    const { tab } = await apiJson<TabResponse>(env, token, tabPath);
    const picture = args.image ? pictureOf(tab, args, auth) : null;
    if (typeof picture === 'string') return errorResult(picture);
    const about = { id: siteItem.id, name: siteItem.name, tabs, url: deepLink(env, siteItem.id) };
    let result: ToolResult;
    if (asJson) {
      result = textResult({
        ...about,
        tab: { id: tab.id, name: tab.name, rev: tab.rev, elements: tab.elements },
      });
    } else {
      const read = await siteViewOf(clientFor(env, token), siteItem.id, tab, {
        budget,
        ...(args.ref !== undefined ? { ref: args.ref } : {}),
      });
      if (!read.ok) return errorResult(read.message);
      result = viewResult(read.text, {
        ...about,
        tab: { id: tabId, name: summary.name, rev: read.rev, view },
      });
    }
    return picture ? { ...result, content: [...result.content, ...(await picture())] } : result;
  }

  let read: { text: string; etag: string | null };
  let plain: TabResponse | null;
  try {
    // The view and, for the preview, the plain tab, in parallel (VW48).
    [read, plain] = await Promise.all([
      apiText(env, token, `${tabPath}?${viewQuery(args, view, budget)}`),
      args.image ? apiJson<TabResponse>(env, token, tabPath) : null,
    ]);
  } catch (err) {
    const refused = refusedView(err);
    if (refused) return refused;
    throw err;
  }
  const rev = revFromEtag(read.etag);
  if (rev === null) throw new Error('read_site: the view came back without its tab revision');
  const result = viewResult(read.text, {
    id: siteItem.id,
    name: siteItem.name,
    tab: { id: tabId, name: summary.name, rev, view },
    tabs,
    url: deepLink(env, siteItem.id),
  });
  if (plain === null) return result;
  const picture = pictureOf(plain.tab, args, auth);
  if (typeof picture === 'string') return errorResult(picture);
  return { ...result, content: [...result.content, ...(await picture())] };
}

// What `image: true` asks to see, ready to draw, or a refusal in words. A tab that holds a site is drawn as its page
// (docs/specs/030-site/site-picture.md), never by the canvas renderer, which has no elements to draw in one.
function pictureOf(
  tab: Tab,
  args: ReadSiteArgs,
  auth: { env: Env; token: string; siteId: string },
): (() => ReturnType<typeof tabPreview>) | string {
  if (tab.site) {
    const asked = pictureAsked(tab.site, args);
    if (typeof asked === 'string') return asked;
    return () => sitePicture(auth.env, auth.token, { siteId: auth.siteId, tabId: tab.id }, asked);
  }
  const page = pageAsked(tab, args.page);
  if (typeof page === 'string') return page;
  // No site and nothing drawn (a site made by name alone): the canvas renderer would answer a blank board.
  if (tab.elements.length === 0)
    return async () => [{ type: 'text', text: 'No picture: this tab has no site yet.' }];
  return () => tabPreview(tab, auth, page);
}

// The page `page` names on the tab, laid out; undefined when none is asked for; a refusal in words when the
// tab has none by that name, naming the pages there are.
export function pageAsked(
  tab: Tab,
  ref: string | number | undefined,
): LaidOutPage | undefined | string {
  if (ref === undefined) return undefined;
  const pages = laidOutPagesOf(tab);
  const found = resolvePage(pages, ref);
  if (found) return pages.find((p) => p.id === found.id);
  const named = pages
    .map((p) => `${p.index + 1} ${p.id}${p.name ? ` "${p.name}"` : ''}`)
    .join(', ');
  return `No page "${ref}" on that tab. Pages: ${named}.`;
}
