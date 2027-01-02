// The status the Publish panel, the editor and the dashboard read (docs/specs/040-publishing/publishing.md "The Publish
// panel"): what is live, its history, what waits to be published, the address and the domain.
import {
  changeList,
  countChanges,
  fingerprints,
  nameFrom,
  type BuildManifest,
} from '@livesites/site-build';
import type {
  BuildSummary,
  DnsRecord,
  DomainStatus,
  PageSpeed,
  PublishChange,
  PublishStatus,
} from '@livesites/api-schema/publish';
import { freeAddressBase, freeAddressUrl } from '@livesites/api-schema/publish';
import { DOMAIN_UNVERIFIED_RELEASE_MS, HISTORY_SHOWN, UNPUBLISHED_RELEASE_MS } from './constants';
import { ensurePublishSchema, type BuildRow } from './publish-schema';
import {
  badgeShown,
  freeHost,
  savedSite,
  urlOf,
  type PublishContext,
  type StoredManifest,
} from './publish-service';
import type { RegistrySite } from './registry-core';
import { rulesSaid } from './rules-said';

function pageSpeedOf(manifest: BuildManifest): PageSpeed[] {
  const pages = [...manifest.pages].sort((a, b) =>
    a.route === '/' ? -1 : b.route === '/' ? 1 : 0,
  );
  return pages.map((p) => ({
    route: p.route,
    title: p.title,
    bytes: p.htmlBytes + p.cssBytes + p.jsBytes + p.fontBytes,
    imageCount: p.imageCount,
    imageBytesPhone: p.imageBytesPhone,
    lcpMs: p.vitals.lcpMs,
    cls: p.vitals.cls,
    inpMs: p.vitals.inpMs,
    ratings: p.vitals.ratings,
    fixes: p.fixes,
  }));
}

/** What a rule's own publish did, for History (timed-changes.md "What people see"). */
function timedOf(row: BuildRow): Pick<BuildSummary, 'timed'> {
  if (!row.timed) return {};
  try {
    return { timed: JSON.parse(row.timed) as NonNullable<BuildSummary['timed']> };
  } catch {
    return {};
  }
}

function summaryOf(row: BuildRow, builds: Map<string, BuildRow>): BuildSummary {
  // A Roll Back has no files of its own unless something was laid over it: its speed is the build it went back to.
  const source =
    row.kind === 'rollback' && row.of_build && row.kept !== 1
      ? (builds.get(row.of_build) ?? row)
      : row;
  let speed: PageSpeed[];
  try {
    speed = pageSpeedOf(JSON.parse(source.manifest) as BuildManifest);
  } catch {
    speed = [];
  }
  return {
    id: row.id,
    at: row.at,
    by: row.by_name,
    kind: row.kind,
    ofBuild: row.of_build,
    pages: row.pages,
    bytes: row.bytes,
    kept: source.kept === 1,
    speed,
    ...timedOf(row),
  };
}

async function buildRows(db: D1Database, limit = 200): Promise<BuildRow[]> {
  const { results } = await db
    .prepare('SELECT * FROM publish_builds ORDER BY at DESC, rowid DESC LIMIT ?')
    .bind(limit)
    .all<BuildRow>();
  return results;
}

function domainOf(reg: RegistrySite | null): DomainStatus | null {
  if (!reg?.domain) return null;
  let records: DnsRecord[];
  try {
    records = reg.domain.records ? (JSON.parse(reg.domain.records) as DnsRecord[]) : [];
  } catch {
    records = [];
  }
  return {
    hostname: reg.domain.hostname,
    state: reg.domain.state,
    detail: reg.domain.detail,
    records,
    checkedAt: reg.domain.checkedAt,
    // Never Live yet: when the daily sweep releases it (custom-domains.md "A domain that never connects is released").
    releasesAt:
      reg.domain.verifiedAt === null && reg.domain.addedAt !== null
        ? reg.domain.addedAt + DOMAIN_UNVERIFIED_RELEASE_MS
        : null,
  };
}

export type StatusInput = {
  can: PublishStatus['can'];
  customDomainsAvailable: boolean;
  /** The site's name, for the suggestion when the site has none. */
  siteName: string;
};

export async function publishStatus(
  pc: PublishContext,
  input: StatusInput,
): Promise<PublishStatus> {
  await ensurePublishSchema(pc.db);
  const [reg, rows, current] = await Promise.all([
    pc.registry.site(pc.siteId),
    buildRows(pc.db),
    savedSite(pc.db, pc.siteId),
  ]);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const history = rows.slice(0, HISTORY_SHOWN).map((r) => summaryOf(r, byId));
  const liveRow = reg?.buildId ? (byId.get(reg.buildId) ?? null) : null;
  let changes: number | null = null;
  let changed: PublishChange[] | undefined;
  let skipped: string[] = [];
  let connected: Record<string, string> | undefined;
  if (liveRow) {
    try {
      const manifest = JSON.parse(liveRow.manifest) as StoredManifest;
      skipped = manifest.skipped;
      connected = manifest.connected;
      if (current) {
        const now = fingerprints(current);
        changes = countChanges(manifest.fingerprints, now);
        changed = changeList(manifest.fingerprints, now, current.pages);
        const badge = badgeShown(pc, reg);
        if (manifest.badge !== undefined && manifest.badge !== badge) {
          changes += 1;
          changed.push({ kind: 'badge' });
        }
      }
    } catch {
      changes = null;
      changed = undefined;
    }
  }
  const canHide = pc.pro !== false;
  return {
    state: reg ? reg.state : 'never',
    address: reg?.name
      ? {
          name: reg.name,
          host: freeHost(pc, reg.name),
          freeUrl: freeAddressUrl(pc.appOrigin, reg.name),
          url: urlOf(pc, reg),
        }
      : null,
    ...(reg?.state === 'unpublished' && reg.name && reg.unpublishedAt !== null
      ? { addressReleasesAt: reg.unpublishedAt + UNPUBLISHED_RELEASE_MS }
      : {}),
    liveBuild: liveRow ? summaryOf(liveRow, byId) : null,
    changes,
    ...(changed ? { changed } : {}),
    history,
    domain: domainOf(reg),
    customDomains: { available: input.customDomainsAvailable, included: pc.pro },
    can: input.can,
    badge: { shown: badgeShown(pc, reg), canHide },
    suggestion: nameFrom(current?.settings.name || input.siteName || 'my site'),
    sitesDomain: pc.sitesDomain,
    freeAddressBase: freeAddressBase(pc.appOrigin),
    skipped,
    ...(connected ? { connected } : {}),
    ...(await rulesSaid(pc.db)),
  };
}
