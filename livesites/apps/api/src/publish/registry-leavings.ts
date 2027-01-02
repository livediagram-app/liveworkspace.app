// What the registry still has to clear away (blueprint publish-api.md "The daily run"): the published files of sites
// unpublished for 30 days, and the custom hostnames freed here but not yet deleted at Cloudflare. Over the registry's own
// SQLite, and synchronous: each claim checks and writes in one step.

import { UNPUBLISHED_RELEASE_MS } from './constants';
import type { RegistrySql } from './registry-core';

/** A custom hostname to delete at Cloudflare. */
export type LeftHostname = { cfId: string; siteId: string };

export class RegistryLeavings {
  private readonly sql: RegistrySql;
  private readonly now: () => number;

  constructor(sql: RegistrySql, now: () => number) {
    this.sql = sql;
    this.now = now;
  }

  // ---- Published files ------------------------------------------------------------------------------------------------

  // Unpublished now, and for 30 days by both clocks: since it was, and since its files may count from. `clearing`: it
  // may have files with no build to point at (a deletion that stopped part way, or a publish after one that hasn't
  // gone live), and is due all the same.
  private static readonly DUE = `state = 'unpublished' AND unpublished_at IS NOT NULL
    AND MAX(unpublished_at, COALESCE(files_from, 0)) <= ? AND (build_id IS NOT NULL OR clearing = 1)`;

  /** The sites whose published files are due to be deleted, oldest first. */
  filesDue(limit: number): string[] {
    return this.sql
      .rows<{ site_id: string }>(
        `SELECT site_id FROM sites WHERE ${RegistryLeavings.DUE}
          ORDER BY MAX(unpublished_at, COALESCE(files_from, 0)), unpublished_at, site_id LIMIT ?`,
        this.now() - UNPUBLISHED_RELEASE_MS,
        limit,
      )
      .map((r) => r.site_id);
  }

  /** Claims a site's files for deletion, only while they are due: from here it has no build to go back to. */
  claimFiles(siteId: string): boolean {
    const due = this.sql.rows(
      `SELECT 1 FROM sites WHERE site_id = ? AND ${RegistryLeavings.DUE}`,
      siteId,
      this.now() - UNPUBLISHED_RELEASE_MS,
    );
    if (due.length === 0) return false;
    this.sql.run(
      'UPDATE sites SET build_id = NULL, frame_origins = NULL, clearing = 1, version = version + 1 WHERE site_id = ?',
      siteId,
    );
    return true;
  }

  /** A publish is about to put files under a site that has none. Until it goes live (which clears this) they are the
   *  daily run's to delete, whatever becomes of the publish. */
  filesComing(siteId: string): void {
    this.sql.run('UPDATE sites SET clearing = 1 WHERE site_id = ? AND build_id IS NULL', siteId);
  }

  /** A site's files are gone. */
  filesDeleted(siteId: string): void {
    this.sql.run('UPDATE sites SET clearing = 0 WHERE site_id = ?', siteId);
  }

  /** Puts a site whose deletion failed behind the others due: as though it fell due now. */
  filesLater(siteId: string): void {
    this.sql.run(
      "UPDATE sites SET files_from = ? WHERE site_id = ? AND state = 'unpublished'",
      this.now() - UNPUBLISHED_RELEASE_MS,
      siteId,
    );
  }

  // ---- Custom hostnames -----------------------------------------------------------------------------------------------

  leaveHostname(cfId: string, siteId: string): void {
    this.sql.run(
      'INSERT OR IGNORE INTO left_hostnames (cf_id, site_id, at) VALUES (?, ?, ?)',
      cfId,
      siteId,
      this.now(),
    );
  }

  /** A hostname a site adopted again (Connect Domain finds the one left at Cloudflare) is no longer left behind. */
  adoptHostname(cfId: string | null): void {
    if (cfId) this.sql.run('DELETE FROM left_hostnames WHERE cf_id = ?', cfId);
  }

  /** The hostnames to delete at Cloudflare, longest waiting first: a site's, or every site's. */
  leftHostnames(limit: number, siteId: string | null): LeftHostname[] {
    return this.sql.rows<LeftHostname>(
      `SELECT cf_id AS cfId, site_id AS siteId FROM left_hostnames WHERE ? IS NULL OR site_id = ?
        ORDER BY at, cf_id LIMIT ?`,
      siteId,
      siteId,
      limit,
    );
  }

  /** Whether a hostname is still left behind, asked just before it is deleted. */
  isLeft(cfId: string): boolean {
    return this.sql.rows('SELECT 1 FROM left_hostnames WHERE cf_id = ?', cfId).length > 0;
  }

  /** One that couldn't be deleted goes behind the others. */
  hostnameLater(cfId: string): void {
    this.sql.run('UPDATE left_hostnames SET at = ? WHERE cf_id = ?', this.now(), cfId);
  }
}
