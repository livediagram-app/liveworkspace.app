// What a site's rules may name of it (docs/specs/013-workspace/automations.md "Steps of its own"): its sections, and
// the items and folders its published pages show, with the names they go by.
import { publishedConnected } from '../connected/publish-connected';
import { savedSite } from './publish-service';

export async function savedSiteRefs(
  db: D1Database,
  siteId: string,
): Promise<{ sections: ReadonlySet<string>; sources: ReadonlyMap<string, string> }> {
  const site = await savedSite(db, siteId);
  return {
    sections: new Set(site?.sections.map((s) => s.id)),
    sources: new Map(
      site ? publishedConnected(site).map((s) => [s.source.itemId, s.source.name ?? '']) : [],
    ),
  };
}
