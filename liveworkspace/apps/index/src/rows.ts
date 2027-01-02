// Item rows and their wire shape. Decorating a page for the person asking (last opened, link
// access) is one D1 batch of three statements whatever the page's size, never a query per item.

import { FILE_KIND } from '@liveworkspace/index-client';
import {
  type ItemApp,
  type Item,
  type ItemSource,
  type ItemSummary,
  type Kind,
  type Level,
  type TrashReason,
} from '@liveworkspace/index-client';
import { trashPurgeDueAt } from '@liveworkspace/api-schema/trash';
import { myWorkOwner } from '@liveworkspace/api-schema/my-work';
import type { Person } from './auth';
import type { Env } from './env';
import { isInOwnSpace, isOwnersAlone, spaceIdOf, spaceSeenBy } from './my-work';

export type ItemRow = {
  id: string;
  app: ItemApp;
  kind: Kind;
  owner_id: string;
  team_id: string | null;
  scope: string;
  folder_id: string | null;
  title: string;
  source: ItemSource | null;
  intent: string | null;
  summary: string;
  created_at: number;
  updated_at: number;
  trashed_at: number | null;
  trash_reason: TrashReason | null;
  // In its space's Archive since (blueprints/archive.md); its scope is then `a:` and the space's, or `a:<owner>`.
  archived_at: number | null;
  // When the daily sweep purges it, set from its space's tier as it went into the Trash (trash-retention.ts); NULL
  // out of the Trash, and for an item trashed before dates were stored, which keeps trashed_at + 30 days.
  purge_at?: number | null;
};

export const ITEM_COLUMNS =
  'i.id, i.app, i.kind, i.owner_id, i.team_id, i.scope, i.folder_id, i.title, i.source, i.intent, ' +
  'i.summary, i.created_at, i.updated_at, i.trashed_at, i.trash_reason, i.archived_at, i.purge_at';

// How a caller reaches an item: as its owner, as a joined member of its team, or through a link.
export type Access = {
  level: Level;
  tabId: string | null;
  via: 'owner' | 'team' | 'link';
  code: string | null;
  // Reached through a public link (a Community post's): what the app shows such a link is its own to decide.
  public?: true;
  // Reached through a site's link: the site it was made for. `public` is set with it.
  site?: string;
};

export async function getItemRow(env: Env, id: string): Promise<ItemRow | null> {
  return env.INDEX_DB.prepare(`SELECT ${ITEM_COLUMNS} FROM items i WHERE i.id = ?`)
    .bind(id)
    .first<ItemRow>();
}

/** The access of someone known to be in the item's space: what answers a create, a move or a copy. */
export const memberAccess = (
  row: Pick<ItemRow, 'owner_id' | 'team_id'>,
  person: Pick<Person, 'id' | 'own'> | null,
): Access => ({
  level: 'edit',
  tabId: null,
  via: row.team_id === null && !(person && isInOwnSpace(row, person)) ? 'team' : 'owner',
  code: null,
});

// Owner or joined team member: edit everything, no link needed.
export function directAccess(
  row: Pick<ItemRow, 'owner_id' | 'team_id' | 'archived_at'> & { scope?: string },
  person: Person | null,
): Access | null {
  if (!person) return null;
  // A team's item is the team's (one-explorer-contracts.md "Items": `teamId` set, owned by a team): its maker reaches it
  // as a member like any other, so once they leave or are removed it no longer answers to them as its owner.
  if (row.owner_id === person.id && row.team_id === null) {
    return { level: 'edit', tabId: null, via: 'owner', code: null };
  }
  // A space's they are in, archived or not; never what its owner alone archived.
  const space = spaceIdOf(row);
  if (space && space === person.own) {
    return { level: 'edit', tabId: null, via: 'owner', code: null };
  }
  if (space && person.teams.includes(space)) {
    return { level: 'edit', tabId: null, via: 'team', code: null };
  }
  return null;
}

function parseSummary(text: string): ItemSummary {
  try {
    const value = JSON.parse(text) as unknown;
    return value && typeof value === 'object' && !Array.isArray(value)
      ? (value as ItemSummary)
      : {};
  } catch {
    return {};
  }
}

type Extras = {
  lastOpenedAt: number | null;
  hiddenFromRecent: boolean;
  // Whether it has a live share link (the owner's or a team member's Shared badge).
  hasLinks?: boolean;
};

// The space an answer names. A link's visitor is told of none that was made for a person; everyone else, by spaceSeenBy.
const teamIdFor = (row: ItemRow, access: Access, person: Person | null): string | null =>
  access.via === 'link'
    ? myWorkOwner(row.team_id) === null
      ? row.team_id
      : null
    : spaceSeenBy(row, person);

export function toItem(row: ItemRow, access: Access, extras: Extras, person: Person | null): Item {
  return {
    id: row.id,
    app: row.app,
    kind: row.kind,
    title: row.title,
    ownerId: row.owner_id,
    teamId: teamIdFor(row, access, person),
    folderId: row.folder_id,
    source: row.source,
    intent: row.intent,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    trashedAt: row.trashed_at,
    trashReason: row.trash_reason,
    purgeAt: row.trashed_at === null ? null : trashPurgeDueAt(row.trashed_at, row.purge_at),
    archivedAt: row.archived_at ?? null,
    ...(isOwnersAlone(row) ? { archivedAlone: true as const } : {}),
    summary: parseSummary(row.summary),
    access: access.level,
    lastOpenedAt: extras.lastOpenedAt,
    hiddenFromRecent: extras.hiddenFromRecent,
    hasLinks: extras.hasLinks === true,
    sharedVia: access.via === 'link' ? access.code : null,
  };
}

// The live-link predicate on a share_links alias.
export const LIVE_LINK = (alias: string) =>
  `(${alias}.expires_at IS NULL OR ${alias}.expires_at > ?)`;

// Items as the person sees them. `known` carries access already worked out (a single item's, or a
// link's); everything else is found here, in one batch. A row the person cannot reach is dropped.
export async function decorate(
  env: Env,
  person: Person | null,
  rows: ItemRow[],
  known: Map<string, Access> = new Map(),
): Promise<Item[]> {
  // A caller from before files (auth.ts `files`) is listed none; one it named itself is answered.
  if (person && !person.files)
    rows = rows.filter((row) => row.kind !== FILE_KIND || known.has(row.id));
  if (rows.length === 0) return [];
  const access = new Map(known);
  for (const row of rows) {
    if (access.has(row.id)) continue;
    const direct = directAccess(row, person);
    if (direct) access.set(row.id, direct);
  }
  const none: Extras = {
    lastOpenedAt: null,
    hiddenFromRecent: false,
  };
  if (!person) {
    return rows.flatMap((row) => {
      const a = access.get(row.id);
      return a ? [toItem(row, a, none, person)] : [];
    });
  }

  const ids = JSON.stringify(rows.map((r) => r.id));
  const viaLink = JSON.stringify(rows.filter((r) => !access.has(r.id)).map((r) => r.id));
  // Items the person manages (owner or team): whether each has a live link, for its Shared badge.
  const managed = JSON.stringify(
    rows.filter((r) => access.get(r.id)?.via !== 'link' && access.has(r.id)).map((r) => r.id),
  );
  const db = env.INDEX_DB;
  const now = Date.now();
  const [opens, links, shared] = (await db.batch([
    db
      .prepare(
        'SELECT item_id, last_opened_at, hidden FROM opens WHERE person_id = ? AND item_id IN (SELECT value FROM json_each(?))',
      )
      .bind(person.id, ids),
    db
      .prepare(
        `SELECT sw.item_id, sl.code, sl.level, sl.tab_id FROM shared_with sw
         JOIN share_links sl ON sl.code = sw.share_code AND sl.item_id = sw.item_id
         WHERE sw.person_id = ? AND sw.item_id IN (SELECT value FROM json_each(?)) AND ${LIVE_LINK('sl')}`,
      )
      .bind(person.id, viaLink, now),
    db
      .prepare(
        `SELECT DISTINCT sl.item_id FROM share_links sl
         WHERE sl.item_id IN (SELECT value FROM json_each(?)) AND ${LIVE_LINK('sl')}`,
      )
      .bind(managed, now),
  ])) as D1Result<Record<string, unknown>>[];
  const withLinks = new Set(shared!.results.map((r) => r.item_id as string));

  // An item hidden before it was ever opened has last_opened_at 0: never opened.
  const opened = new Map<string, number>();
  const hidden = new Set<string>();
  for (const r of opens!.results) {
    if ((r.last_opened_at as number) > 0)
      opened.set(r.item_id as string, r.last_opened_at as number);
    if (r.hidden === 1) hidden.add(r.item_id as string);
  }
  for (const r of links!.results) {
    access.set(r.item_id as string, {
      level: r.level as Level,
      tabId: (r.tab_id as string | null) ?? null,
      via: 'link',
      code: r.code as string,
    });
  }
  return rows.flatMap((row) => {
    const a = access.get(row.id);
    if (!a) return [];
    return [
      toItem(
        row,
        a,
        {
          lastOpenedAt: opened.get(row.id) ?? null,
          hiddenFromRecent: hidden.has(row.id),
          hasLinks: withLinks.has(row.id),
        },
        person,
      ),
    ];
  });
}
