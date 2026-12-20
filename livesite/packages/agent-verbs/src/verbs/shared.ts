// What the read verbs share: the list limits, dates, and reading a design's tabs.

import { resolveDesign, resolveTab, type ResolvedDesign, type TabSummary } from '../addressing';
import type { VerbContext } from '../define';

export {
  columns,
  day,
  LIST_DEFAULT_LIMIT,
  LIST_MAX_LIMIT,
  minute,
  moreLine,
} from '@liveworkspace/agent-verbs/listing';

type DesignWithTabs = ResolvedDesign & {
  tabs: TabSummary[];
};

// The design a command names, its share code applied, with its tabs.
export async function designOf(ctx: VerbContext, site: string): Promise<DesignWithTabs> {
  const resolved = await resolveDesign(ctx.api, site, ctx.host, ctx.log);
  if (resolved.shareCode) ctx.useShareCode(resolved.shareCode);
  const { design } = await ctx.api.json<{
    design: { tabs: TabSummary[] };
  }>(`/designs/${encodeURIComponent(resolved.id)}`);
  return { ...resolved, tabs: design.tabs };
}

export async function tabOf(ctx: VerbContext, site: string, tab: string | undefined) {
  const design = await designOf(ctx, site);
  return { design, tab: resolveTab(design.tabs, tab, site, ctx.log) };
}

export const tabPath = (designId: string, tabId: string) =>
  `/designs/${encodeURIComponent(designId)}/tabs/${encodeURIComponent(tabId)}`;
