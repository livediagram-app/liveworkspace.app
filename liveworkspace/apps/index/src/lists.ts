// The Explorer's lists (`GET /items`, `GET /trash`): one query per page, keyset-paged, each driven by an
// index that starts with the person (their scopes, their opens or shared rows) or with one
// folder, so a page costs what the person holds, never the table. The plans are pinned by a test
// (lists.test.ts "query plans").

import {
  FILE_KIND,
  LIST_COUNT_CAP,
  LIVE_NOW_MINUTES,
  USE_WINDOW_DAYS,
  type ItemApp,
  type HomeDash,
  type Item,
  type ItemOwner,
  type ItemSource,
  type ItemView,
  type ListCounts,
  type MineCount,
} from '@liveworkspace/index-client';
import {
  archivesOf,
  ownLiveScopes,
  scopesOf,
  spaceScopes,
  withArchives,
  type Person,
} from './auth';
import { encodeCursor, type Cursor, type TrashCursor } from './codec';
import type { Env } from './env';
import {
  buildLayoutQuery,
  buildLiveNowQuery,
  buildPinsQuery,
  editorOf,
  layoutOf,
  type LiveNowRow,
} from './home-dash';
import { itemMarksOf, type ItemMarks } from './item-marks';
import { decorate, ITEM_COLUMNS, LIVE_LINK, type ItemRow } from './rows';
import { holdsWord } from './title-match';
import {
  buildShortStayQuery,
  buildTrashQuery,
  longerStays,
  type ShortStay,
  type TrashStays,
} from './trash-list';

// The Explorer's filters (its lens), checked by the route. Values of one combine with or.
export type ListFilters = {
  // The apps the items open in (the lens's Opens in).
  apps?: ItemApp[];
  // Search words: each in the title or the folder's name.
  words?: string[];
  source?: ItemSource[];
  since?: number;
  owner?: ItemOwner;
  // Last words of the creation intent.
  intent?: string[];
  // The mode the item's app last reported in its summary (livediagram's `diagram`, `draw`, `workshop`).
  modes?: string[];
  // Where it lives: the person's own scope, reached through a link, or these joined teams.
  space?: { mine: boolean; shared: boolean; teams: string[] };
};

export type ListSpec = ListFilters & {
  view: ItemView;
  app?: ItemApp;
  // A folder the person can reach (checked by the route).
  folder?: string;
  // With `folder`: its subfolders' items too, at any depth.
  deep?: boolean;
  // Only these scopes (the `team` filter), or every scope the person has.
  scopes?: string[];
  limit: number;
  // The Trash's own (`name` in it), or in the Trash one from before its order, which pages on in the last changed one.
  cursor?: Cursor | TrashCursor;
  // The Trash only: the scopes whose tier now keeps longer than a stored date (trash-list.ts).
  stays?: TrashStays;
  // Recent's first page only: also this many Most Used items, from the same request (Home's Most Used and Recent).
  used?: number;
  // A first page only: also how many live items are in every space the person is in (My Work and each of their
  // teams, in the app asked), counted up to this many (Home's hero pill), and whether they can open anything at all there (Home's first run). Home's
  // three reads in one request.
  mine?: number;
  any?: boolean;
  // A first page only: also up to this many of the person's own and their teams' live items, the most recently made
  // first (Home's New).
  newest?: number;
  // A first page only: also Home's dashboard (home-dash.ts), Live Now over the past hour.
  dash?: boolean;
  // A first page of `all` or `unsorted` only: also how many items the whole list holds, by app (a space root's kind
  // chips and Files count, buildListCountsQuery).
  counts?: boolean;
};

type BuiltQuery = { sql: string; args: unknown[] };

const IN_JSON = 'IN (SELECT value FROM json_each(?))';

/** `scopes` with each space's Archive beside it (blueprints/archive.md "Lists"): Search and the Trash read it wherever
 *  they read the space's items; no other list ever does, nor a space's Drive sync, which reads the space's own scope
 *  alone. */
const withArchived = (person: Person, scopes: readonly string[]): string[] =>
  person.driveSpace ? [...scopes] : withArchives(person.id, scopes);
const DAY_MS = 86_400_000;

/**
 * Most Used: the items the person opened in the last USE_WINDOW_DAYS UTC days, the most opens first, ties to the
 * one opened last, then by id; an item with no open in the window is not there. Live, reachable items only, in the
 * app and scopes asked. The person's window of use_days is grouped first (read through use_days_person_day), so the
 * cost is the rows they made in the window, however many items or people the index holds; then at most `limit`
 * items are joined.
 */
export function buildMostUsedQuery(
  person: Person,
  spec: Pick<ListSpec, 'app' | 'scopes'> & { limit: number },
  now = Date.now(),
): BuiltQuery {
  const allScopes = JSON.stringify(scopesOf(person));
  const from = Math.floor(now / DAY_MS) - USE_WINDOW_DAYS + 1;
  const where = [
    'i.trashed_at IS NULL',
    // Most Used and Recent leaves out what the person hid from Recent, as Recent does.
    'COALESCE(o.hidden, 0) = 0',
    `((i.owner_id = ? AND i.team_id IS NULL) OR i.scope ${IN_JSON} OR EXISTS (SELECT 1 FROM shared_with sw2 JOIN share_links sl2
      ON sl2.code = sw2.share_code AND sl2.item_id = sw2.item_id
      WHERE sw2.person_id = ? AND sw2.item_id = i.id AND ${LIVE_LINK('sl2')}))`,
  ];
  // In the order the SQL reads them: the window, the opens join, then the WHERE.
  const args: unknown[] = [person.id, from, person.id, person.id, allScopes, person.id, now];
  if (spec.scopes) {
    where.push(`i.scope ${IN_JSON}`);
    args.push(JSON.stringify(spec.scopes));
  }
  if (spec.app) {
    where.push('i.app = ?');
    args.push(spec.app);
  }
  args.push(spec.limit);
  // use_history: each day in the window it was opened and how often ("20416:3,20419:1"), for Home's day chart.
  const sql = `SELECT ${ITEM_COLUMNS}, u.use_days, u.use_opens, u.use_history, COALESCE(o.last_opened_at, 0) AS sort_at
    FROM (SELECT item_id, COUNT(*) AS use_days, SUM(opens) AS use_opens,
        GROUP_CONCAT(day || ':' || opens) AS use_history FROM use_days
      WHERE person_id = ? AND day >= ? GROUP BY item_id) u
    JOIN items i ON i.id = u.item_id
    LEFT JOIN opens o ON o.person_id = ? AND o.item_id = u.item_id
    WHERE ${where.join(' AND ')}
    ORDER BY u.use_opens DESC, sort_at DESC, i.id DESC LIMIT ?`;
  return { sql, args };
}

/**
 * Most Used's day chart: the opens on each of the window's USE_WINDOW_DAYS UTC days, the oldest first and today last,
 * from the query's `use_history` ("day:opens" pairs, in no order). A day outside the window, or a malformed pair, is
 * left out.
 */
export function useHistoryOf(pairs: string | null, now: number): number[] {
  const today = Math.floor(now / DAY_MS);
  const days = Array.from({ length: USE_WINDOW_DAYS }, () => 0);
  for (const pair of pairs ? pairs.split(',') : []) {
    const [day, opens] = pair.split(':').map(Number);
    const at = USE_WINDOW_DAYS - 1 - (today - day!);
    if (Number.isInteger(at) && at >= 0 && at < USE_WINDOW_DAYS && opens! > 0) days[at] = opens!;
  }
  return days;
}

// A folder and every folder under it, at any depth (the folders_parent index, a step per level).
const SUBTREE = `IN (WITH RECURSIVE sub(id) AS (SELECT ? UNION SELECT f.id FROM folders f JOIN sub ON f.parent_id = sub.id)
  SELECT id FROM sub)`;

/**
 * The filters' clauses over `items i`, for every list and Shared With Me: each word in the title or the
 * folder's name (the person's own folders, so another's names find nothing), the source, the last change,
 * whose it is, the intent's last word, the mode it opens in, and where it lives.
 */
export function filterClauses(
  person: Person,
  filters: ListFilters,
): { where: string[]; args: unknown[] } {
  const where: string[] = [];
  const args: unknown[] = [];
  const allScopes = JSON.stringify(scopesOf(person));
  for (const word of filters.words ?? []) {
    // `instr`, never a bound LIKE: D1 refuses a LIKE pattern over 50 bytes, and a word may be 200 characters. SQLite's
    // `lower` folds ASCII alone, so a word with other cased letters is looked for in each spelling (title-match.ts).
    const title = holdsWord('i.title', word);
    const folder = holdsWord('f.name', word);
    where.push(
      `(${title.sql}
        OR i.folder_id IN (SELECT f.id FROM folders f WHERE f.scope ${IN_JSON} AND ${folder.sql}))`,
    );
    args.push(title.arg, allScopes, folder.arg);
  }
  if (filters.apps?.length) {
    where.push(`i.app ${IN_JSON}`);
    args.push(JSON.stringify(filters.apps));
  }
  if (filters.source?.length) {
    where.push(`i.source ${IN_JSON}`);
    args.push(JSON.stringify(filters.source));
  }
  if (filters.since !== undefined) {
    where.push('i.updated_at >= ?');
    args.push(filters.since);
  }
  if (filters.owner) {
    where.push(filters.owner === 'me' ? 'i.owner_id = ?' : 'i.owner_id <> ?');
    args.push(person.id);
  }
  if (filters.intent?.length) {
    // "plan:board:kanban" ends in "kanban"; a one-word intent is its own last word.
    where.push(
      `(${filters.intent.map(() => "(i.intent = ? OR i.intent LIKE '%:' || ?)").join(' OR ')})`,
    );
    for (const word of filters.intent) args.push(word, word);
  }
  if (filters.modes?.length) {
    // Read from the row the list already holds: no index, and none needed (the scope or folder drives the plan).
    where.push(`json_extract(i.summary, '$.mode') ${IN_JSON}`);
    args.push(JSON.stringify(filters.modes));
  }
  if (filters.space) {
    const { mine, shared, teams } = filters.space;
    // A space's Archive with it (only the Archive, Search and the Trash ever meet those rows).
    const scopes = withArchived(person, [
      ...(mine ? ownLiveScopes(person) : []),
      ...teams.flatMap(spaceScopes),
    ]);
    const parts: string[] = [];
    if (scopes.length > 0) {
      parts.push(`i.scope ${IN_JSON}`);
      args.push(JSON.stringify(scopes));
    }
    if (shared) {
      // What is archived in their spaces is theirs too, not shared with them.
      parts.push(`i.scope NOT ${IN_JSON}`);
      args.push(JSON.stringify(withArchived(person, scopesOf(person))));
    }
    where.push(parts.length > 0 ? `(${parts.join(' OR ')})` : '0');
  }
  return { where, args };
}

// The index a scope-driven list walks (no folder asked), named so the plan keeps it whatever the statistics say:
// where a few scopes hold most of the items (a small workspace, after ANALYZE), the planner would otherwise scan
// the table rather than walk each scope's newest few. Each index's condition is in every such list's WHERE.
function scopeIndex(
  view: 'all' | 'unsorted' | 'trash' | 'search' | 'archived',
  app: ItemApp | undefined,
): string {
  if (view === 'trash') return 'items_trash';
  if (view === 'unsorted') return 'items_unsorted';
  return app ? 'items_live_app' : 'items_live';
}

/** Whether a list is the Trash in the order it goes: every Trash but one paging on from an old cursor. */
const inPurgeOrder = (spec: ListSpec) =>
  spec.view === 'trash' && (!spec.cursor || 'name' in spec.cursor);

/** The scopes a Trash reads: those asked, with the person's Archived beside their own. */
const trashScopes = (person: Person, spec: ListSpec) =>
  withArchived(person, spec.scopes ?? scopesOf(person));

function buildTrashListQuery(person: Person, spec: ListSpec): BuiltQuery {
  const { cursor, ...whole } = spec;
  const where: string[] = [];
  const args: unknown[] = [];
  if (spec.folder) {
    where.push(spec.deep ? `i.folder_id ${SUBTREE}` : 'i.folder_id = ?');
    args.push(spec.folder);
  }
  const tail = tailClauses(person, whole, '', '');
  return buildTrashQuery({
    scopes: trashScopes(person, spec),
    stays: spec.stays,
    where: [...where, ...tail.where],
    args: [...args, ...tail.args],
    cursor: cursor && 'name' in cursor ? cursor : undefined,
    limit: spec.limit + 1,
  });
}

export function buildListQuery(person: Person, spec: ListSpec, now = Date.now()): BuiltQuery {
  if (inPurgeOrder(spec)) return buildTrashListQuery(person, spec);
  const allScopes = JSON.stringify(scopesOf(person));
  const scopes = spec.scopes ? JSON.stringify(spec.scopes) : allScopes;
  const scopeList = spec.scopes ?? scopesOf(person);
  const where: string[] = [];
  const args: unknown[] = [];
  let from = 'items i';
  let sortCol = 'i.updated_at';
  let idCol = 'i.id';

  // Reached as owner, through the person's own scopes, or through a live link they opened.
  const reachable = () => {
    where.push(
      `((i.owner_id = ? AND i.team_id IS NULL) OR i.scope ${IN_JSON} OR EXISTS (SELECT 1 FROM shared_with sw2 JOIN share_links sl2
        ON sl2.code = sw2.share_code AND sl2.item_id = sw2.item_id
        WHERE sw2.person_id = ? AND sw2.item_id = i.id AND ${LIVE_LINK('sl2')}))`,
    );
    args.push(person.id, allScopes, person.id, now);
    if (spec.scopes) {
      where.push(`i.scope ${IN_JSON}`);
      args.push(scopes);
    }
  };

  switch (spec.view) {
    case 'all':
    case 'unsorted':
    case 'trash':
      if (spec.folder && spec.view === 'all') {
        where.push(spec.deep ? `i.folder_id ${SUBTREE}` : 'i.folder_id = ?');
        args.push(spec.folder);
      } else {
        from = `items i INDEXED BY ${scopeIndex(spec.view, spec.app)}`;
        where.push(`i.scope ${IN_JSON}`);
        // The Trash holds the person's archived items too; My Work and the teams never do (their scopes).
        args.push(spec.view === 'trash' ? JSON.stringify(trashScopes(person, spec)) : scopes);
      }
      where.push(spec.view === 'trash' ? 'i.trashed_at IS NOT NULL' : 'i.trashed_at IS NULL');
      if (spec.view === 'unsorted') where.push('i.folder_id IS NULL');
      break;
    case 'archived':
      // One space's Archive (the `team` filter), or every one the person reaches: a scope range of items_live each
      // (blueprints/archive.md "Lists").
      from = `items i INDEXED BY ${scopeIndex('archived', spec.app)}`;
      where.push(`i.scope ${IN_JSON}`, 'i.trashed_at IS NULL');
      args.push(JSON.stringify(archivesOf(person.id, scopeList)));
      break;
    case 'search':
      return buildSearchQuery(person, spec, now);
    case 'recent':
      from = 'opens o JOIN items i ON i.id = o.item_id';
      sortCol = 'o.last_opened_at';
      idCol = 'o.item_id';
      // Hidden from Recent: the partial opens_recent index holds only the rest.
      where.push('o.person_id = ?', 'o.hidden = 0', 'i.trashed_at IS NULL');
      args.push(person.id);
      reachable();
      break;
    case 'shared':
      from = `shared_with sw JOIN share_links sl ON sl.code = sw.share_code AND sl.item_id = sw.item_id
        JOIN items i ON i.id = sw.item_id`;
      where.push('sw.person_id = ?', LIVE_LINK('sl'), 'i.trashed_at IS NULL');
      args.push(person.id, now);
      // What the person reaches as owner or team member is theirs, not shared with them.
      where.push(`i.scope NOT ${IN_JSON}`);
      args.push(allScopes);
      if (spec.scopes) {
        where.push(`i.scope ${IN_JSON}`);
        args.push(scopes);
      }
      break;
  }

  if (spec.folder && spec.view !== 'all') {
    where.push(spec.deep ? `i.folder_id ${SUBTREE}` : 'i.folder_id = ?');
    args.push(spec.folder);
  }
  const tail = tailClauses(person, spec, sortCol, idCol);
  where.push(...tail.where);
  args.push(...tail.args);

  const sql = `SELECT ${ITEM_COLUMNS}, ${sortCol} AS sort_at FROM ${from}
    WHERE ${where.join(' AND ')}
    ORDER BY ${sortCol} DESC, ${idCol} DESC LIMIT ?`;
  args.push(spec.limit + 1);
  return { sql, args };
}

// What every list adds after its own source: the app, the filters, and the page's cursor.
function tailClauses(
  person: Person,
  spec: ListSpec,
  sortCol: string,
  idCol: string,
): { where: string[]; args: unknown[] } {
  const where: string[] = [];
  const args: unknown[] = [];
  // A caller from before files is listed none (auth.ts `files`): here, so its pages stay full.
  if (!person.files) where.push(`i.kind <> '${FILE_KIND}'`);
  if (spec.app) {
    where.push('i.app = ?');
    args.push(spec.app);
  }
  const filters = filterClauses(person, spec);
  where.push(...filters.where);
  args.push(...filters.args);
  if (spec.cursor) {
    where.push(`(${sortCol}, ${idCol}) < (?, ?)`);
    args.push(spec.cursor.at, spec.cursor.id);
  }
  return { where, args };
}

/**
 * The search view: every live item the person can open, newest change first. Two sources, each walked in order and
 * stopped at the page: their scopes' items (each scope's index, newest first), and the items reached through a live
 * link they opened that live outside those scopes (so nothing is listed twice). The page is the newest of the two,
 * so it costs the page and the links the person holds, never everything they can reach.
 */
function buildSearchQuery(person: Person, spec: ListSpec, now: number): BuiltQuery {
  const allScopes = JSON.stringify(scopesOf(person));
  // Each space's Archive with it, which Search finds (one more scope range a space).
  const scopes = JSON.stringify(withArchived(person, spec.scopes ?? scopesOf(person)));
  const folder = spec.folder
    ? { where: [spec.deep ? `i.folder_id ${SUBTREE}` : 'i.folder_id = ?'], args: [spec.folder] }
    : { where: [], args: [] };
  const tail = tailClauses(person, spec, 'i.updated_at', 'i.id');
  const take = spec.limit + 1;
  const ordered = (from: string, where: string[]) =>
    `SELECT * FROM (SELECT ${ITEM_COLUMNS}, i.updated_at AS sort_at FROM ${from}
      WHERE ${[...where, ...folder.where, ...tail.where].join(' AND ')}
      ORDER BY i.updated_at DESC, i.id DESC LIMIT ?)`;
  // A folder drives its own index (items_folder); without one, each scope's newest.
  const owned = ordered(
    spec.folder ? 'items i' : `items i INDEXED BY ${scopeIndex('search', spec.app)}`,
    [`i.scope ${IN_JSON}`, 'i.trashed_at IS NULL'],
  );
  const args: unknown[] = [scopes, ...folder.args, ...tail.args, take];
  // One team, or only the person's own: all they reach there is in those scopes, so links add nothing.
  if (spec.scopes) return { sql: owned, args };
  const linked = ordered(
    `shared_with sw JOIN share_links sl ON sl.code = sw.share_code AND sl.item_id = sw.item_id
        JOIN items i ON i.id = sw.item_id`,
    ['sw.person_id = ?', LIVE_LINK('sl'), 'i.trashed_at IS NULL', `i.scope NOT ${IN_JSON}`],
  );
  args.push(person.id, now, allScopes, ...folder.args, ...tail.args, take, take);
  return {
    sql: `SELECT * FROM (${owned}
    UNION ALL ${linked})
    ORDER BY sort_at DESC, id DESC LIMIT ?`,
    args,
  };
}

export async function listItems(env: Env, person: Person, spec: ListSpec): Promise<ListAnswer> {
  const now = Date.now();
  const { sql, args } = buildListQuery(person, spec, now);
  const db = env.INDEX_DB;
  const first = !spec.cursor;
  const withUsed = spec.view === 'recent' && first && (spec.used ?? 0) > 0;
  const withMine = first && (spec.mine ?? 0) > 0;
  const withAny = first && spec.any === true;
  const withNewest = first && (spec.newest ?? 0) > 0;
  const withDash = first && spec.dash === true;
  const withCounts = first && spec.counts === true;
  // The page, and what Home asks beside it, in one round trip; the items decorated together.
  const statements = [db.prepare(sql).bind(...args)];
  if (withUsed) {
    const used = buildMostUsedQuery(person, { ...spec, limit: spec.used! }, now);
    statements.push(db.prepare(used.sql).bind(...used.args));
  }
  const mineAt = statements.length;
  if (withMine) {
    const mine = buildMineCountQuery(person, spec.app, spec.mine!, now);
    statements.push(db.prepare(mine.sql).bind(...mine.args));
  }
  const anyAt = statements.length;
  if (withAny) {
    const any = buildAnyQuery(person, spec.app, now);
    statements.push(db.prepare(any.sql).bind(...any.args));
  }
  const newestAt = statements.length;
  if (withNewest) {
    const newest = buildNewestQuery(person, spec, spec.newest!);
    statements.push(db.prepare(newest.sql).bind(...newest.args));
  }
  // Home's dashboard: the pins (one app's for an app acting for the person), Live Now and the layout.
  const dashAt = statements.length;
  if (withDash) {
    for (const q of [
      buildPinsQuery(person, now, person.app),
      buildLiveNowQuery(person, spec.app, LIVE_NOW_MINUTES, now),
      buildLayoutQuery(person),
    ])
      statements.push(db.prepare(q.sql).bind(...q.args));
  }
  const countsAt = statements.length;
  if (withCounts) {
    const counts = buildListCountsQuery(person, spec, now);
    for (const q of [counts.total, counts.apps]) statements.push(db.prepare(q.sql).bind(...q.args));
  }
  // The Trash: whether any stored date could be later by its space's tier now, which its order must follow.
  const staysAt = statements.length;
  const byPurgeDate = inPurgeOrder(spec);
  if (byPurgeDate) {
    const short = buildShortStayQuery(trashScopes(person, spec));
    statements.push(db.prepare(short.sql).bind(...short.args));
  }
  const answers = await db.batch(statements);
  if (byPurgeDate) {
    const stays = await longerStays(env, (answers[staysAt] as D1Result<ShortStay>).results);
    if (stays) {
      const later = buildListQuery(person, { ...spec, stays }, now);
      answers[0] = await db
        .prepare(later.sql)
        .bind(...later.args)
        .all();
    }
  }
  const [listed, usedRows] = [answers[0], withUsed ? answers[1] : undefined] as [
    D1Result<ItemRow & { sort_at: number; sort_name?: string }>,
    (
      | D1Result<ItemRow & { use_days: number; use_opens: number; use_history: string | null }>
      | undefined
    ),
  ];
  const results = listed.results;
  const more = results.length > spec.limit;
  const page = more ? results.slice(0, spec.limit) : results;
  const last = page[page.length - 1];
  const usedList = usedRows?.results ?? [];
  const newestList = withNewest ? (answers[newestAt] as D1Result<ItemRow>).results : [];
  const pinRows = withDash ? (answers[dashAt] as D1Result<ItemRow>).results : [];
  const liveRows = withDash ? (answers[dashAt + 1] as D1Result<LiveNowRow>).results : [];
  const seen = new Set(page.map((r) => r.id));
  const all: ItemRow[] = [...page];
  for (const r of [...usedList, ...newestList, ...pinRows, ...liveRows]) {
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    all.push(r);
  }
  // The file card's marks (item-marks.ts), read beside the decoration: every view but the Trash, and a person's own
  // Explorer only (never the Drive mirror's or the export's read).
  const withMarks = spec.view !== 'trash' && !person.drive && !person.export;
  const [decorated, marks] = await Promise.all([
    decorate(env, person, all),
    withMarks
      ? itemMarksOf(
          env,
          all.map((r) => r.id),
          now,
        )
      : null,
  ]);
  const byId = new Map(
    decorated.map((item) => [item.id, marks ? withItemMarks(item, marks) : item]),
  );
  const items = page.flatMap((r) => byId.get(r.id) ?? []);
  const out: ListAnswer = {
    items,
    nextCursor:
      more && last
        ? encodeCursor({
            at: last.sort_at,
            id: last.id,
            ...(last.sort_name === undefined ? {} : { name: last.sort_name }),
          })
        : null,
  };
  if (withUsed) {
    out.mostUsed = usedList.flatMap((r) => {
      const item = byId.get(r.id);
      return item
        ? [
            {
              ...item,
              useDays: r.use_days,
              useOpens: r.use_opens,
              useHistory: useHistoryOf(r.use_history, now),
            },
          ]
        : [];
    });
  }
  if (withMine) {
    const n = (answers[mineAt] as D1Result<{ n: number }>).results[0]?.n ?? 0;
    out.mine = { count: Math.min(n, spec.mine!), more: n > spec.mine! };
  }
  if (withAny) out.any = Boolean((answers[anyAt] as D1Result<{ found: number }>).results[0]?.found);
  if (withNewest) out.newest = newestList.flatMap((r) => byId.get(r.id) ?? []);
  if (withDash) {
    // The calls of every item in the answer: read with the marks (a dashboard is never the Trash's).
    const presence = marks?.calls ?? {};
    const layout = (answers[dashAt + 2] as D1Result<{ layout: string }>).results[0]?.layout;
    out.dash = {
      pins: pinRows.flatMap((r) => byId.get(r.id) ?? []),
      live: liveRows.flatMap((r) => {
        const item = byId.get(r.id);
        return item
          ? [
              {
                item,
                editedAt: r.updated_at,
                editor: editorOf(r.editor),
                call: presence[r.id] ?? null,
              },
            ]
          : [];
      }),
      calls: presence,
      layout: layoutOf(layout),
    };
  }
  if (withCounts) {
    out.counts = listCountsOf(
      (answers[countsAt] as D1Result<{ n: number }>).results[0]?.n ?? 0,
      (answers[countsAt + 1] as D1Result<CountRow>).results,
    );
  }
  return out;
}

type CountRow = { app: ItemApp; n: number };

/** The two counts as the answer's: one row past the cap says there are more (the list's own, or the space's walk by
 *  app), the numbers then the cap's. */
export function listCountsOf(total: number, rows: readonly CountRow[]): ListCounts {
  const apps: ListCounts['apps'] = {};
  let walked = 0;
  for (const { app, n } of rows) {
    apps[app] = n;
    walked += n;
  }
  return {
    apps,
    appsMore: walked > LIST_COUNT_CAP,
    total: Math.min(total, LIST_COUNT_CAP),
    more: total > LIST_COUNT_CAP,
  };
}

/** An item with its marks: its newest edit and its live call, null with none. */
function withItemMarks(item: Item, marks: ItemMarks): Item {
  return {
    ...item,
    lastEdit: marks.lastEdit.get(item.id) ?? null,
    call: marks.calls[item.id] ?? null,
  };
}

type ListAnswer = {
  items: Item[];
  nextCursor: string | null;
  mostUsed?: Item[];
  mine?: MineCount;
  any?: boolean;
  newest?: Item[];
  dash?: HomeDash;
  counts?: ListCounts;
};

/**
 * A space root's counts (`counts`), not only its first page, each stopped one row past LIST_COUNT_CAP so it costs at
 * most LIST_COUNT_CAP + 1 rows of the space's index range however large the space:
 * - `total`: the page's own statement (the same index walk, reach and filters, so it counts exactly what paging the
 *   list would show) with no cursor, counted (the All chip and the Files tab).
 * - `apps`: the space's whole list at every depth (`view=all` in the same scopes and filters: the statement an app
 *   chip's Opens in lists, which adds only `apps` to it), grouped by app, so a chip counts what pressing it lists.
 */
export function buildListCountsQuery(
  person: Person,
  spec: ListSpec,
  now = Date.now(),
): { total: BuiltQuery; apps: BuiltQuery } {
  const { cursor: _cursor, ...whole } = spec;
  const page = buildListQuery(person, { ...whole, limit: LIST_COUNT_CAP }, now);
  const space = buildListQuery(person, { ...whole, view: 'all', limit: LIST_COUNT_CAP }, now);
  return {
    total: { sql: `SELECT COUNT(*) AS n FROM (${page.sql})`, args: page.args },
    apps: { sql: `SELECT app, COUNT(*) AS n FROM (${space.sql}) GROUP BY app`, args: space.args },
  };
}

/**
 * Home's pill: the live items in every scope the person has (their own and each joined team's, in the app asked;
 * an item lives in one scope, so none counts twice, and nothing reached only through a link counts), the rows
 * `view=all`'s first page of `limit` would list, counted in SQL rather than sent. One more than the cap says there
 * are more.
 */
export function buildMineCountQuery(
  person: Person,
  app: ItemApp | undefined,
  limit: number,
  now = Date.now(),
): BuiltQuery {
  const page = buildListQuery(person, { view: 'all', limit, ...(app ? { app } : {}) }, now);
  return { sql: `SELECT COUNT(*) AS n FROM (${page.sql})`, args: page.args };
}

/**
 * Whether the person can open anything at all (Search's reach, in the app asked): Home's first-run question. Two
 * existence checks, each stopping at its first live item: one in their scopes, or one reached through a live link.
 */
export function buildAnyQuery(
  person: Person,
  app: ItemApp | undefined,
  now = Date.now(),
): BuiltQuery {
  const scopes = JSON.stringify(scopesOf(person));
  const inApp = app ? ' AND i.app = ?' : '';
  const appArgs = app ? [app] : [];
  const sql = `SELECT EXISTS (SELECT 1 FROM items i INDEXED BY ${scopeIndex('search', app)}
      WHERE i.scope ${IN_JSON} AND i.trashed_at IS NULL${inApp})
    OR EXISTS (SELECT 1 FROM shared_with sw JOIN share_links sl ON sl.code = sw.share_code AND sl.item_id = sw.item_id
      JOIN items i ON i.id = sw.item_id
      WHERE sw.person_id = ? AND ${LIVE_LINK('sl')} AND i.trashed_at IS NULL${inApp}) AS found`;
  return { sql, args: [scopes, ...appArgs, person.id, now, ...appArgs] };
}

/**
 * Home's New: the live items in the person's own scope and each joined team's (or only the `team` filter's), in the
 * app asked, the most recently made first, at most `limit`. Each scope walks its own index (`items_new_app`, or
 * `items_new` with no app) newest made first and stops at `limit`; the newest `limit` of those are the answer. The
 * scopes go in as one JSON parameter, so it is one statement and three bound parameters whatever the number of
 * teams, and it costs `limit` rows a scope however many items each holds. Archived items live in their Archive's scope and
 * link-reached ones in other people's scopes, so neither is there.
 */
export function buildNewestQuery(
  person: Person,
  spec: Pick<ListSpec, 'app' | 'scopes'>,
  limit: number,
): BuiltQuery {
  const scopes = JSON.stringify(spec.scopes ?? scopesOf(person));
  const index = spec.app ? 'items_new_app' : 'items_new';
  const inApp = spec.app ? ' AND x.app = ?' : '';
  const sql = `SELECT ${ITEM_COLUMNS} FROM json_each(?) s JOIN items i ON i.id IN (
      SELECT x.id FROM items x INDEXED BY ${index} WHERE x.scope = s.value AND x.trashed_at IS NULL${inApp}
      ORDER BY x.created_at DESC, x.id DESC LIMIT ?)
    ORDER BY i.created_at DESC, i.id DESC LIMIT ?`;
  return { sql, args: [scopes, ...(spec.app ? [spec.app] : []), limit, limit] };
}
