// The registry's reports, holds and takedowns (docs/specs/040-publishing/abuse.md; blueprint publish-api.md "Reports and
// moderation"): what each report counts toward, the log of what was done to a site, and which of it its owner is still to
// be emailed about. Over the registry's own SQLite, and synchronous, so registry-core.ts writes a site's state and its
// log row in one step.

import { REPORT_REASONS, type ReportReason, type SiteState } from '@livesites/api-schema/publish';
import {
  HOLD_NETWORKS,
  HOLD_WINDOW_MS,
  HOUR_MS,
  MAIL_HOLD_MS,
  REPORT_KEEP_MS,
  REPORTS_PER_NETWORK_HOUR,
} from './constants';
import type { RegistrySql } from './registry-core';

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

/** What was done to a site. `kind`: the kind of reason, the one part its owner is told. `reason`: for the record. */
export type Moderation = {
  action: ModerationAction;
  reason: string | null;
  by: string;
  kind?: ReportReason | null;
};

/** An email a site's owner is still to have. `after`: what a restore undid. `hadDomain`: a takedown took one. */
export type OwedMail = {
  id: number;
  siteId: string;
  action: ModerationAction;
  kind: ReportReason | null;
  state: SiteState;
  after: 'hold' | 'take-down' | null;
  hadDomain: boolean;
};

const SERIOUS = new Set<string>(REPORT_REASONS.filter((r) => r.serious).map((r) => r.id));

export class RegistryModeration {
  private readonly sql: RegistrySql;
  private readonly now: () => number;

  constructor(sql: RegistrySql, now: () => number) {
    this.sql = sql;
    this.now = now;
  }

  /** Keeps a report, one per network per site. False for a network over its hourly reports. */
  keep(siteId: string, input: ReportInput): boolean {
    const now = this.now();
    const recent = this.sql.rows<{ n: number }>(
      'SELECT COUNT(*) AS n FROM reports WHERE network = ? AND at > ?',
      input.network,
      now - HOUR_MS,
    )[0]!.n;
    if (recent >= REPORTS_PER_NETWORK_HOUR) return false;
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
    return true;
  }

  /** The hold a site's reports come to, or null while they come to none. Those from before its last restore were
   *  looked at then, and count no more. */
  holdOf(siteId: string): Moderation | null {
    const restored =
      this.sql.rows<{ at: number | null }>(
        "SELECT MAX(at) AS at FROM moderation WHERE site_id = ? AND action = 'restore'",
        siteId,
      )[0]?.at ?? 0;
    const window = this.sql.rows<{ reason: ReportReason }>(
      'SELECT reason FROM reports WHERE site_id = ? AND at > ? ORDER BY at DESC, rowid DESC',
      siteId,
      Math.max(this.now() - HOLD_WINDOW_MS, restored),
    );
    const serious = window.find((r) => SERIOUS.has(r.reason));
    if (window.length < HOLD_NETWORKS || !serious) return null;
    return {
      action: 'hold',
      reason: `${window.length} reports in a day`,
      by: 'automatic',
      kind: serious.reason,
    };
  }

  /** Writes down what was done. Its owner is owed an email when it `changed` where the site stands, and no longer one
   *  about anything before it. */
  log(siteId: string, done: Moderation, changed: boolean, hadDomain: boolean): void {
    if (changed) this.forgetMail(siteId);
    this.sql.run(
      'INSERT INTO moderation (site_id, action, reason, by, at, kind, owed, had_domain) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      siteId,
      done.action,
      done.reason,
      done.by,
      this.now(),
      done.kind ?? null,
      changed ? 1 : 0,
      hadDomain ? 1 : 0,
    );
  }

  /** Deletes reports past their 90 days; answers how many went. */
  dropOldReports(): number {
    const before = this.now() - REPORT_KEEP_MS;
    const { n } = this.sql.rows<{ n: number }>(
      'SELECT COUNT(*) AS n FROM reports WHERE at < ?',
      before,
    )[0]!;
    if (n > 0) this.sql.run('DELETE FROM reports WHERE at < ?', before);
    return n;
  }

  reportsSince(since: number, limit: number): StoredReport[] {
    return this.sql.rows<StoredReport>(
      `SELECT r.id, r.site_id AS siteId, s.primary_host AS host, r.reason, r.note, r.email, r.at
         FROM reports r LEFT JOIN sites s ON s.site_id = r.site_id
        WHERE r.at >= ? ORDER BY r.at DESC LIMIT ?`,
      since,
      limit,
    );
  }

  of(
    siteId: string,
  ): { action: ModerationAction; reason: string | null; by: string; at: number }[] {
    return this.sql.rows(
      'SELECT action, reason, by, at FROM moderation WHERE site_id = ? ORDER BY id DESC',
      siteId,
    );
  }

  /** The emails still to go, oldest first: a site's, or every site's. */
  owed(limit: number, siteId: string | null): OwedMail[] {
    return this.sql
      .rows<{
        id: number;
        site_id: string;
        action: ModerationAction;
        kind: ReportReason | null;
        state: SiteState;
      }>(
        `SELECT m.id, m.site_id, m.action, m.kind, s.state
           FROM moderation m JOIN sites s ON s.site_id = m.site_id
          WHERE m.owed = 1 AND COALESCE(m.busy_until, 0) <= ? AND (? IS NULL OR m.site_id = ?)
          ORDER BY COALESCE(m.busy_until, 0), m.id LIMIT ?`,
        this.now(),
        siteId,
        siteId,
        limit,
      )
      .map((m) => {
        // What came before it, back to the last restore: what a restore undid, and whether a takedown took a domain.
        const before = this.sql.rows<{ action: ModerationAction; had_domain: number }>(
          `SELECT action, had_domain FROM moderation WHERE site_id = ? AND id <= ?
              AND id > COALESCE((SELECT MAX(id) FROM moderation WHERE site_id = ? AND id < ? AND action = 'restore'), 0)
            ORDER BY id DESC`,
          m.site_id,
          m.id,
          m.site_id,
          m.id,
        );
        return {
          id: m.id,
          siteId: m.site_id,
          action: m.action,
          kind: m.kind,
          state: m.state,
          after:
            m.action === 'restore'
              ? (before.find(
                  (b): b is typeof b & { action: 'hold' | 'take-down' } => b.action !== 'restore',
                )?.action ?? null)
              : null,
          hadDomain: before.some((b) => b.had_domain === 1),
        };
      });
  }

  /** Takes an email to send: false when it is no longer owed, or someone else is sending it. */
  claimMail(id: number): boolean {
    const now = this.now();
    const row = this.sql.rows<{ id: number }>(
      'SELECT id FROM moderation WHERE id = ? AND owed = 1 AND COALESCE(busy_until, 0) <= ?',
      id,
      now,
    )[0];
    if (!row) return false;
    this.sql.run('UPDATE moderation SET busy_until = ? WHERE id = ?', now + MAIL_HOLD_MS, id);
    return true;
  }

  /** How a claimed email ended: `done`, it is owed no more; else it is tried again, behind those not tried yet. */
  settleMail(id: number, done: boolean): void {
    if (done) this.sql.run('UPDATE moderation SET owed = 0, busy_until = NULL WHERE id = ?', id);
    else this.sql.run('UPDATE moderation SET busy_until = ? WHERE id = ?', this.now(), id);
  }

  /** Nobody is owed an email about this site any more. */
  forgetMail(siteId: string): void {
    this.sql.run('UPDATE moderation SET owed = 0 WHERE site_id = ? AND owed = 1', siteId);
  }
}
