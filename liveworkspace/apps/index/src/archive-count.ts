// How many are in a space's Archive, for its Archive tab (blueprints/archive.md "The tab"), counted in the batch the
// space's Dashboard already runs (space-dash.ts).

import {
  SPACE_DASH_ARCHIVED_CAP,
  spaceDashCount,
  type App,
  type SpaceDashCount,
} from '@liveworkspace/index-client';
import type { BuiltQuery } from './home-dash';

/** How many are in the space's Archive, one past a small cap: the first few of the live index's own range of its archive
 *  scopes. */
export function buildArchivedCountQuery(
  scopes: readonly string[],
  app: App | undefined,
): BuiltQuery {
  const inApp = app ? ' AND x.app = ?' : '';
  const sql = `SELECT COUNT(*) AS n FROM (SELECT 1 FROM items x INDEXED BY ${app ? 'items_live_app' : 'items_live'}
    WHERE x.scope IN (SELECT value FROM json_each(?)) AND x.trashed_at IS NULL${inApp} LIMIT ${SPACE_DASH_ARCHIVED_CAP + 1})`;
  return { sql, args: [JSON.stringify(scopes), ...(app ? [app] : [])] };
}

/** The count from its answer. */
export const archivedCountOf = (answer: unknown): SpaceDashCount =>
  spaceDashCount(
    (answer as D1Result<{ n: number }> | undefined)?.results[0]?.n ?? 0,
    SPACE_DASH_ARCHIVED_CAP,
  );
