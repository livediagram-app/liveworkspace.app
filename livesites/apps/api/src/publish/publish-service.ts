// Publishing a site's site (docs/specs/040-publishing/publishing.md, blueprint publish-api.md "The publish, step by
// step"): read the saved site, gather its pictures and fonts, build it, upload the files, point the live address at
// them through the registry, prune old builds, and the status the Publish panel reads. Runs inside the site's
// Durable Object; everything it reaches is passed in, so tests run it over node's SQLite, an in-memory bucket and the
// registry's core.

import {
  defaultSiteTheme,
  googleFontsHref,
  parseSite,
  renderSitePage,
  themeFonts,
  type Site,
  setConceptDrawer,
} from '@livesites/design/site';
import {
  buildSite,
  countChanges,
  fingerprints,
  nameFrom,
  pictureAddresses,
  videoAddresses,
  siteOfTabs,
  type BuildManifest,
  type BuildProblem,
  type SiteRenderer,
} from '@livesites/site-build';
import { drawConcept } from '@livesites/design/concept-draw';
import type {
  BuildSummary,
  DnsRecord,
  DomainState,
  DomainStatus,
  PageSpeed,
  PublishError,
  PublishEvent,
  PublishProblem,
  PublishStatus,
} from '@livesites/api-schema/publish';
import {
  freeAddressBase,
  freeAddressKey,
  freeAddressOrigin,
  freeAddressUrl,
} from '@livesites/api-schema/publish';
import type { ConnectedReader } from '@liveworkspace/connected-content';
import { readConnected } from '../connected/publish-connected';
import {
  DOMAIN_UNVERIFIED_RELEASE_MS,
  HISTORY_SHOWN,
  HOUR_MS,
  KEEP_BUILDS,
  PUBLISH_PER_HOUR,
  UPLOAD_BATCH,
} from './constants';
import { ensureFonts } from './fonts';
import { ensurePictures, fetchWebPicture, mediaIdOf, type PictureSource } from './pictures';
import { ensureVideos, fetchWebVideo } from './videos';
import { ensurePublishSchema, type BuildRow } from './publish-schema';
import type { GoLive, GoLiveResult, RegistrySite, UnverifiedDomain } from './registry-core';

// A Concept Graphic section's picture is drawn by the canvas export's renderer (section-library.md "Concept graphics").
setConceptDrawer(drawConcept);

/** The registry's methods publishing calls: the Durable Object's stub, or its core in tests. */
export type RegistryApi = {
  site(siteId: string): Promise<RegistrySite | null>;
  siteOfHost(host: string): Promise<string | null>;
  checkName(name: string, siteId: string): Promise<{ ok: true } | { ok: false; reason: string }>;
  goLive(input: GoLive): Promise<GoLiveResult>;
  unpublish(siteId: string): Promise<RegistrySite | null>;
  changeName(
    siteId: string,
    name: string,
  ): Promise<{ ok: true; site: RegistrySite } | { ok: false; reason: string }>;
  setDomain(
    siteId: string,
    domain: {
      hostname: string;
      cfId: string | null;
      state: DomainState;
      detail: string | null;
      records: string | null;
    },
  ): Promise<{ ok: true; site: RegistrySite } | { ok: false; reason: 'taken' | 'not_published' }>;
  updateDomain(
    siteId: string,
    update: { state: DomainState; detail: string | null; records: string | null },
  ): Promise<RegistrySite | null>;
  removeDomain(siteId: string): Promise<RegistrySite | null>;
  setBadge(siteId: string, show: boolean): Promise<RegistrySite | null>;
  trash(siteId: string): Promise<RegistrySite | null>;
  untrash(siteId: string): Promise<RegistrySite | null>;
  unverifiedDomains(before: number, limit?: number): Promise<UnverifiedDomain[]>;
  releaseDomain(siteId: string, hostname: string): Promise<boolean>;
};

export type PublishContext = {
  db: D1Database;
  bucket: R2Bucket;
  registry: RegistryApi;
  siteId: string;
  /** The domain free addresses are under. */
  sitesDomain: string;
  /** The app's public origin (APP_BASE_URL): free addresses are paths on it (free-address.ts). */
  appOrigin: string;
  /** The site's owner (who the registry records), and as the subscription knows them. */
  owner: string;
  /** Whether the owner's tier has custom domains (and may hide the badge); null with Pro off (included). */
  pro: boolean | null;
  now: () => number;
  fetch: typeof fetch;
  pictures: Omit<PictureSource, 'web'>;
  /** Origins whose `/api/images/` addresses are this app's own pictures. */
  ownOrigins: readonly string[];
  render?: SiteRenderer;
  /** The person publishing's reader of connected sources (connected/reader-env.ts); null reads none. */
  connected?: ConnectedReader | null;
  /** The person check's Turnstile site key (TURNSTILE_SITE_KEY, hosting.md "The person check"), for the check page. */
  challengeSiteKey?: string;
};

type FailureExtra = { problems?: PublishProblem[]; retryAfter?: number; reason?: string };

export class PublishFailure extends Error {
  readonly error: PublishError;
  readonly status: number;
  readonly extra: FailureExtra;
  constructor(error: PublishError, message: string, status: number, extra: FailureExtra = {}) {
    super(message);
    this.error = error;
    this.status = status;
    this.extra = extra;
  }
}

// --- the site ------------------------------------------------------------------------------------------------------

/** The site's site as saved: the first tab that carries one, read through the model's parser. */
export async function savedSite(db: D1Database, siteId: string): Promise<Site | null> {
  const { results } = await db
    .prepare(
      `SELECT t.data FROM site_tabs dt JOIN tabs t ON t.id = dt.tab_id
        WHERE dt.site_id = ? ORDER BY dt.order_index`,
    )
    .bind(siteId)
    .all<{ data: string }>();
  const tabs: { site?: Site | null }[] = [];
  for (const r of results) {
    try {
      const data = JSON.parse(r.data) as { site?: unknown };
      if (data.site) tabs.push({ site: parseSite(data.site, defaultSiteTheme()) ?? null });
    } catch {
      // A tab that doesn't parse carries no site.
    }
  }
  return siteOfTabs(tabs);
}

// --- builds --------------------------------------------------------------------------------------------------------

const BASE32 = 'abcdefghijklmnopqrstuvwxyz234567';

export function newBuildId(prefix = 'b_'): string {
  const bytes = crypto.getRandomValues(new Uint8Array(20));
  return prefix + [...bytes].map((b) => BASE32[b % 32]).join('');
}

type StoredManifest = BuildManifest & { badge?: boolean };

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

function summaryOf(row: BuildRow, builds: Map<string, BuildRow>): BuildSummary {
  // A Roll Back has no files of its own: its speed is the build it went back to.
  const source = row.kind === 'rollback' && row.of_build ? (builds.get(row.of_build) ?? row) : row;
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
  };
}

async function buildRows(db: D1Database, limit = 200): Promise<BuildRow[]> {
  const { results } = await db
    .prepare('SELECT * FROM publish_builds ORDER BY at DESC, rowid DESC LIMIT ?')
    .bind(limit)
    .all<BuildRow>();
  return results;
}

// --- status --------------------------------------------------------------------------------------------------------

/** A free name's internal key (free-address.ts): the registry's hostname and the host's KV key, never a URL. */
function freeHost(pc: Pick<PublishContext, 'sitesDomain'>, name: string) {
  return freeAddressKey(name, pc.sitesDomain);
}

/** The primary address's URL: the custom domain while it is primary, else the free address. */
function urlOf(pc: Pick<PublishContext, 'sitesDomain' | 'appOrigin'>, reg: RegistrySite): string {
  const free = reg.name ? freeHost(pc, reg.name) : null;
  if (reg.name && (!reg.primary || reg.primary === free))
    return freeAddressUrl(pc.appOrigin, reg.name);
  return `https://${reg.primary ?? ''}`;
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
  site?: Site | null,
): Promise<PublishStatus> {
  await ensurePublishSchema(pc.db);
  const reg = await pc.registry.site(pc.siteId);
  const rows = await buildRows(pc.db);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const history = rows.slice(0, HISTORY_SHOWN).map((r) => summaryOf(r, byId));
  const liveRow = reg?.buildId ? (byId.get(reg.buildId) ?? null) : null;
  const current = site === undefined ? await savedSite(pc.db, pc.siteId) : site;
  let changes: number | null = null;
  let skipped: string[] = [];
  let connected: Record<string, string> | undefined;
  if (liveRow) {
    try {
      const manifest = JSON.parse(liveRow.manifest) as StoredManifest;
      skipped = manifest.skipped;
      connected = manifest.connected;
      if (current) {
        changes = countChanges(manifest.fingerprints, fingerprints(current));
        const badge = badgeShown(pc, reg);
        if (manifest.badge !== undefined && manifest.badge !== badge) changes += 1;
      }
    } catch {
      changes = null;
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
    liveBuild: liveRow ? summaryOf(liveRow, byId) : null,
    changes,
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
  };
}

function badgeShown(pc: Pick<PublishContext, 'pro'>, reg: RegistrySite | null): boolean {
  if (pc.pro === false) return true;
  return reg ? reg.showBadge : true;
}

// --- the publish ---------------------------------------------------------------------------------------------------

/** Publishes the site's saved site, calling `emit` at each step. Throws a PublishFailure when it stops; the live
 *  site is untouched until the registry has said yes. */
export async function publishSite(
  pc: PublishContext,
  input: { name?: string; by: string; byName: string | null },
  emit: (e: PublishEvent) => void,
): Promise<{ warnings: PublishProblem[]; buildId: string }> {
  await ensurePublishSchema(pc.db);
  const now = pc.now();
  const recent = await pc.db
    .prepare('SELECT COUNT(*) AS n, MIN(at) AS first FROM publish_builds WHERE at > ?')
    .bind(now - HOUR_MS)
    .first<{ n: number; first: number | null }>();
  if ((recent?.n ?? 0) >= PUBLISH_PER_HOUR) {
    const retryAfter = Math.max(1, Math.ceil(((recent?.first ?? now) + HOUR_MS - now) / 1000));
    throw new PublishFailure(
      'publish_limited',
      'This site has been published a lot in the last hour. Try again later.',
      429,
      {
        retryAfter,
      },
    );
  }
  const reg = await pc.registry.site(pc.siteId);
  if (reg && (reg.state === 'taken-down' || reg.state === 'suspended'))
    throw new PublishFailure('taken_down', "This site can't be published.", 403);
  if (!reg?.name) {
    const name = input.name?.trim().toLowerCase();
    if (!name)
      throw new PublishFailure('name_invalid', 'Choose an address first.', 400, {
        reason: 'length',
      });
    const check = await pc.registry.checkName(name, pc.siteId);
    if (!check.ok)
      throw check.reason === 'taken'
        ? new PublishFailure('name_taken', 'That address is taken. Try another.', 409)
        : new PublishFailure('name_invalid', "That address can't be used.", 400, {
            reason: check.reason,
          });
  }

  emit({ type: 'step', step: 'snapshot', detail: 'Reading the saved site' });
  const site = await savedSite(pc.db, pc.siteId);
  if (!site) throw new PublishFailure('not_a_site', 'This site has no site to publish.', 409);
  // Each step is sent as it starts and again with what it came to, which the panel ticks.
  emit({ type: 'step', step: 'snapshot', detail: 'Saved site read' });

  // Connected content: every source read again, as the person publishing (connected-content.md "Publishing").
  const sources = await readConnected(site, pc.connected ?? null);
  if (sources.problems.length)
    throw new PublishFailure(
      'checks_failed',
      sources.problems.length === 1
        ? sources.problems[0]!.message
        : `${sources.problems.length} connected sections couldn't be read.`,
      422,
      { problems: sources.problems },
    );
  const readCount = Object.keys(sources.content).length;
  if (readCount)
    emit({
      type: 'step',
      step: 'snapshot',
      detail: `Saved site and ${plural(readCount, 'connected source')} read`,
    });

  emit({ type: 'step', step: 'pictures', detail: 'Preparing pictures and fonts' });
  const addresses = [...pictureAddresses(site), ...sources.pictures];
  // A cover the person could read is the site's to publish, as the site's own placed pictures are.
  const coverIds = sources.pictures
    .map((a) => mediaIdOf(a, pc.ownOrigins))
    .filter((id): id is string => !!id);
  const placed = coverIds.length
    ? new Set([...pc.pictures.placed, ...coverIds])
    : pc.pictures.placed;
  const [pictures, fonts, videos] = await Promise.all([
    ensurePictures(
      pc.db,
      pc.bucket,
      pc.siteId,
      addresses,
      { ...pc.pictures, placed, web: (url) => fetchWebPicture(url, { fetch: (r) => pc.fetch(r) }) },
      pc.ownOrigins,
    ),
    ensureFonts(pc.db, pc.bucket, googleFontsHref(themeFonts(site.theme)), pc.fetch),
    // Background videos, fetched from their links and kept as the site's own (videos.ts).
    ensureVideos(pc.db, pc.bucket, pc.siteId, videoAddresses(site), (url) =>
      fetchWebVideo(url, { fetch: (r) => pc.fetch(r) }),
    ),
  ]);
  emit({
    type: 'step',
    step: 'pictures',
    detail:
      addresses.length === 0
        ? 'Fonts ready, no pictures to resize'
        : `${plural(addresses.length, 'picture')} ready at five sizes`,
  });

  emit({
    type: 'step',
    step: 'build',
    detail: `Building ${site.pages.length === 1 ? '1 page' : `${site.pages.length} pages`}`,
  });
  // The build's origin is its primary address: the custom domain's root while it is primary, else the free address's
  // path on the app's origin, so canonical links, the sitemap and og:url name the address the host serves.
  const freeName = (reg?.name ?? input.name ?? '').trim().toLowerCase();
  const origin =
    reg?.primary && reg.primary !== freeHost(pc, freeName)
      ? `https://${reg.primary}`
      : freeAddressOrigin(pc.appOrigin, freeName);
  const free = !(reg?.domain?.state === 'live');
  const badge = badgeShown(pc, reg);
  const result = await buildSite({
    site,
    siteId: pc.siteId,
    builtAt: new Date(now).toISOString(),
    origin,
    free,
    badge,
    assets: { images: pictures.images, fonts: fonts.fonts, videos: videos.videos },
    render: pc.render ?? ((s, pageId, extras) => renderSitePage(s, pageId, extras)),
    connected: sources.content,
    ...(pc.challengeSiteKey ? { challenge: { siteKey: pc.challengeSiteKey } } : {}),
  });

  emit({
    type: 'step',
    step: 'build',
    detail: `${plural(result.manifest.routes.length, 'page')} built, no editor code sent to visitors`,
  });
  emit({ type: 'step', step: 'check', detail: 'Checking links, pictures and forms' });
  const blocking = result.problems.filter((p) => p.blocking);
  if (blocking.length) {
    throw new PublishFailure(
      'checks_failed',
      blocking.length === 1
        ? blocking[0]!.message
        : `${blocking.length} things need fixing before this site can go live.`,
      422,
      { problems: blocking.map(problemOf) },
    );
  }
  const warnings = result.problems.filter((p) => !p.blocking).map(problemOf);
  if (!fonts.reached)
    warnings.push({
      code: 'fonts_unreachable',
      route: null,
      message:
        "The site's fonts couldn't be fetched, so it uses system fonts until the next publish.",
      blocking: false,
    });

  emit({
    type: 'step',
    step: 'check',
    detail: warnings.length
      ? `Every link checked, ${plural(warnings.length, 'thing')} worth a look`
      : 'Every link checked, none broken',
  });

  const buildId = newBuildId();
  emit({ type: 'step', step: 'upload', detail: `Uploading ${result.files.length} files` });
  for (let i = 0; i < result.files.length; i += UPLOAD_BATCH) {
    await Promise.all(
      result.files.slice(i, i + UPLOAD_BATCH).map((f) =>
        pc.bucket.put(`sites/${pc.siteId}/${buildId}/${f.path}`, f.body, {
          httpMetadata: {
            contentType: f.contentType,
            cacheControl:
              f.cache === 'immutable'
                ? 'public, max-age=31536000, immutable'
                : 'public, max-age=0, must-revalidate',
          },
          customMetadata: { hash: f.hash },
        }),
      ),
    );
  }

  emit({
    type: 'step',
    step: 'upload',
    detail: `${plural(result.files.length, 'file')} sent to 300 cities worldwide`,
  });
  emit({ type: 'step', step: 'live', detail: 'Going live' });
  const live = await pc.registry.goLive({
    siteId: pc.siteId,
    owner: pc.owner,
    buildId,
    ...(input.name ? { name: input.name.trim().toLowerCase() } : {}),
  });
  if (!live.ok) {
    await deletePrefix(pc.bucket, `sites/${pc.siteId}/${buildId}/`);
    if (live.error === 'taken_down')
      throw new PublishFailure('taken_down', "This site can't be published.", 403);
    if (live.error === 'name_taken')
      throw new PublishFailure('name_taken', 'That address is taken. Try another.', 409);
    throw new PublishFailure('name_invalid', "That address can't be used.", 400, {
      reason: live.reason ?? 'length',
    });
  }
  const totalBytes = result.files.reduce(
    (n, f) => n + new TextEncoder().encode(f.body).byteLength,
    0,
  );
  const stored: StoredManifest = { ...result.manifest, badge };
  await pc.db
    .prepare(
      `INSERT INTO publish_builds (id, at, by, by_name, kind, of_build, pages, bytes, manifest, kept)
       VALUES (?, ?, ?, ?, 'publish', NULL, ?, ?, ?, 1)`,
    )
    .bind(
      buildId,
      now,
      input.by,
      input.byName,
      result.manifest.routes.length,
      totalBytes,
      JSON.stringify(stored),
    )
    .run();
  await prune(pc, buildId);
  return { warnings, buildId };
}

function problemOf(p: BuildProblem): PublishProblem {
  return {
    code: p.code,
    route: p.route,
    ...(p.nodeId ? { nodeId: p.nodeId } : {}),
    message: p.message,
    blocking: p.blocking,
  };
}

export async function deletePrefix(bucket: R2Bucket, prefix: string): Promise<void> {
  let cursor: string | undefined;
  do {
    const page = await bucket.list({ prefix, ...(cursor ? { cursor } : {}) });
    const keys = page.objects.map((o) => o.key);
    for (let i = 0; i < keys.length; i += 1000) await bucket.delete(keys.slice(i, i + 1000));
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
}

/** Builds past the newest KEEP_BUILDS lose their files; the live one never does. */
async function prune(pc: PublishContext, liveBuild: string): Promise<void> {
  const { results } = await pc.db
    .prepare(
      "SELECT id FROM publish_builds WHERE kind = 'publish' AND kept = 1 ORDER BY at DESC, rowid DESC",
    )
    .all<{ id: string }>();
  for (const { id } of results.slice(KEEP_BUILDS)) {
    if (id === liveBuild) continue;
    await deletePrefix(pc.bucket, `sites/${pc.siteId}/${id}/`);
    await pc.db.prepare('UPDATE publish_builds SET kept = 0 WHERE id = ?').bind(id).run();
  }
}

/** Points the live address back at a kept build. */
export async function rollBack(
  pc: PublishContext,
  input: { buildId: string; by: string; byName: string | null },
): Promise<void> {
  await ensurePublishSchema(pc.db);
  const reg = await pc.registry.site(pc.siteId);
  if (!reg?.buildId) throw new PublishFailure('not_published', 'Publish the site first.', 409);
  const row = await pc.db
    .prepare("SELECT * FROM publish_builds WHERE id = ? AND kind = 'publish'")
    .bind(input.buildId)
    .first<BuildRow>();
  if (!row || row.kept !== 1)
    throw new PublishFailure('not_found', "That version isn't kept any more.", 404);
  // A build's badge is in its files: one built without the line while the owner had Pro can't go back live on Free.
  if (pc.pro === false && (JSON.parse(row.manifest || '{}') as StoredManifest).badge === false)
    throw new PublishFailure(
      'custom_domain_needs_pro',
      'That version hides "Built with livesites", which comes with Pro. Publish again to put it back with the line.',
      403,
    );
  const now = pc.now();
  const recent = await pc.db
    .prepare('SELECT COUNT(*) AS n FROM publish_builds WHERE at > ?')
    .bind(now - HOUR_MS)
    .first<{ n: number }>();
  if ((recent?.n ?? 0) >= PUBLISH_PER_HOUR)
    throw new PublishFailure(
      'publish_limited',
      'This site has been published a lot in the last hour. Try again later.',
      429,
      {
        retryAfter: 600,
      },
    );
  const live = await pc.registry.goLive({ siteId: pc.siteId, owner: pc.owner, buildId: row.id });
  if (!live.ok) throw new PublishFailure('taken_down', "This site can't be published.", 403);
  await pc.db
    .prepare(
      `INSERT INTO publish_builds (id, at, by, by_name, kind, of_build, pages, bytes, manifest, kept)
       VALUES (?, ?, ?, ?, 'rollback', ?, ?, ?, '{}', 0)`,
    )
    .bind(newBuildId('r_'), now, input.by, input.byName, row.id, row.pages, row.bytes)
    .run();
}

const plural = (n: number, word: string) => `${n} ${n === 1 ? word : `${word}s`}`;
