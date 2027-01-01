// What waits to be published (docs/specs/013-workspace/automations.md "Publish Site", "Conditions of its own"): the
// site's own changes, by the fingerprints the panel counts, and the connected sources whose content differs from what
// is live, read as whoever asks. In words, for a message.

import { changedParts, fingerprints, type BuildManifest } from '@livesites/site-build';
import type { ConnectedReader } from '@liveworkspace/connected-content';
import { publishedConnected, readConnected } from '../connected/publish-connected';
import type { ShownSources } from '../connected/source-check';
import { ensurePublishSchema } from './publish-schema';
import { badgeShown, savedSite, type PublishContext } from './publish-service';

// `shown`: absent from a build made before a rule's sources were checked (connected/source-check.ts).
type Stored = BuildManifest & { badge?: boolean; shown?: ShownSources };
export type Live = { manifest: Stored; badge: boolean };

/** The live build's manifest, or null for a site that isn't live. */
export async function liveManifest(pc: PublishContext): Promise<Live | null> {
  await ensurePublishSchema(pc.db);
  const reg = await pc.registry.site(pc.siteId);
  if (reg?.state !== 'live' || !reg.buildId) return null;
  const row = await pc.db
    .prepare('SELECT manifest FROM publish_builds WHERE id = ?')
    .bind(reg.buildId)
    .first<{ manifest: string }>();
  if (!row) return null;
  try {
    const manifest = JSON.parse(row.manifest) as Stored;
    return manifest.fingerprints ? { manifest, badge: badgeShown(pc, reg) } : null;
  } catch {
    return null;
  }
}

/** The site's own parts that differ from what is live (every page, with nothing live). */
export async function siteParts(pc: PublishContext, live: Live | null): Promise<string[]> {
  const site = await savedSite(pc.db, pc.siteId);
  if (!site) return [];
  const parts = changedParts(live?.manifest.fingerprints ?? null, fingerprints(site), site.pages);
  if (live && live.manifest.badge !== undefined && live.manifest.badge !== live.badge)
    parts.push('“Built with livesites”');
  return parts;
}

/** The connected sources whose content differs from what is live, by name; `unread` when any couldn't be read. */
export async function sourceParts(
  pc: PublishContext,
  live: Live,
  reader: ConnectedReader | null,
): Promise<{ parts: string[]; unread: boolean }> {
  const site = await savedSite(pc.db, pc.siteId);
  const shown = site ? publishedConnected(site) : [];
  if (!site || shown.length === 0) return { parts: [], unread: false };
  const { content, unread } = await readConnected(site, reader);
  const was = live.manifest.connected ?? {};
  const names = new Set<string>();
  for (const section of shown) {
    const now = content[section.id]?.version;
    // A section added since is its page's change, counted there.
    if (now !== undefined && was[section.id] !== undefined && was[section.id] !== now)
      names.add(section.source.name ? `“${section.source.name}”` : 'connected content');
  }
  return { parts: [...names], unread: unread > 0 };
}

const NAMED_MAX = 6;
const LIST = new Intl.ListFormat('en-GB');

/** "Home, Menu and the Theme": the first few, and how many more. */
export function partWords(parts: readonly string[]): string {
  if (parts.length <= NAMED_MAX) return LIST.format(parts);
  const left = parts.length - (NAMED_MAX - 1);
  return LIST.format([...parts.slice(0, NAMED_MAX - 1), `${left} more`]);
}
