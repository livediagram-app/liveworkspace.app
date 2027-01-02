// The design-level reads and writes of a site's own SQLite (docs/specs/015-api/api.md "Storage"): the tab outline
// a site read carries, the site row a create makes, and a copy's export and import. Runs inside the site's
// Durable Object, on `env.SITE_DB`. The site row's `presentation` column (the slide deck livesites no longer
// has, docs/specs/012-collaboration/presentation-mode.md "Saved data") is never read or written: whatever a site
// holds there stays as it is.

import { copiedPictureNames } from '@liveworkspace/media';
import {
  componentRefIdsFromData,
  remapComponentTabLinks,
  remapTabLinks,
  type CanvasComponent,
  type Element,
} from '@livesites/design';
import { withoutFileLinks, withoutOldSendTo } from '@livesites/design/site';
import { redactTabDataForCommunity } from '@liveworkspace/community/app';
import { redactTabDataAuthors } from '../comments';
import { copyDataWithoutPeople, ownIdIs } from '@liveworkspace/api-kit/hidden-people';
import { mainsForReader } from '../component-redact';
import {
  componentInsertStatements,
  componentRefAddStatements,
  readComponents,
} from '../db/components';
import { sourcePeopleStatements } from '../connected/source-people';
import { servableImageIds } from '../db/image-grants';
import { imageRefAddStatements } from '../db/image-refs';
import { tabStatsOfData, tabStatsStatement } from '../db/tab-stats';
import { tabImageRefIdsFromData } from '../db/site-image-refs';
import { rowToTabSummary, type TabRow } from '../tab-row';
import {
  storedTabConnection,
  tabConnectionStatement,
  takeItemTitle,
} from '@liveworkspace/index-app';
import type { TabConnection } from '@liveworkspace/index-client';
import type { SiteEnv, TabSummaryDTO } from '../types';
import { KINDS } from '@livesites/design/automations';
import {
  copiedRulesOf,
  landedRuleStatements,
  type CopiedRules,
} from '@liveworkspace/automations/room';
import { tabFolderColourOf } from '@liveworkspace/api-schema/tab-folder-colour';
import { mediaClient } from '../media';
import { capStoredName } from '@liveworkspace/api-kit/stored-name';

// What the site knows of itself (site-schema.ts): its name, owner, team, provenance and creation intent. Null
// until the site is started, by a create or by its first open with a grant (startSiteItem).
export type SiteMeta = {
  name: string;
  ownerId: string;
  teamId: string | null;
  source: string | null;
  opensIn: string | null;
  tabKind: string | null;
  createdAt: number;
};

// What a site read takes from the site: its tabs in order (no body) and what it knows of itself.
export type SiteItemOutline = {
  tabs: TabSummaryDTO[];
  // The site's last save.
  savedAt: number;
  meta: SiteMeta | null;
};

type SiteHeadRow = {
  saved_at: number;
  created_at: number;
  name: string;
  owner_id: string;
  team_id: string | null;
  source: string | null;
  opens_in: string | null;
  tab_kind: string | null;
};

const SITE_HEAD_COLS = 'saved_at, created_at, name, owner_id, team_id, source, opens_in, tab_kind';

function metaOf(head: SiteHeadRow | null): SiteMeta | null {
  if (!head || !head.created_at) return null;
  return {
    name: head.name,
    ownerId: head.owner_id,
    teamId: head.team_id,
    source: head.source,
    opensIn: head.opens_in,
    tabKind: head.tab_kind,
    createdAt: head.created_at,
  };
}

export async function readSiteItemOutline(env: SiteEnv, siteId: string): Promise<SiteItemOutline> {
  const [tabs, siteItem] = await env.SITE_DB.batch([
    env.SITE_DB.prepare(
      `SELECT t.id, dt.site_id, t.name, dt.order_index, '' AS data, t.updated_at, dt.folder, dt.folder_color, t.connection,
              CASE WHEN t.connection IS NOT NULL AND json_valid(t.data) THEN json_extract(t.data, '$.targetName') END AS target_name
         FROM site_tabs dt
         JOIN tabs t ON t.id = dt.tab_id
        WHERE dt.site_id = ?
        ORDER BY dt.order_index ASC`,
    ).bind(siteId),
    env.SITE_DB.prepare(`SELECT ${SITE_HEAD_COLS} FROM site WHERE id = ?`).bind(siteId),
  ]);
  const head = (siteItem?.results?.[0] ?? null) as SiteHeadRow | null;
  return {
    tabs: ((tabs?.results ?? []) as TabRow[]).map(rowToTabSummary),
    savedAt: head?.saved_at ?? 0,
    meta: metaOf(head),
  };
}

// What the site knows of itself, alone (no tabs): for the doors that only need its owner or name.
export async function readSiteMeta(env: SiteEnv, siteId: string): Promise<SiteMeta | null> {
  return (await readSiteHead(env, siteId)).meta;
}

// What the site knows of itself and its last save, in one read: the export door's version
// (liveworkspace/docs/specs/006-media/previews.md), without the tab outline.
export async function readSiteHead(
  env: SiteEnv,
  siteId: string,
): Promise<{ meta: SiteMeta | null; savedAt: number }> {
  const head = await env.SITE_DB.prepare(`SELECT ${SITE_HEAD_COLS} FROM site WHERE id = ?`)
    .bind(siteId)
    .first<SiteHeadRow>();
  return {
    meta: metaOf(head ?? null),
    savedAt: head?.saved_at ?? 0,
  };
}

// The site's tabs alone, in order, for the Share dialog's tab picker (@liveworkspace/index-app tabs.ts): each tab's
// id and name from its row, and its kind from the stats written beside it (the editor mode it is drawn in), never
// its content.
export async function readSiteTabs(
  env: SiteEnv,
  siteId: string,
): Promise<{ id: string; name: string; kind: string | null }[]> {
  const { results } = await env.SITE_DB.prepare(
    `SELECT t.id, t.name, s.mode AS kind
       FROM site_tabs dt
       JOIN tabs t ON t.id = dt.tab_id
       LEFT JOIN tab_stats s ON s.tab_id = t.id
      WHERE dt.site_id = ?
      ORDER BY dt.order_index ASC`,
  )
    .bind(siteId)
    .all<{ id: string; name: string; kind: string | null }>();
  return results ?? [];
}

// What a create or a first open writes about the site (startSiteItem, upsertSiteMeta). A started design keeps its
// owner, team, provenance and intent; only its name and last save move after.
type SiteItemStart = {
  name: string;
  ownerId: string;
  teamId: string | null;
  source: string | null;
  opensIn: string | null;
  tabKind: string | null;
  savedAt: number;
  createdAt: number;
};

// Start the site (docs/specs/015-api/api.md "Storage"), or on a site already started rename it and move its
// last save.
export async function initSite(env: SiteEnv, siteId: string, d: SiteItemStart): Promise<void> {
  await env.SITE_DB.prepare(
    `INSERT INTO site (id, saved_at, created_at, name, owner_id, team_id, source, opens_in, tab_kind)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
     ON CONFLICT (id) DO UPDATE SET
       saved_at = excluded.saved_at,
       -- A copy lands unstarted with the index's title for it (its import): starting it keeps that name.
       name = CASE WHEN site.created_at = 0 AND site.name <> '' THEN site.name ELSE excluded.name END,
       created_at = CASE WHEN site.created_at = 0 THEN excluded.created_at ELSE site.created_at END,
       owner_id = CASE WHEN site.created_at = 0 THEN excluded.owner_id ELSE site.owner_id END,
       team_id = CASE WHEN site.created_at = 0 THEN excluded.team_id ELSE site.team_id END,
       source = CASE WHEN site.created_at = 0 THEN excluded.source ELSE site.source END,
       opens_in = CASE WHEN site.created_at = 0 THEN COALESCE(excluded.opens_in, site.opens_in)
                       ELSE site.opens_in END,
       tab_kind = CASE WHEN site.created_at = 0 THEN COALESCE(excluded.tab_kind, site.tab_kind)
                       ELSE site.tab_kind END`,
  )
    .bind(
      siteId,
      d.savedAt,
      d.createdAt,
      d.name,
      d.ownerId,
      d.teamId,
      d.source,
      d.opensIn,
      d.tabKind,
    )
    .run();
}

// A rename (and its save time) on a started design; false when the site is not started.
export async function renameSite(
  env: SiteEnv,
  siteId: string,
  name: string,
  savedAt: number,
): Promise<boolean> {
  const res = await env.SITE_DB.prepare(
    'UPDATE site SET name = ?, saved_at = ? WHERE id = ? AND created_at > 0',
  )
    .bind(name, savedAt, siteId)
    .run();
  return (res.meta.changes ?? 0) > 0;
}

// The index's new name for the site (its title door, routes/internal-items.ts; liveworkspace
// one-explorer-contracts.md "An item's name"): written on a started design and on a copy not opened yet alike,
// whose first open keeps it (the start's name rule), so a copy renamed in the Explorer before anyone opens it opens
// under its new name (Work Tracker 1567). The name written, or null when it holds that name already or holds no row.
// Its last save stays: the index moved its own.
export function takeSiteTitle(env: SiteEnv, siteId: string, title: string): Promise<string | null> {
  const db = env.SITE_DB;
  return takeItemTitle(title, {
    stored: async () =>
      (
        await db
          .prepare('SELECT name FROM site WHERE id = ?')
          .bind(siteId)
          .first<{ name: string }>()
      )?.name ?? null,
    cap: (name, stored) => capStoredName(name, stored, 'site'),
    rename: (name) => db.prepare('UPDATE site SET name = ? WHERE id = ?').bind(name, siteId).run(),
  });
}

// docs/specs/014-identity/transactional-email.md (#1) throttle: claim the right to email the owner about a new
// comment, at most once per window. One conditional UPDATE, so a burst of comment saves can't each fire one.
export async function claimCommentNotify(
  env: SiteEnv,
  siteId: string,
  now: number,
  cutoff: number,
): Promise<boolean> {
  const res = await env.SITE_DB.prepare(
    'UPDATE site SET comment_notified_at = ? WHERE id = ? AND (comment_notified_at IS NULL OR comment_notified_at < ?)',
  )
    .bind(now, siteId, cutoff)
    .run();
  return res.meta.changes === 1;
}

// ---------- Copies --------------------------------------------------------------------------------------------

// A site's content as one Durable Object hands it to another for a copy (docs/specs/015-api/api.md "Copies"):
// tabs under fresh ids (their links re-pointed), the images the source may serve that the copy
// carries (as placement grants, docs/specs/009-elements/images.md "Placement grants"). Sent as one RPC message, so a site past the 32 MiB a message may carry cannot be copied this
// way (the follow-up is to stream it in pages).
export type SiteCopy = {
  // Who makes the copy, as the server knows them: whom its connected sources are held to (connected/source-people.ts).
  // Never from a file; absent from a copy an older object sends, and null where the index named nobody.
  by?: string | null;
  // The copy's name, the index's title for it (internal-items.ts); absent from an index that does not send one,
  // and from a Drive file's import, which names the site as it starts it.
  name?: string;
  // The source's creation intent (docs/specs/013-workspace/default-folders.md): the copy opens as it did.
  opensIn: string | null;
  tabKind: string | null;
  tabs: {
    id: string;
    name: string;
    orderIndex: number;
    folder: string | null;
    // The folder's colour, a hue name; absent from a copy an older object sends.
    folderColor?: string | null;
    data: string;
    elementCount: number | null;
    // A connected tab's connection, carried as exactly `{ id, app, itemId }` (connected-tabs.md "Copies carry
    // nothing"): the index opens it only in its own host and tab, so in the copy it offers Connect Again.
    connection?: TabConnection | null;
  }[];
  // Images of the copied bodies the source may serve: granted on the copy.
  grants: string[];
  // Whose the copied bodies' images are, as the source learned them (image_owners), so the copy need not ask.
  owners: [id: string, owner: string][];
  // The component library (docs/specs/009-elements/components.md): every main, or for a one-tab copy the mains its
  // instances use. Absent from a copy of a site without one.
  components?: CanvasComponent[];
  // The source's Automations rules (docs/specs/013-workspace/automations.md), for a copy its own people make and a
  // file's import: they land turned off, their tabs at the copy's ids. Absent from a copy made through a share link
  // or a Community post, whose maker never saw the rules.
  automations?: CopiedRules;
};

// Every tab of the site (or one) with its body, in order: the read a copy makes, and the Drive file's
// (site-file.ts).
export type ContentTabRow = {
  id: string;
  name: string;
  order_index: number;
  folder: string | null;
  folder_color: string | null;
  data: string;
  element_count: number | null;
  connection: string | null;
};

export async function readContentTabRows(
  env: SiteEnv,
  siteId: string,
  onlyTabId: string | null,
): Promise<ContentTabRow[]> {
  const tabRows = await env.SITE_DB.prepare(
    `SELECT t.id, t.name, dt.order_index, dt.folder, dt.folder_color, t.data, t.element_count, t.connection
       FROM site_tabs dt
       JOIN tabs t ON t.id = dt.tab_id
      WHERE dt.site_id = ?${onlyTabId === null ? '' : ' AND dt.tab_id = ?'}
      ORDER BY dt.order_index ASC`,
  )
    .bind(...(onlyTabId === null ? [siteId] : [siteId, onlyTabId]))
    .all<ContentTabRow>();
  return tabRows.results ?? [];
}

// The source side of a copy. `onlyTabId`: a tab-scoped visitor's copy takes that tab only. `copierId`: who copies (null when the index did not say); anyone but the owner
// copies the comments as the tab read serves them to them, every author id but their own blanked.
// `community`: a copy through a Community post's open link (docs/specs/025-community/community.md) carries the
// design without its comments or the people on its actions.
export async function exportSiteCopy(
  env: SiteEnv,
  siteId: string,
  onlyTabId: string | null,
  copierId: string | null,
  community = false,
  // The copy carries the site's Automations rules (site-room-doors.ts exportCopy decides).
  withRules = false,
): Promise<SiteCopy | null> {
  const siteItem = await env.SITE_DB.prepare(
    'SELECT opens_in, tab_kind, owner_id FROM site WHERE id = ?',
  )
    .bind(siteId)
    .first<{
      opens_in: string | null;
      tab_kind: string | null;
      owner_id: string | null;
    }>();
  const redactAuthorsFor = copierId !== null && copierId !== siteItem?.owner_id ? copierId : null;
  const rows = await readContentTabRows(env, siteId, onlyTabId);
  // Every fresh tab id minted up front, so a tab or element link on one tab can be re-pointed at its sibling's copy.
  const tabIdMap = new Map(rows.map((row) => [row.id, crypto.randomUUID()]));
  const tabs = rows.map((row) => {
    // A copy carries neither a Contact form's old setting nor a file embed's link.
    const remapped = withoutFileLinksInData(
      withoutOldSendToInData(remapTabDataLinks(row.data, tabIdMap)),
    );
    return {
      id: tabIdMap.get(row.id)!,
      name: row.name,
      orderIndex: row.order_index,
      folder: row.folder,
      folderColor: row.folder ? row.folder_color : null,
      data: community
        ? redactTabDataForCommunity(remapped).data
        : redactAuthorsFor !== null
          ? copyDataWithoutPeople(
              redactTabDataAuthors(remapped, redactAuthorsFor),
              ownIdIs(redactAuthorsFor),
            )
          : remapped,
      // Link remapping rewrites ids inside elements, never their number, so the count carries over.
      elementCount: row.element_count,
      // Not through a Community post's link: a stranger's copy names no other item.
      connection: community ? null : storedTabConnection(row.connection),
    };
  });
  const placed = [...new Set(rows.flatMap((row) => tabImageRefIdsFromData(row.data)))];
  // A copy names the pictures this one holds now (media.md "Pictures follow their file").
  const names = await copiedPictureNames(mediaClient(env), siteId, placed);
  const grants = names.ids([...(await servableImageIds(env, siteId, placed))]);
  for (const tab of tabs) tab.data = names.text(tab.data);
  const owners = await env.SITE_DB.prepare(
    'SELECT image_id AS id, owner_id FROM image_owners WHERE image_id IN (SELECT value FROM json_each(?))',
  )
    .bind(JSON.stringify(placed))
    .all<{ id: string; owner_id: string }>();
  // Mains keep their ids (the copied instances name them), redacted for the copier as the tabs are.
  const mains = await readComponents(env, onlyTabId === null ? {} : { tabIds: [onlyTabId] });
  const components = remapComponentTabLinks(
    mainsForReader(mains, { community, redactFor: redactAuthorsFor, copy: true }),
    tabIdMap,
  );
  const rules = withRules && !community ? copiedRulesOf(env, tabIdMap) : null;
  return {
    by: copierId,
    opensIn: siteItem?.opens_in ?? null,
    tabKind: siteItem?.tab_kind ?? null,
    tabs,
    grants,
    owners: owners.results.map((r): [string, string] => [names.text(r.id), r.owner_id]),
    ...(components.length > 0
      ? { components: JSON.parse(names.text(JSON.stringify(components))) as typeof components }
      : {}),
    ...(rules ? { automations: rules } : {}),
  };
}

// A tab's stored `data` with no Contact form's old setting: parsed only when it may hold one. The copy's forms get rules
// of their own (enquiries/form-moves.ts), which send nothing where the source's did.
export function withoutOldSendToInData(data: string): string {
  if (!data.includes('"sendTo"')) return data;
  try {
    const tab = JSON.parse(data) as { site?: unknown };
    const site = withoutOldSendTo(tab.site);
    return site === tab.site ? data : JSON.stringify({ ...tab, site });
  } catch {
    return data;
  }
}

// A tab's stored `data` with no embedded file's site link, which is the copied site's own (video-and-embeds.md "Our own
// files"): parsed only when it may hold one.
export function withoutFileLinksInData(data: string): string {
  if (!data.includes('"embed"') || !data.includes('"code"')) return data;
  try {
    const tab = JSON.parse(data) as { site?: unknown };
    const site = withoutFileLinks(tab.site);
    return site === tab.site ? data : JSON.stringify({ ...tab, site });
  } catch {
    return data;
  }
}

// The site in a tab's stored `data`: parsed only when it may connect something.
function siteOfData(data: string): unknown {
  if (!data.includes('"source"')) return undefined;
  try {
    return (JSON.parse(data) as { site?: unknown } | null)?.site;
  } catch {
    return undefined;
  }
}

// Re-point the tab / element links inside one tab's stored `data` JSON at the copy's tab ids. The data is only
// parsed when it mentions a tab id, so the common link-free tab is copied byte for byte.
function remapTabDataLinks(data: string, tabIdMap: Map<string, string>): string {
  // A tab or element link, or a Tab Window's tab: nothing to re-point without one.
  if (!data.includes('"tabId"') && !data.includes('"windowTabId"')) return data;
  try {
    const parsed = JSON.parse(data) as { elements?: Element[] };
    if (!Array.isArray(parsed.elements)) return data;
    return JSON.stringify({ ...parsed, elements: remapTabLinks(parsed.elements, tabIdMap) });
  } catch {
    return data;
  }
}

// The target side of a copy: the site's row and everything the export carried, in one transaction, so a copy
// lands whole or not at all. The collaboration index,
// listing summary and media references follow from the outbox.
export async function importSiteCopy(
  env: SiteEnv,
  siteId: string,
  copy: SiteCopy,
  now = Date.now(),
): Promise<void> {
  const db = env.SITE_DB;
  // A copy makes a new site: one that already holds content keeps it, and nothing is written. Read and write
  // run back to back in the site's own object, so nothing lands between them.
  const held = await db
    .prepare('SELECT EXISTS (SELECT 1 FROM site_tabs WHERE site_id = ?1) AS held')
    .bind(siteId)
    .first<{ held: number }>();
  if (held?.held) throw new Error('site_not_empty');
  const stmts: D1PreparedStatement[] = [
    db
      .prepare(
        // created_at stays 0: the copy's first open with a grant starts it, as its new owner (initSite).
        // Its name is the index's title for it, which that start keeps (initSite).
        `INSERT INTO site (id, saved_at, created_at, opens_in, tab_kind, name) VALUES (?1, ?2, 0, ?3, ?4, ?5)
         ON CONFLICT (id) DO UPDATE SET saved_at = excluded.saved_at,
           opens_in = excluded.opens_in, tab_kind = excluded.tab_kind,
           name = CASE WHEN site.created_at = 0 AND excluded.name <> '' THEN excluded.name ELSE site.name END`,
      )
      .bind(siteId, now, copy.opensIn ?? null, copy.tabKind ?? null, copy.name ?? ''),
  ];
  for (const tab of copy.tabs) {
    stmts.push(
      db
        .prepare(
          'INSERT INTO tabs (id, name, data, updated_at, element_count, rev) VALUES (?, ?, ?, ?, ?, 1)',
        )
        .bind(tab.id, tab.name, tab.data, now, tab.elementCount ?? null),
      db
        .prepare(
          'INSERT INTO site_tabs (site_id, tab_id, order_index, added_at, folder, folder_color) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .bind(
          siteId,
          tab.id,
          tab.orderIndex,
          now,
          tab.folder,
          tab.folder ? (tabFolderColourOf(tab.folderColor) ?? null) : null,
        ),
      // From the copied body itself (docs/specs/013-workspace/explorer-details-view.md).
      tabStatsStatement(env, tab.id, tabStatsOfData(tab.data).stats, now),
      // After the link, so the reference triggers queue the copy's images for the media service.
      ...imageRefAddStatements(env, tab.id, tabImageRefIdsFromData(tab.data)),
      ...componentRefAddStatements(env, tab.id, componentRefIdsFromData(tab.data)),
    );
    if (tab.connection) stmts.push(tabConnectionStatement(db, tab.id, tab.connection));
    stmts.push(
      ...(await sourcePeopleStatements(db, null, siteOfData(tab.data), copy.by ?? null, now)),
    );
  }
  stmts.push(...componentInsertStatements(env, copy.components ?? []));
  if (copy.owners.length > 0) {
    stmts.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO image_owners (image_id, owner_id)
           SELECT value ->> '$[0]', value ->> '$[1]' FROM json_each(?)`,
        )
        .bind(JSON.stringify(copy.owners)),
    );
  }
  // The placement grants the copy carries (db/image-grants.ts): the images its source could serve. The copier's own
  // need none, and one more grant than needed serves nothing the copy's owner could not already.
  if (copy.grants.length > 0) {
    stmts.push(
      db
        .prepare(
          'INSERT OR IGNORE INTO image_grants (image_id, created_at) SELECT value, ? FROM json_each(?)',
        )
        .bind(now, JSON.stringify(copy.grants)),
    );
  }
  // Its rules, turned off, in the same transaction (@liveworkspace/automations/room rules-file.ts). All off, so
  // nothing is heard or scheduled until someone turns one on.
  stmts.push(...landedRuleStatements(env.SITE_DB, KINDS, copy.automations, now));
  await db.batch(stmts);
}
