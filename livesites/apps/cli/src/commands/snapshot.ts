// A site as `pull` reads it (docs/specs/015-api/blueprints/cli.md "Pull and push"): its envelope fields, then
// every tab's plain read with its ETag revision, in `orderIndex` order, each hashed as written.

import { tabPath, type VerbContext } from '@livesites/agent-verbs';
import { revOfEtag, type SiteResponse, type TabResponse } from '@livesites/api-schema';
import type { Tab } from '@livesites/design';
import { CliError } from '../output/cli-error';
import { EXIT } from '@liveworkspace/cli-kit/exit-codes';
import { tabHashes, type PulledTab } from '../sync/pull-file';

type SiteSnapshot = {
  site: { id: string; name: string };
  // Each with its per-design folder when it has one.
  tabs: Tab[];
  pulled: Record<string, PulledTab>;
};

export async function readSiteSnapshot(ctx: VerbContext, siteId: string): Promise<SiteSnapshot> {
  const { site: siteItem } = await ctx.api.json<SiteResponse>(
    `/sites/${encodeURIComponent(siteId)}`,
  );
  const ordered = [...siteItem.tabs].sort((a, b) => a.orderIndex - b.orderIndex);
  const tabs: Tab[] = [];
  const pulled: Record<string, PulledTab> = {};
  for (const summary of ordered) {
    const { body, etag } = await ctx.api.text(tabPath(siteItem.id, summary.id));
    const rev = revOfEtag(etag);
    if (rev === null)
      throw new CliError({
        exit: EXIT.failure,
        code: 'no_revision',
        message: `the host named no revision for tab ${JSON.stringify(summary.name)}`,
      });
    const tab = {
      ...(JSON.parse(body) as TabResponse).tab,
      ...(summary.folder ? { folder: summary.folder } : {}),
    };
    tabs.push(tab);
    pulled[summary.id] = { rev, ...(await tabHashes(tab)) };
  }
  return {
    site: { id: siteItem.id, name: siteItem.name },
    tabs,
    pulled,
  };
}
