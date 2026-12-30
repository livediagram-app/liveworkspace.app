// What the read verbs share: the list limits, dates, and reading a site's tabs.

import { resolveSite, resolveTab, type ResolvedSite, type TabSummary } from '../addressing';
import type { VerbContext } from '../define';

export {
  columns,
  day,
  LIST_DEFAULT_LIMIT,
  LIST_MAX_LIMIT,
  minute,
  moreLine,
} from '@liveworkspace/agent-verbs/listing';

type SiteWithTabs = ResolvedSite & {
  tabs: TabSummary[];
};

// The site a command names, its share code applied, with its tabs.
export async function siteItemOf(ctx: VerbContext, site: string): Promise<SiteWithTabs> {
  const resolved = await resolveSite(ctx.api, site, ctx.host, ctx.log);
  if (resolved.shareCode) ctx.useShareCode(resolved.shareCode);
  const { site: siteItem } = await ctx.api.json<{
    site: { tabs: TabSummary[] };
  }>(`/sites/${encodeURIComponent(resolved.id)}`);
  return { ...resolved, tabs: siteItem.tabs };
}

export async function tabOf(ctx: VerbContext, site: string, tab: string | undefined) {
  const siteItem = await siteItemOf(ctx, site);
  return { site: siteItem, tab: resolveTab(siteItem.tabs, tab, site, ctx.log) };
}

export const tabPath = (siteId: string, tabId: string) =>
  `/sites/${encodeURIComponent(siteId)}/tabs/${encodeURIComponent(tabId)}`;
