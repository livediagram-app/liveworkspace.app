// An agent's site calls (docs/specs/024-agents/site-for-agents.md): the site view (read_site view "site", `site
// outline`), change_site / `site change` / `site start`, and publish_site / `site publish`. Each finds the tab, makes
// its requests and answers what it did or why not, in the same words on both doors.
import type { Tab } from '@livesites/design';
import { ApiError, type ApiClient } from '@liveworkspace/api-client';
import { tabIdNamed } from '@liveworkspace/agent-verbs/tab-named';
import {
  CLIENT_HEADER,
  type SiteResponse,
  type SiteAiResponse,
  type SiteChange,
  type SiteChangesAnswer,
  type TabResponse,
} from '@livesites/api-schema';
import type { PublishProblem, PublishStatus } from '@livesites/api-schema/publish';
import { SITE_TEMPLATES } from '@livesites/templates/site';
import { headerFactsOf, noSiteView, siteView, type SiteViewPublish } from '@livesites/site-views';
import { tabPath } from '../verbs/shared';
import { refusedBy, type SiteRefused } from './refused-by';

type Door = 'mcp' | 'cli';

const sitePath = (id: string) => `/sites/${encodeURIComponent(id)}`;

/** A change as an agent gives it: `start` may carry `describe`, the words Describe It sends through AI. */
export type SiteChangeInput =
  SiteChange | (Extract<SiteChange, { op: 'start' }> & { describe?: string });

/** The tab a site call acts on: the one named (an id, or a name one tab alone has), else the site's first tab. */
export async function siteTabIdOf(
  api: ApiClient,
  siteId: string,
  tabId: string | undefined,
): Promise<string | SiteRefused> {
  try {
    const { site: siteItem } = await api.json<SiteResponse>(sitePath(siteId));
    const tabs = siteItem.tabs
      .filter((t) => !t.outOfScope)
      .sort((a, b) => a.orderIndex - b.orderIndex);
    if (tabId === undefined) {
      const first = tabs[0];
      return first
        ? first.id
        : { ok: false, code: 'tab_needed', message: 'This site has no tab you can reach.' };
    }
    if (tabs.some((t) => t.id === tabId)) return tabId;
    const named = tabIdNamed(tabs, tabId);
    if (named !== undefined) return named;
    return {
      ok: false,
      code: 'unknown_tab',
      message: `No tab "${tabId}" in this site. Tabs: ${tabs.map((t) => `${t.name} (${t.id})`).join(', ')}.`,
    };
  } catch (err) {
    return refusedBy(err);
  }
}

/** The publish state for the view: the Publish panel's status, or why there is none. */
async function publishFor(api: ApiClient, siteId: string): Promise<SiteViewPublish> {
  try {
    const s = await api.json<PublishStatus>(`${sitePath(siteId)}/publish`);
    return {
      state: s.state,
      url: s.address?.url ?? null,
      changes: s.changes,
      canPublish: s.can.publish,
      canManage: s.can.manage,
    };
  } catch (err) {
    if (err instanceof ApiError && err.status === 503) return { off: 'publishing_off' };
    if (err instanceof ApiError && err.status < 500) return { off: 'not_shown' };
    throw err;
  }
}

export type SiteRead = {
  ok: true;
  siteId: string;
  tabId: string;
  rev: number;
  hasSite: boolean;
  text: string;
};

/** The site view of a tab as stored: from the api, or from a pull file, which has no publish state. */
export function tabSiteView(
  tab: Tab,
  input: { budget: number; ref?: string; publish?: SiteViewPublish },
): { ok: true; hasSite: boolean; text: string } | SiteRefused {
  if (!tab.site)
    return {
      ok: true,
      hasSite: false,
      text: noSiteView(SITE_TEMPLATES, headerFactsOf(tab).elements),
    };
  const view = siteView(tab.site, input);
  if ('unknownRef' in view)
    return {
      ok: false,
      code: 'ref_unknown',
      message: `No page or section "${view.unknownRef}" on this site. Pages: ${tab.site.pages
        .map((p, i) => `${i + 1} ${p.route} "${p.title}" (${p.id})`)
        .join(', ')}; or header, footer, or a section id from the site view.`,
    };
  return { ok: true, hasSite: true, text: view.text };
}

/** The site view of a tab already read, with the publish state beside it. */
export async function siteViewOf(
  api: ApiClient,
  siteId: string,
  tab: TabResponse['tab'],
  input: { budget: number; ref?: string },
): Promise<SiteRead | SiteRefused> {
  let publish: SiteViewPublish | undefined;
  try {
    publish = tab.site ? await publishFor(api, siteId) : undefined;
  } catch (err) {
    return refusedBy(err);
  }
  const view = tabSiteView(tab, { ...input, ...(publish ? { publish } : {}) });
  return view.ok ? { ...view, siteId, tabId: tab.id, rev: tab.rev } : view;
}

/** The site view of a tab (the site's first when none is named). */
export async function readSite(
  api: ApiClient,
  siteId: string,
  input: { tabId?: string; budget: number; ref?: string },
): Promise<SiteRead | SiteRefused> {
  const tabId = await siteTabIdOf(api, siteId, input.tabId);
  if (typeof tabId !== 'string') return tabId;
  let tab: TabResponse['tab'];
  try {
    ({ tab } = await api.json<TabResponse>(tabPath(siteId, tabId)));
  } catch (err) {
    return refusedBy(err);
  }
  return siteViewOf(api, siteId, tab, input);
}

export type SiteDone = { ok: true; siteId: string; tabId: string } & SiteChangesAnswer;

/** Describe It's words sent through AI (POST /api/site-ai, purpose site): its reply, read again by the route. */
async function described(
  api: ApiClient,
  siteId: string,
  words: string,
): Promise<string | SiteRefused> {
  try {
    const answer = await api.json<SiteAiResponse>('/site-ai', {
      method: 'POST',
      body: JSON.stringify({ siteId, purpose: 'site', words }),
    });
    return answer.reply;
  } catch (err) {
    return refusedBy(err);
  }
}

/** change_site / `site change` / `site start`: up to 50 site changes as one edit. */
export async function changeSite(
  api: ApiClient,
  siteId: string,
  input: { tabId?: string; changes: SiteChangeInput[] },
  door: Door,
): Promise<SiteDone | SiteRefused> {
  const tabId = await siteTabIdOf(api, siteId, input.tabId);
  if (typeof tabId !== 'string') return tabId;
  return changeSiteTab(api, siteId, tabId, input.changes, door);
}

/** change_site on a tab already known to be there (a site just made): no read of the site first. */
export async function changeSiteTab(
  api: ApiClient,
  siteId: string,
  tabId: string,
  input: SiteChangeInput[],
  door: Door,
): Promise<SiteDone | SiteRefused> {
  const changes: SiteChange[] = [];
  for (const [i, c] of input.entries()) {
    if (c.op === 'start' && 'describe' in c && typeof c.describe === 'string') {
      const { describe, ...rest } = c;
      const reply = await described(api, siteId, describe);
      if (typeof reply !== 'string') return { ...reply, change: i };
      changes.push({ ...rest, described: reply });
    } else changes.push(c);
  }
  try {
    const answer = await api.json<SiteChangesAnswer>(`${tabPath(siteId, tabId)}/site`, {
      method: 'POST',
      headers: { [CLIENT_HEADER]: door },
      body: JSON.stringify({ changes }),
    });
    return { ok: true, siteId, tabId, ...answer };
  } catch (err) {
    return refusedBy(err);
  }
}

export type SitePublished = {
  ok: true;
  siteId: string;
  state: string;
  url: string | null;
  changes: number | null;
  warnings: string[];
  lines: string[];
};

type PublishFailureBody = {
  error?: string;
  message?: string;
  problems?: { route: string | null; message: string }[];
};

/** publish_site / `site publish`: publish the site as the Publish panel does, or take it down. */
export async function publishSite(
  api: ApiClient,
  siteId: string,
  input: { name?: string; unpublish?: boolean },
): Promise<SitePublished | SiteRefused> {
  try {
    let status: PublishStatus;
    let warnings: string[] = [];
    if (input.unpublish) {
      status = await api.json<PublishStatus>(`${sitePath(siteId)}/publish/unpublish`, {
        method: 'POST',
      });
    } else {
      const done = await api.json<{ status: PublishStatus; warnings?: PublishProblem[] }>(
        `${sitePath(siteId)}/publish`,
        {
          method: 'POST',
          body: JSON.stringify(input.name ? { name: input.name } : {}),
        },
      );
      status = done.status;
      warnings = (done.warnings ?? []).map((w) =>
        w.route ? `${w.route}: ${w.message}` : w.message,
      );
    }
    const url = status.address?.url ?? null;
    return {
      ok: true,
      siteId,
      state: status.state,
      url,
      changes: status.changes,
      warnings,
      lines: [
        input.unpublish
          ? `- the site is ${status.state === 'unpublished' ? 'unpublished' : status.state}; its address is held for 30 days`
          : `+ the site is ${status.state}${url ? ` at ${url}` : ''}`,
      ],
    };
  } catch (err) {
    if (err instanceof ApiError && err.status < 500) {
      let body: PublishFailureBody = {};
      try {
        body = JSON.parse(err.body) as PublishFailureBody;
      } catch {
        /* not JSON */
      }
      if (body.error && body.message) {
        const problems = (body.problems ?? [])
          .slice(0, 10)
          .map((p) => `${p.route ?? 'the site'}: ${p.message}`);
        return {
          ok: false,
          code: body.error,
          message: problems.length ? `${body.message} ${problems.join(' ')}` : body.message,
        };
      }
    }
    return refusedBy(err);
  }
}
