// An agent's Pages calls (docs/specs/024-agents/pages-for-agents.md): change_pages on the MCP and
// `page set` on the CLI. Each finds the
// tab ("Which tab"), sends one request to the pages route, and answers what it did or why not,
// in the same words on both doors.
import { ApiError, type ApiClient } from '@liveworkspace/api-client';
import { defaultTabOf, tabIdNamed } from '@liveworkspace/agent-verbs/tab-named';
import {
  CLIENT_HEADER,
  type SiteResponse,
  type PagesAnswer,
  type PageChangeInput,
  type TabResponse,
} from '@livesites/api-schema';
import type { Tab } from '@livesites/design';
import { apiRefusalOf } from '../api-refusal';
import { tabPath } from '../verbs/shared';

export type PagesRefused = { ok: false; code: string; message: string; change?: number };
export type PagesDone = { ok: true; siteId: string; tabId: string } & PagesAnswer;
type PagesDoor = 'mcp' | 'cli';

const sitePath = (id: string) => `/sites/${encodeURIComponent(id)}`;

export const refusedBy = (err: unknown): PagesRefused => {
  if (err instanceof ApiError && err.status < 500) {
    let body: { message?: unknown; change?: unknown } = {};
    try {
      body = JSON.parse(err.body) as typeof body;
    } catch {
      /* not JSON: the generic words */
    }
    if (err.code && typeof body.message === 'string')
      return {
        ok: false,
        code: err.code,
        message: body.message,
        ...(typeof body.change === 'number' ? { change: body.change } : {}),
      };
  }
  const known = apiRefusalOf(err);
  if (!known) throw err;
  return { ok: false, ...known };
};

/** The tab a Pages call acts on: the one named, else the site's first tab. Every tab holds pages. */
export async function pagesTabOf(
  api: ApiClient,
  siteId: string,
  tabId: string | undefined,
): Promise<{ tabId: string; tab: Tab } | PagesRefused> {
  try {
    const id = tabId ?? (await firstTabId(api, siteId));
    if (id === null)
      return { ok: false, code: 'tab_needed', message: 'This site has no tab you can reach.' };
    const { tab } = await api.json<TabResponse>(tabPath(siteId, id));
    return { tabId: id, tab };
  } catch (err) {
    // A tab the site does not hold answers a bare 404, which reads as "no such site"; the site is read
    // to name its tabs, as read_site and update_site do.
    if (tabId !== undefined && err instanceof ApiError && err.status === 404) {
      const missing = await missingTab(api, siteId, tabId);
      // A name one tab alone has: that tab, by its id.
      if (missing && 'named' in missing) return pagesTabOf(api, siteId, missing.named);
      if (missing) return missing;
    }
    return refusedBy(err);
  }
}

// The tab a name one tab alone has (@liveworkspace/agent-verbs/tab-named), else the refusal for a tab id the site does
// not hold, naming its tabs; null when the site cannot be read either
// (then the site is what is missing) or does hold the tab.
async function missingTab(
  api: ApiClient,
  siteId: string,
  tabId: string,
): Promise<PagesRefused | { named: string } | null> {
  try {
    const { site: siteItem } = await api.json<SiteResponse>(sitePath(siteId));
    const tabs = siteItem.tabs.filter((t) => !t.outOfScope);
    if (tabs.some((t) => t.id === tabId)) return null;
    const named = tabIdNamed(tabs, tabId);
    if (named !== undefined) return { named };
    return {
      ok: false,
      code: 'unknown_tab',
      message: `No tab "${tabId}" in this site. Tabs: ${tabs.map((t) => `${t.name} (${t.id})`).join(', ')}.`,
    };
  } catch {
    return null;
  }
}

async function firstTabId(api: ApiClient, siteId: string): Promise<string | null> {
  const { site: siteItem } = await api.json<SiteResponse>(sitePath(siteId));
  const tabs = [...siteItem.tabs].sort((a, b) => a.orderIndex - b.orderIndex);
  return defaultTabOf(tabs)?.id ?? null;
}

/** One request to the pages route for a tab already known (style_site restyles each tab it read from the site),
 *  answered as changePages answers. */
export async function sendPageChanges(
  api: ApiClient,
  siteId: string,
  tabId: string,
  body: { pages: PageChangeInput[] },
  door: PagesDoor,
): Promise<PagesDone | PagesRefused> {
  try {
    const answer = await api.json<PagesAnswer>(`${tabPath(siteId, tabId)}/pages`, {
      method: 'POST',
      headers: { [CLIENT_HEADER]: door },
      body: JSON.stringify(body),
    });
    return { ok: true, siteId, tabId, ...answer };
  } catch (err) {
    return refusedBy(err);
  }
}

/** change_pages / `page set`: up to 50 page changes as one edit. */
export async function changePages(
  api: ApiClient,
  siteId: string,
  input: { tabId?: string; changes: PageChangeInput[] },
  door: PagesDoor,
): Promise<PagesDone | PagesRefused> {
  const found = await pagesTabOf(api, siteId, input.tabId);
  if ('ok' in found) return found;
  return sendPageChanges(api, siteId, found.tabId, { pages: input.changes }, door);
}
