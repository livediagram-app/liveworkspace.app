// The site registry's logic (docs/specs/040-publishing/blueprints/publish-api.md "SiteRegistry tables"): every
// free name, custom domain, live pointer, report, hold and takedown, in one SQLite, so a name or a domain is unique by
// its primary key and a takedown can never be undone by a publish racing it. The only writer of the host's KV.
//
// Every check and write runs synchronously on the SQLite before the first await, so two calls never interleave
// inside one; the KV writes come after, from what the SQLite says then, and repeat while it changed under them
// (`syncSite`), so the KV always ends on the latest state. The Durable Object (site-registry.ts) wraps this; tests run
// it over node's SQLite.

import { validateName, type NameRefusal } from '@livesites/site-build';
import {
  freeAddressKey,
  hostKey,
  REPORT_REASONS,
  siteKey,
  type DomainState,
  type HostRecord,
  type ReportReason,
  type SiteRecord,
  type SiteState,
} from '@livesites/api-schema/publish';
import {
  HOLD_NETWORKS,
  HOLD_WINDOW_MS,
  HOUR_MS,
  NAME_HOLD_MS,
  REPORT_KEEP_MS,
  REPORTS_PER_NETWORK_HOUR,
  UNPUBLISHED_RELEASE_MS,
} from './constants';

// Columns added to a table after it was first made: `CREATE TABLE IF NOT EXISTS` never adds them to a registry that
// already has the table, so ensure() adds each one missing (the registry's own SQLite, no D1 migration).
const ADDED_COLUMNS: { table: string; column: string; ddl: string }[] = [
  { table: 'domains', column: 'added_at', ddl: 'added_at INTEGER' },
  { table: 'domains', column: 'verified_at', ddl: 'verified_at INTEGER' },
  { table: 'sites', column: 'trashed_live', ddl: 'trashed_live INTEGER NOT NULL DEFAULT 0' },
];

/** The slice of SQLite the registry uses: `SqlStorage.exec` in the Durable Object, node's SQLite in tests. */
export type RegistrySql = {
  rows<T>(query: string, ...bindings: unknown[]): T[];
  run(query: string, ...bindings: unknown[]): void;
  script(ddl: string): void;
};

type RegistryKv = Pick<KVNamespace, 'put' | 'delete'>;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS names (
  name        TEXT PRIMARY KEY,
  site_id     TEXT NOT NULL,
  state       TEXT NOT NULL CHECK (state IN ('active', 'held')),
  held_until  INTEGER,
  redirect_to TEXT
);
CREATE INDEX IF NOT EXISTS names_by_site ON names (site_id);
CREATE TABLE IF NOT EXISTS domains (
  hostname   TEXT PRIMARY KEY,
  site_id    TEXT NOT NULL UNIQUE,
  cf_id      TEXT,
  status     TEXT NOT NULL,
  detail     TEXT,
  records    TEXT,
  checked_at INTEGER,
  added_at   INTEGER,
  verified_at INTEGER
);
CREATE TABLE IF NOT EXISTS sites (
  site_id        TEXT PRIMARY KEY,
  owner          TEXT NOT NULL,
  state          TEXT NOT NULL,
  build_id       TEXT,
  name           TEXT,
  primary_host   TEXT,
  free           INTEGER NOT NULL DEFAULT 1,
  show_badge     INTEGER NOT NULL DEFAULT 1,
  frame_origins  TEXT,
  version        INTEGER NOT NULL DEFAULT 0,
  updated_at     INTEGER NOT NULL,
  unpublished_at INTEGER,
  trashed_live   INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS reports (
  id      TEXT PRIMARY KEY,
  site_id TEXT NOT NULL,
  reason  TEXT NOT NULL,
  note    TEXT,
  email   TEXT,
  network TEXT NOT NULL,
  at      INTEGER NOT NULL,
  UNIQUE (site_id, network)
);
CREATE INDEX IF NOT EXISTS reports_by_network ON reports (network, at);
CREATE INDEX IF NOT EXISTS reports_by_at ON reports (at);
CREATE TABLE IF NOT EXISTS moderation (
  id      INTEGER PRIMARY KEY,
  site_id TEXT NOT NULL,
  action  TEXT NOT NULL,
  reason  TEXT,
  by      TEXT NOT NULL,
  at      INTEGER NOT NULL
);
`;

type SiteRow = {
  site_id: string;
  owner: string;
  state: SiteState;
  build_id: string | null;
  name: string | null;
  primary_host: string | null;
  free: number;
  show_badge: number;
  frame_origins: string | null;
  version: number;
  updated_at: number;
  unpublished_at: number | null;
  trashed_live: number;
};

type DomainRow = {
  hostname: string;
  site_id: string;
  cf_id: string | null;
  status: DomainState;
  detail: string | null;
  records: string | null;
  checked_at: number | null;
  added_at: number | null;
  verified_at: number | null;
};

export type RegistrySite = {
  siteId: string;
  owner: string;
  state: SiteState;
  buildId: string | null;
  name: string | null;
  primary: string | null;
  showBadge: boolean;
  unpublishedAt: number | null;
  domain: {
    hostname: string;
    cfId: string | null;
    state: DomainState;
    detail: string | null;
    records: string | null;
    checkedAt: number | null;
    /** When the hostname was claimed, and when it first went Live (null before): an unverified one is released
     *  7 days after it was added (custom-domains.md "A domain that never connects is released"). */
    addedAt: number | null;
    verifiedAt: number | null;
  } | null;
};

/** A claim the release sweep may free: never Live, added before its cut-off. */
export type UnverifiedDomain = { siteId: string; hostname: string; cfId: string | null };

export type NameCheck = { ok: true } | { ok: false; reason: NameRefusal | 'taken' };

export type GoLive = {
  siteId: string;
  owner: string;
  buildId: string;
  /** The name to claim on a first publish; ignored after. */
  name?: string;
};

export type GoLiveResult =
  | { ok: true; site: RegistrySite }
  | {
      ok: false;
      error: 'taken_down' | 'name_taken' | 'name_invalid' | 'name_needed';
      reason?: string;
    };

/** A custom domain's state, as Cloudflare last gave it. */
export type DomainUpdate = { state: DomainState; detail: string | null; records: string | null };

/** A custom domain to record for a site, added in Cloudflare. */
export type DomainClaim = DomainUpdate & { hostname: string; cfId: string | null };

export type ReportInput = {
  host: string;
  reason: ReportReason;
  note: string | null;
  email: string | null;
  network: string;
};

export type ModerationAction = 'hold' | 'restore' | 'take-down';

export type StoredReport = {
  id: string;
  siteId: string;
  host: string | null;
  reason: ReportReason;
  note: string | null;
  email: string | null;
  at: number;
};

const SERIOUS = new Set<string>(REPORT_REASONS.filter((r) => r.serious).map((r) => r.id));

export class RegistryCore {
  private ready = false;
  private readonly sql: RegistrySql;
  private readonly kv: RegistryKv | null;
  private readonly sitesDomain: string;
  private readonly now: () => number;

  constructor(
    sql: RegistrySql,
    kv: RegistryKv | null,
    sitesDomain: string,
    now: () => number = Date.now,
  ) {
    this.sql = sql;
    this.kv = kv;
    this.sitesDomain = sitesDomain;
    this.now = now;
  }

  private ensure() {
    if (this.ready) return;
    this.sql.script(SCHEMA);
    for (const { table, column, ddl } of ADDED_COLUMNS) {
      const has = this.sql
        .rows<{ name: string }>(`PRAGMA table_info(${table})`)
        .some((c) => c.name === column);
      if (has) continue;
      this.sql.run(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
      // A claim from before the column gets its 7 days from now; one already Live counts as verified.
      if (column === 'added_at')
        this.sql.run('UPDATE domains SET added_at = ? WHERE added_at IS NULL', this.now());
      if (column === 'verified_at')
        this.sql.run(
          "UPDATE domains SET verified_at = ? WHERE verified_at IS NULL AND status = 'live'",
          this.now(),
        );
    }
    this.ready = true;
  }

  /** A free name's internal key (`@livesites/api-schema/publish` free-address.ts): the hostname column and KV key a
   *  free address has kept since it was a subdomain, never its URL. */
  freeHost(name: string): string {
    return freeAddressKey(name, this.sitesDomain);
  }

  private siteRow(siteId: string): SiteRow | null {
    return this.sql.rows<SiteRow>('SELECT * FROM sites WHERE site_id = ?', siteId)[0] ?? null;
  }

  private domainRow(siteId: string): DomainRow | null {
    return this.sql.rows<DomainRow>('SELECT * FROM domains WHERE site_id = ?', siteId)[0] ?? null;
  }

  private nameHolder(name: string): string | null {
    return (
      this.sql.rows<{ site_id: string }>('SELECT site_id FROM names WHERE name = ?', name)[0]
        ?.site_id ?? null
    );
  }

  private domainHolder(hostname: string): string | null {
    return (
      this.sql.rows<{ site_id: string }>(
        'SELECT site_id FROM domains WHERE hostname = ?',
        hostname,
      )[0]?.site_id ?? null
    );
  }

  /** Makes a checked name this site's active one. */
  private claimName(name: string, siteId: string) {
    this.sql.run(
      "INSERT INTO names (name, site_id, state) VALUES (?, ?, 'active') ON CONFLICT (name) DO UPDATE SET state = 'active', held_until = NULL, redirect_to = NULL",
      name,
      siteId,
    );
  }

  private toSite(row: SiteRow): RegistrySite {
    const d = this.domainRow(row.site_id);
    return {
      siteId: row.site_id,
      owner: row.owner,
      state: row.state,
      buildId: row.build_id,
      name: row.name,
      primary: row.primary_host,
      showBadge: row.show_badge === 1,
      unpublishedAt: row.unpublished_at,
      domain: d
        ? {
            hostname: d.hostname,
            cfId: d.cf_id,
            state: d.status,
            detail: d.detail,
            records: d.records,
            checkedAt: d.checked_at,
            addedAt: d.added_at,
            verifiedAt: d.verified_at,
          }
        : null,
    };
  }

  /** A site's record, or null before its first publish. */
  site(siteId: string): RegistrySite | null {
    this.ensure();
    const row = this.siteRow(siteId);
    return row ? this.toSite(row) : null;
  }

  /** The site a hostname serves (a free name, a held name or a custom domain), or null. */
  siteOfHost(host: string): string | null {
    this.ensure();
    const h = host.toLowerCase();
    const domain = this.domainHolder(h);
    if (domain) return domain;
    const suffix = `.${this.sitesDomain}`;
    return h.endsWith(suffix) ? this.nameHolder(h.slice(0, -suffix.length)) : null;
  }

  /** Frees what has lapsed: held names past their date, and the names of sites unpublished for 30 days. Answers the
   *  hostnames whose KV entries go with them. */
  private release(): string[] {
    const now = this.now();
    const gone = this.sql.rows<{ name: string }>(
      "SELECT name FROM names WHERE state = 'held' AND held_until IS NOT NULL AND held_until <= ?",
      now,
    );
    const lapsed = this.sql.rows<{ name: string; site_id: string }>(
      `SELECT n.name, n.site_id FROM names n JOIN sites s ON s.site_id = n.site_id
        WHERE n.state = 'active' AND s.state = 'unpublished' AND s.unpublished_at IS NOT NULL AND s.unpublished_at <= ?`,
      now - UNPUBLISHED_RELEASE_MS,
    );
    for (const { name } of gone) this.sql.run('DELETE FROM names WHERE name = ?', name);
    for (const { name, site_id } of lapsed) {
      this.sql.run('DELETE FROM names WHERE name = ?', name);
      this.sql.run(
        'UPDATE sites SET name = NULL, version = version + 1 WHERE site_id = ? AND name = ?',
        site_id,
        name,
      );
    }
    return [...gone, ...lapsed].map((r) => this.freeHost(r.name));
  }

  /** Whether `name` could be this site's. */
  checkName(name: string, siteId: string): NameCheck {
    this.ensure();
    const refusal = validateName(name);
    if (refusal) return { ok: false, reason: refusal };
    this.release();
    const holder = this.nameHolder(name);
    if (holder && holder !== siteId) return { ok: false, reason: 'taken' };
    return { ok: true };
  }

  /** Points a site at a build: its first publish (claiming `name`), a publish after, or a Roll Back. */
  async goLive(input: GoLive): Promise<GoLiveResult> {
    this.ensure();
    const now = this.now();
    const released = this.release();
    const row = this.siteRow(input.siteId);
    if (row && (row.state === 'taken-down' || row.state === 'suspended'))
      return { ok: false, error: 'taken_down' };
    if (!row || !row.name) {
      const name = input.name?.trim().toLowerCase();
      if (!name) return { ok: false, error: 'name_needed' };
      const check = this.checkName(name, input.siteId);
      if (!check.ok)
        return check.reason === 'taken'
          ? { ok: false, error: 'name_taken' }
          : { ok: false, error: 'name_invalid', reason: check.reason };
      this.claimName(name, input.siteId);
      if (!row) {
        this.sql.run(
          `INSERT INTO sites (site_id, owner, state, build_id, name, primary_host, updated_at)
           VALUES (?, ?, 'live', ?, ?, ?, ?)`,
          input.siteId,
          input.owner,
          input.buildId,
          name,
          this.freeHost(name),
          now,
        );
      } else {
        this.sql.run(
          `UPDATE sites SET state = 'live', build_id = ?, name = ?, primary_host = COALESCE(?, primary_host), owner = ?,
             unpublished_at = NULL, trashed_live = 0, version = version + 1, updated_at = ? WHERE site_id = ?`,
          input.buildId,
          name,
          this.domainRow(input.siteId)?.status === 'live' ? null : this.freeHost(name),
          input.owner,
          now,
          input.siteId,
        );
      }
    } else {
      this.sql.run(
        `UPDATE sites SET state = 'live', build_id = ?, owner = ?, unpublished_at = NULL, trashed_live = 0, version = version + 1,
           updated_at = ? WHERE site_id = ?`,
        input.buildId,
        input.owner,
        now,
        input.siteId,
      );
    }
    await this.dropHosts(released);
    await this.syncSite(input.siteId);
    return { ok: true, site: this.site(input.siteId)! };
  }

  /** Takes a site offline (410), its name kept for 30 days. */
  async unpublish(siteId: string): Promise<RegistrySite | null> {
    this.ensure();
    const row = this.siteRow(siteId);
    if (!row) return null;
    if (row.state === 'live') {
      this.sql.run(
        "UPDATE sites SET state = 'unpublished', unpublished_at = ?, version = version + 1, updated_at = ? WHERE site_id = ?",
        this.now(),
        this.now(),
        siteId,
      );
    }
    this.sql.run('UPDATE sites SET trashed_live = 0 WHERE site_id = ?', siteId);
    await this.syncSite(siteId);
    return this.site(siteId);
  }

  /** A site moved to the Trash (publishing.md "A site in the Trash"): a live one goes offline as Unpublish takes it,
   *  remembered as live when trashed; anything else is left as it is. Repeating it changes nothing. */
  async trash(siteId: string): Promise<RegistrySite | null> {
    this.ensure();
    const row = this.siteRow(siteId);
    if (!row) return null;
    if (row.state === 'live') {
      const now = this.now();
      this.sql.run(
        "UPDATE sites SET state = 'unpublished', unpublished_at = ?, trashed_live = 1, version = version + 1, updated_at = ? WHERE site_id = ?",
        now,
        now,
        siteId,
      );
      await this.syncSite(siteId);
    }
    return this.site(siteId);
  }

  /** A site restored from the Trash: one live when trashed is live again on its last build, at its name, when it
   *  still has both; anything else is left as it is. Repeating it changes nothing. */
  async untrash(siteId: string): Promise<RegistrySite | null> {
    this.ensure();
    const released = this.release();
    const row = this.siteRow(siteId);
    if (!row) return null;
    if (row.trashed_live === 1) {
      const back = row.state === 'unpublished' && !!row.name && !!row.build_id;
      this.sql.run(
        back
          ? "UPDATE sites SET state = 'live', unpublished_at = NULL, trashed_live = 0, version = version + 1, updated_at = ? WHERE site_id = ?"
          : 'UPDATE sites SET trashed_live = 0, updated_at = ? WHERE site_id = ?',
        this.now(),
        siteId,
      );
    }
    await this.dropHosts(released);
    await this.syncSite(siteId);
    return this.site(siteId);
  }

  /** Moves a site to a new free name; the old one redirects for 30 days and stays the site's. */
  async changeName(
    siteId: string,
    name: string,
  ): Promise<
    | { ok: true; site: RegistrySite }
    | { ok: false; reason: NameRefusal | 'taken' | 'not_published' }
  > {
    this.ensure();
    const row = this.siteRow(siteId);
    if (!row?.name) return { ok: false, reason: 'not_published' };
    const next = name.trim().toLowerCase();
    if (next === row.name) return { ok: true, site: this.site(siteId)! };
    const check = this.checkName(next, siteId);
    if (!check.ok) return check;
    const old = row.name;
    const now = this.now();
    this.claimName(next, siteId);
    this.sql.run(
      "UPDATE names SET state = 'held', held_until = ?, redirect_to = ? WHERE name = ?",
      now + NAME_HOLD_MS,
      next,
      old,
    );
    // Any name held earlier now redirects to the newest.
    this.sql.run(
      "UPDATE names SET redirect_to = ? WHERE site_id = ? AND state = 'held'",
      next,
      siteId,
    );
    const wasFreePrimary = row.primary_host === this.freeHost(old);
    this.sql.run(
      'UPDATE sites SET name = ?, primary_host = ?, version = version + 1, updated_at = ? WHERE site_id = ?',
      next,
      wasFreePrimary ? this.freeHost(next) : row.primary_host,
      now,
      siteId,
    );
    await this.syncSite(siteId);
    return { ok: true, site: this.site(siteId)! };
  }

  /** Records a custom domain for a site (added in Cloudflare by the caller), replacing any it had. */
  async setDomain(
    siteId: string,
    domain: DomainClaim,
  ): Promise<{ ok: true; site: RegistrySite } | { ok: false; reason: 'taken' | 'not_published' }> {
    this.ensure();
    const row = this.siteRow(siteId);
    if (!row) return { ok: false, reason: 'not_published' };
    const holder = this.domainHolder(domain.hostname);
    if (holder && holder !== siteId) return { ok: false, reason: 'taken' };
    const previous = this.domainRow(siteId);
    if (previous && previous.hostname !== domain.hostname) {
      this.sql.run('DELETE FROM domains WHERE site_id = ?', siteId);
      await this.kv?.delete(hostKey(previous.hostname));
    }
    // A new claim starts its 7 days; the same hostname set again (Connect repeated) keeps the ones it had.
    const now = this.now();
    this.sql.run(
      `INSERT INTO domains (hostname, site_id, cf_id, status, detail, records, checked_at, added_at, verified_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (hostname) DO UPDATE SET cf_id = excluded.cf_id, status = excluded.status, detail = excluded.detail,
         records = excluded.records, checked_at = excluded.checked_at,
         verified_at = COALESCE(domains.verified_at, excluded.verified_at)`,
      domain.hostname,
      siteId,
      domain.cfId,
      domain.state,
      domain.detail,
      domain.records,
      now,
      now,
      domain.state === 'live' ? now : null,
    );
    this.applyPrimary(siteId);
    await this.syncSite(siteId);
    return { ok: true, site: this.site(siteId)! };
  }

  /** A domain's new state from Cloudflare. */
  async updateDomain(siteId: string, update: DomainUpdate): Promise<RegistrySite | null> {
    this.ensure();
    if (!this.domainRow(siteId)) return this.site(siteId);
    this.sql.run(
      `UPDATE domains SET status = ?, detail = ?, records = COALESCE(?, records), checked_at = ?,
         verified_at = COALESCE(verified_at, ?) WHERE site_id = ?`,
      update.state,
      update.detail,
      update.records,
      this.now(),
      update.state === 'live' ? this.now() : null,
      siteId,
    );
    this.applyPrimary(siteId);
    await this.syncSite(siteId);
    return this.site(siteId);
  }

  /** Removes a site's custom domain; the free address is primary again. */
  async removeDomain(siteId: string): Promise<RegistrySite | null> {
    this.ensure();
    const d = this.domainRow(siteId);
    if (d) {
      this.sql.run('DELETE FROM domains WHERE site_id = ?', siteId);
      this.applyPrimary(siteId);
      await this.kv?.delete(hostKey(d.hostname));
    }
    await this.syncSite(siteId);
    return this.site(siteId);
  }

  /** Claims never Live that were added at or before `before` (the release sweep's cut-off), oldest first. */
  unverifiedDomains(before: number, limit = 100): UnverifiedDomain[] {
    this.ensure();
    return this.sql
      .rows<{ site_id: string; hostname: string; cf_id: string | null }>(
        `SELECT site_id, hostname, cf_id FROM domains
          WHERE verified_at IS NULL AND added_at IS NOT NULL AND added_at <= ? ORDER BY added_at LIMIT ?`,
        before,
        limit,
      )
      .map((r) => ({ siteId: r.site_id, hostname: r.hostname, cfId: r.cf_id }));
  }

  /** Frees a claim the sweep released at Cloudflare, only while the site still holds that hostname unverified (one
   *  that went Live, or was replaced, meanwhile stays). Answers whether it went. */
  async releaseDomain(siteId: string, hostname: string): Promise<boolean> {
    this.ensure();
    const d = this.domainRow(siteId);
    if (!d || d.hostname !== hostname || d.verified_at !== null) return false;
    await this.removeDomain(siteId);
    return true;
  }

  /** The primary address: the custom domain once Live, else the free one. */
  private applyPrimary(siteId: string) {
    const row = this.siteRow(siteId);
    if (!row) return;
    const d = this.domainRow(siteId);
    const primary =
      d?.status === 'live' ? d.hostname : row.name ? this.freeHost(row.name) : row.primary_host;
    if (primary !== row.primary_host)
      this.sql.run(
        'UPDATE sites SET primary_host = ?, version = version + 1 WHERE site_id = ?',
        primary,
        siteId,
      );
  }

  /** Whether the site shows "Built with livesites". */
  setBadge(siteId: string, show: boolean): RegistrySite | null {
    this.ensure();
    this.sql.run(
      'UPDATE sites SET show_badge = ?, version = version + 1 WHERE site_id = ?',
      show ? 1 : 0,
      siteId,
    );
    return this.site(siteId);
  }

  /** Keeps a report (one per network per site), answering the site it was about and whether it put the site on
   *  hold. A network over its hourly reports, or a host that is no site, is answered as kept and nothing is. */
  async report(
    input: ReportInput,
  ): Promise<{ siteId: string | null; kept: boolean; held: boolean }> {
    this.ensure();
    const now = this.now();
    this.sql.run('DELETE FROM reports WHERE at < ?', now - REPORT_KEEP_MS);
    const siteId = this.siteOfHost(input.host);
    if (!siteId) return { siteId: null, kept: false, held: false };
    const recent = this.sql.rows<{ n: number }>(
      'SELECT COUNT(*) AS n FROM reports WHERE network = ? AND at > ?',
      input.network,
      now - HOUR_MS,
    )[0]!.n;
    if (recent >= REPORTS_PER_NETWORK_HOUR) return { siteId, kept: false, held: false };
    this.sql.run(
      `INSERT INTO reports (id, site_id, reason, note, email, network, at) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (site_id, network) DO UPDATE SET reason = excluded.reason, note = excluded.note,
         email = excluded.email, at = excluded.at`,
      crypto.randomUUID(),
      siteId,
      input.reason,
      input.note,
      input.email,
      input.network,
      now,
    );
    const site = this.siteRow(siteId)!;
    let held = false;
    if (site.state === 'live' && !this.domainRow(siteId)) {
      const window = this.sql.rows<{ reason: string }>(
        'SELECT reason FROM reports WHERE site_id = ? AND at > ?',
        siteId,
        now - HOLD_WINDOW_MS,
      );
      if (window.length >= HOLD_NETWORKS && window.some((r) => SERIOUS.has(r.reason))) {
        this.moderateRow(siteId, 'hold', `${window.length} reports in a day`, 'automatic');
        held = true;
      }
    }
    if (held) await this.syncSite(siteId);
    return { siteId, kept: true, held };
  }

  private moderateRow(siteId: string, action: ModerationAction, reason: string | null, by: string) {
    const row = this.siteRow(siteId)!;
    const state: SiteState =
      action === 'take-down'
        ? 'taken-down'
        : action === 'hold'
          ? 'suspended'
          : row.unpublished_at
            ? 'unpublished'
            : 'live';
    this.sql.run(
      'UPDATE sites SET state = ?, version = version + 1, updated_at = ? WHERE site_id = ?',
      state,
      this.now(),
      siteId,
    );
    this.sql.run(
      'INSERT INTO moderation (site_id, action, reason, by, at) VALUES (?, ?, ?, ?, ?)',
      siteId,
      action,
      reason,
      by,
      this.now(),
    );
  }

  /** Holds, restores or takes down a site; the host shows the neutral page from its next lookup. */
  async moderate(
    siteId: string,
    action: ModerationAction,
    reason: string | null,
    by: string,
  ): Promise<RegistrySite | null> {
    this.ensure();
    if (!this.siteRow(siteId)) return null;
    this.moderateRow(siteId, action, reason, by);
    await this.syncSite(siteId);
    return this.site(siteId);
  }

  reportsSince(since: number, limit = 200): StoredReport[] {
    this.ensure();
    return this.sql
      .rows<{
        id: string;
        site_id: string;
        reason: ReportReason;
        note: string | null;
        email: string | null;
        at: number;
      }>(
        'SELECT id, site_id, reason, note, email, at FROM reports WHERE at >= ? ORDER BY at DESC LIMIT ?',
        since,
        limit,
      )
      .map((r) => ({
        id: r.id,
        siteId: r.site_id,
        host: this.siteRow(r.site_id)?.primary_host ?? null,
        reason: r.reason,
        note: r.note,
        email: r.email,
        at: r.at,
      }));
  }

  moderationOf(
    siteId: string,
  ): { action: ModerationAction; reason: string | null; by: string; at: number }[] {
    this.ensure();
    return this.sql.rows(
      'SELECT action, reason, by, at FROM moderation WHERE site_id = ? ORDER BY id DESC',
      siteId,
    );
  }

  private async dropHosts(hosts: string[]) {
    if (!this.kv) return;
    for (const h of hosts) await this.kv.delete(hostKey(h));
  }

  /** Writes the host's KV for a site from its SQLite now, again while it changed underneath. */
  async syncSite(siteId: string): Promise<void> {
    if (!this.kv) return;
    for (let attempt = 0; attempt < 5; attempt++) {
      const row = this.siteRow(siteId);
      if (!row) return;
      const version = row.version;
      const record: SiteRecord = {
        state: row.state,
        buildId: row.build_id,
        primary: row.primary_host ?? (row.name ? this.freeHost(row.name) : ''),
        ...(row.frame_origins ? { frameOrigins: JSON.parse(row.frame_origins) as string[] } : {}),
      };
      const hosts: [string, HostRecord][] = [];
      for (const n of this.sql.rows<{ name: string; state: string; redirect_to: string | null }>(
        'SELECT name, state, redirect_to FROM names WHERE site_id = ?',
        siteId,
      )) {
        hosts.push([
          this.freeHost(n.name),
          n.state === 'held' && n.redirect_to
            ? { redirect: this.freeHost(n.redirect_to) }
            : { siteId },
        ]);
      }
      const d = this.domainRow(siteId);
      if (d) hosts.push([d.hostname, { siteId }]);
      await this.kv.put(siteKey(siteId), JSON.stringify(record));
      for (const [h, v] of hosts) await this.kv.put(hostKey(h), JSON.stringify(v));
      if (this.siteRow(siteId)?.version === version) return;
    }
  }
}
