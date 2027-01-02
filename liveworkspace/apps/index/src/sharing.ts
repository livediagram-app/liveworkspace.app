// Sharing (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Sharing and access"): share links, the share
// password, what a link opens, and Shared with me. Managing links needs the item's owner or a joined
// member of its team. Revoking a link also tells the item at once, so its holders are dropped.

import {
  isPrivateFile,
  PRIVATE_FILE_NAME,
  APP_DEFAULT_LINK_LEVEL,
  isApp,
  isItemApp,
  isLevel,
  linkLevelOffered,
  SITE_LINK_APPS,
  SHARE_LINK_EXPIRIES,
  SHARE_LINK_EXPIRY_MS,
  SHARE_LINKS_PER_ITEM,
  SHARE_PASSWORD_HEADER,
  SHARE_PASSWORD_MAX,
  SHARE_PASSWORD_MIN,
  type App,
  type Level,
  type ShareLink,
  type ShareLinkExpiry,
  FILE_KIND,
} from '@liveworkspace/index-client';
import { linkAccess, loadItem, ownAccess } from './access';
import { archivedRefusal, isArchived } from './archive';
import { callApp } from './app-calls';
import { scopesOf, type Person } from './auth';
import {
  decodeCursor,
  encodeCursor,
  generateShareCode,
  isId,
  isPartId,
  isShareCode,
  parseLimit,
} from './codec';
import type { PersonContext, RouteContext } from './context';
import type { Env } from './env';
import {
  badRequest,
  conflict,
  fail,
  json,
  noContent,
  notFound,
  readObject,
  unauthorized,
} from './http';
import { parseListFilters, sharedWithUpsert } from './items';
import { filterClauses } from './lists';
import { isInOwnSpace, myWorkId } from './my-work';
import { firstVisitStatement, tellApp, wasFirstVisit } from './notices';
import { hashSharePassword, verifySharePassword } from './password-hash';
import { codeVisitorOf, guessVisitorOf, shareCodeGuard } from './share-guesses';
import {
  putSignIn,
  ruleOf,
  SIGN_IN_COLUMNS,
  SIGN_IN_JOIN,
  suggestedDomainOf,
  teamNameOf,
  type SignInColumns,
} from './share-sign-in';
import { eventStatements } from './events';
import { decorate, getItemRow, ITEM_COLUMNS, LIVE_LINK, type Access, type ItemRow } from './rows';

type LinkRow = {
  code: string;
  item_id: string;
  level: Level;
  tab_id: string | null;
  expiry: ShareLinkExpiry;
  expires_at: number | null;
  created_at: number;
  public: number;
  // A site's link (one-explorer-contracts.md "A site's link"): the site it shows the item on.
  site_id: string | null;
};

const toLink = (row: LinkRow): ShareLink => ({
  code: row.code,
  itemId: row.item_id,
  level: row.level,
  tabId: row.tab_id,
  expiry: row.expiry,
  expiresAt: row.expires_at,
  createdAt: row.created_at,
  public: row.public === 1,
  ...(row.site_id ? { siteId: row.site_id } : {}),
});

const LINK_COLUMNS =
  'code, item_id, level, tab_id, expiry, expires_at, created_at, public, site_id';
const LINK_COLUMNS_SL = LINK_COLUMNS.split(', ')
  .map((column) => `sl.${column}`)
  .join(', ');

// A link on its item's share list, with the connected tab it is the pass of, if any.
type PassRow = LinkRow & {
  host_item_id: string | null;
  host_app: App | null;
  host_title: string | null;
};

const toListedLink = (row: PassRow): ShareLink => ({
  ...toLink(row),
  ...(row.host_item_id && row.host_app
    ? {
        connection: {
          hostItemId: row.host_item_id,
          hostApp: row.host_app,
          // The host's name is its own readers' to see where it is a person's file.
          hostTitle: isPrivateFile(row.host_app) ? PRIVATE_FILE_NAME : (row.host_title ?? ''),
        },
      }
    : {}),
});

// undefined: absent; null: every tab; a string: that tab. INVALID for anything else.
const INVALID = Symbol('invalid');
function readTab(value: unknown): string | null | undefined | typeof INVALID {
  if (value === undefined || value === null) return value;
  return isPartId(value) ? value : INVALID;
}

// The app ends the sessions a link admitted: at once when it is revoked, and when it is rescoped (another level or
// tab), so its visitors reload into what the link now opens rather than keep the old reach until their grant lapses.
export function tellRevoked(
  ctx: Pick<RouteContext, 'env' | 'waitUntil'>,
  row: ItemRow,
  codes: string[],
  reason: 'revoked' | 'rescoped' = 'revoked',
) {
  if (codes.length === 0) return;
  ctx.waitUntil(
    callApp(ctx.env, row.app, 'POST', `/items/${encodeURIComponent(row.id)}/revoke`, {
      codes,
      ...(reason === 'rescoped' ? { reason } : {}),
    }).then((res) => {
      if (!res.ok) console.warn('[index] revoke not delivered', { app: row.app, error: res.error });
    }),
  );
}

async function getLink(env: Env, code: string): Promise<LinkRow | null> {
  return env.INDEX_DB.prepare(`SELECT ${LINK_COLUMNS} FROM share_links WHERE code = ?`)
    .bind(code)
    .first<LinkRow>();
}

// A Community post's link in a shared space (a team, or somebody else's My Work) goes with its post, which only the
// person who published it and the space's admins may remove (liveworkspace/docs/specs/007-community/community.md "Who may
// publish, edit and remove"): never by hand, for any member. The item's app, which holds that rule, takes it away.
const postIsSpaces = (row: ItemRow, person: Person | null): boolean =>
  !person?.app && !(person && isInOwnSpace(row, person));

// Whose audit log a post's link is in: its team's, or a shared My Work's.
export const postAuditTeams = (
  row: ItemRow,
  person: Pick<Person, 'id' | 'teams'> | null,
): (string | null)[] => [
  row.team_id ??
    (person && (row.owner_id !== person.id || person.teams.includes(myWorkId(person.id)))
      ? myWorkId(row.owner_id)
      : null),
];

// /items/:id/share and /items/:id/share-password.
export async function handleItemShare(ctx: RouteContext, id: string): Promise<Response> {
  const { request, env, segments, caller } = ctx;
  const loaded = await loadItem(env, id, caller, 'edit', { manage: true });
  if (loaded instanceof Response) return loaded;
  const { row } = loaded;
  const db = env.INDEX_DB;
  const method = request.method;
  // Archived, it has no links and takes none (blueprints/archive.md); reading or clearing them still answers.
  if (isArchived(row) && (method === 'POST' || method === 'PUT')) return archivedRefusal();

  // Who may open the item's links (share-sign-in.ts): the whole rule at once.
  if (segments[2] === 'share-sign-in') {
    if (method !== 'PUT') return notFound();
    const body = await readObject(request);
    if (!body) return badRequest();
    return putSignIn(ctx, row, body, async () => {
      const { results } = await db
        .prepare('SELECT code FROM share_links WHERE item_id = ? ORDER BY created_at LIMIT ?')
        .bind(id, SHARE_LINKS_PER_ITEM)
        .all<{ code: string }>();
      tellRevoked(
        ctx,
        row,
        results.map((r) => r.code),
        'rescoped',
      );
    });
  }

  if (segments[2] === 'share-password') {
    if (method !== 'PUT') return notFound();
    const body = await readObject(request);
    if (!body) return badRequest();
    const password = body.password ?? null;
    if (password !== null && typeof password !== 'string') return badRequest('invalid_password');
    // Whitespace only clears it, so a stray space can't lock an item in a way its owner can't see.
    const trimmed = password?.trim() ?? '';
    // Both bounds count the trimmed password: spaces around one that fits never refuse it.
    if (trimmed.length > SHARE_PASSWORD_MAX) return badRequest('invalid_password');
    if (!trimmed) {
      await db.prepare('DELETE FROM share_passwords WHERE item_id = ?').bind(id).run();
      return json({ passwordSet: false });
    }
    // A new one is at least SHARE_PASSWORD_MIN long; one stored before the rule keeps working (access.ts never asks).
    if (trimmed.length < SHARE_PASSWORD_MIN) return badRequest('password_too_short');
    const [current, codes] = (await db.batch([
      db.prepare('SELECT hash FROM share_passwords WHERE item_id = ?').bind(id),
      db
        .prepare('SELECT code FROM share_links WHERE item_id = ? ORDER BY created_at LIMIT ?')
        .bind(id, SHARE_LINKS_PER_ITEM),
    ])) as D1Result<Record<string, unknown>>[];
    const stored = (current!.results[0] as { hash: string } | undefined)?.hash ?? null;
    // Saved unchanged: nobody is sent away.
    if (stored && (await verifySharePassword(stored, trimmed))) return json({ passwordSet: true });
    const hash = await hashSharePassword(trimmed);
    // A new or changed password holds for everyone who came in through a link before it, too: their Shared with me
    // rows go (and with them the item from their Inbox and lists), and the app reloads the sessions every link admitted
    // into what the link now asks, the password. Entering it records them again.
    await db.batch([
      db
        .prepare(
          `INSERT INTO share_passwords (item_id, hash, updated_at) VALUES (?, ?, ?)
           ON CONFLICT (item_id) DO UPDATE SET hash = excluded.hash, updated_at = excluded.updated_at`,
        )
        .bind(id, hash, Date.now()),
      db.prepare('DELETE FROM shared_with WHERE item_id = ?').bind(id),
    ]);
    tellRevoked(
      ctx,
      row,
      (codes!.results as { code: string }[]).map((r) => r.code),
      'rescoped',
    );
    return json({ passwordSet: true });
  }

  if (method === 'GET') {
    // A connected tab's pass names the item whose tab it was made for: "Connected from <host>" (connected-tabs.md).
    const [links, password, signIn] = (await db.batch([
      db
        .prepare(
          `SELECT ${LINK_COLUMNS_SL}, c.host_item_id, h.app AS host_app, h.title AS host_title
           FROM share_links sl
           LEFT JOIN connections c ON c.share_code = sl.code
           LEFT JOIN items h ON h.id = c.host_item_id
           WHERE sl.item_id = ? ORDER BY sl.created_at LIMIT ?`,
        )
        .bind(id, SHARE_LINKS_PER_ITEM),
      db.prepare('SELECT 1 AS set_ FROM share_passwords WHERE item_id = ?').bind(id),
      db.prepare('SELECT require_account, domains FROM share_sign_in WHERE item_id = ?').bind(id),
    ])) as D1Result<Record<string, unknown>>[];
    return json({
      links: (links!.results as PassRow[]).map(toListedLink),
      passwordSet: password!.results.length > 0,
      signIn: ruleOf(row.app, signIn!.results[0] as SignInColumns | undefined),
      suggestedDomain: suggestedDomainOf(row, caller.person),
      teamName: teamNameOf(row, caller.person),
    });
  }

  if (method === 'POST') {
    const body = await readObject(request);
    if (!body) return badRequest();
    if (body.level !== undefined && !isLevel(body.level)) return badRequest('invalid_level');
    const isPublic = body.public === true;
    if (isPublic && isPrivateFile(row.app)) return badRequest('private_file');
    // A site's link names its site, is always `view`, never lapses and is never a Community post's.
    if (body.siteId !== undefined && (!isId(body.siteId) || isPublic)) return badRequest();
    const siteId = (body.siteId as string | undefined) ?? null;
    // An app that doesn't read the grant's `site` would open a site's link as an ordinary one, comments and people shown.
    if (siteId && !(isApp(row.app) && SITE_LINK_APPS.includes(row.app))) return badRequest();
    // A file is never a Community post.
    if (isPublic && row.kind === FILE_KIND) return badRequest('level_not_offered');
    // A level the item's app no longer offers (livehuddle's Viewer) is refused, never mapped; a public link is
    // always `view`, outside the table.
    if (
      body.level !== undefined &&
      !isPublic &&
      !siteId &&
      !linkLevelOffered(row.app, body.level as Level)
    )
      return badRequest('level_not_offered');
    const tab = readTab(body.tabId);
    if (tab === INVALID) return badRequest('invalid_tab');
    // Left out is `never`; a value that is no expiry is refused, never read as a link that lasts for ever.
    if (
      body.expiry !== undefined &&
      !(SHARE_LINK_EXPIRIES as readonly unknown[]).includes(body.expiry)
    )
      return badRequest('invalid_expiry');
    const expiry: ShareLinkExpiry = siteId
      ? 'never'
      : ((body.expiry as ShareLinkExpiry | undefined) ?? 'never');
    const now = Date.now();
    const link: LinkRow = {
      code: generateShareCode(),
      item_id: id,
      level:
        isPublic || siteId
          ? 'view'
          : ((body.level as Level | undefined) ?? APP_DEFAULT_LINK_LEVEL[row.app]),
      tab_id: tab ?? null,
      expiry,
      expires_at: expiry === 'never' ? null : now + SHARE_LINK_EXPIRY_MS[expiry],
      created_at: now,
      public: isPublic ? 1 : 0,
      site_id: siteId,
    };
    // The cap is checked inside the insert; the event only when it made one.
    const [res] = await db.batch([
      db
        .prepare(
          `INSERT INTO share_links (${LINK_COLUMNS}) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?
         WHERE (SELECT COUNT(*) FROM share_links WHERE item_id = ?) < ?`,
        )
        .bind(
          link.code,
          id,
          link.level,
          link.tab_id,
          link.expiry,
          link.expires_at,
          now,
          link.public,
          link.site_id,
          id,
          SHARE_LINKS_PER_ITEM,
        ),
      ...eventStatements(db, {
        itemId: id,
        type: 'shared',
        actorId: caller.person?.id ?? null,
        // A public link (a Community post's) says so, for the team audit log.
        detail: link.public ? { level: link.level, public: 'true' } : { level: link.level },
        ...(link.public ? { auditTeams: postAuditTeams(row, caller.person) } : {}),
        at: now,
        when: { sql: 'EXISTS (SELECT 1 FROM share_links WHERE code = ?)', args: [link.code] },
      }),
    ]);
    if (res!.meta.changes === 0) return conflict('share_link_limit');
    // The app's first-share email (notices.ts).
    if (caller.person) {
      tellApp(ctx.waitUntil, env, row, { type: 'shared', actorId: caller.person.id });
    }
    return json({ link: toLink(link) }, { status: 201 });
  }

  if (method === 'DELETE') {
    // In a shared space a Community post's link goes with its post alone (below).
    const passes = postIsSpaces(row, caller.person) ? ' AND public = 0' : '';
    const { results } = await db
      .prepare(`SELECT code FROM share_links WHERE item_id = ?${passes} LIMIT ?`)
      .bind(id, SHARE_LINKS_PER_ITEM)
      .all<{ code: string }>();
    await db.batch([
      db.prepare(`DELETE FROM share_links WHERE item_id = ?${passes}`).bind(id),
      db.prepare('DELETE FROM shared_with WHERE item_id = ?').bind(id),
      ...(results.length > 0
        ? eventStatements(db, {
            itemId: id,
            type: 'unshared',
            actorId: caller.person?.id ?? null,
            at: Date.now(),
          })
        : []),
    ]);
    tellRevoked(
      ctx,
      row,
      results.map((r) => r.code),
    );
    return noContent();
  }
  return notFound();
}

// /share/:code and /share/:code/extend.
export async function handleShareCode(ctx: RouteContext): Promise<Response> {
  const { request, env, segments, caller } = ctx;
  const code = segments[1];
  if (!isShareCode(code)) return notFound();
  const normalised = code.toUpperCase();
  const method = request.method;

  // A code that opens nothing is a guess, limited per visitor's network (share-guesses.ts).
  if (segments.length === 2 && method === 'GET') {
    return shareCodeGuard(env, codeVisitorOf(request, env, caller.person), normalised, () =>
      resolveShare(ctx, normalised),
    );
  }

  // Managing a link, live or lapsed: its item's owner or team. No one signed in is refused before the code is read, so
  // the refusal never says whether it is a real one.
  if (!caller.person) return unauthorized();
  const link = await getLink(env, normalised);
  if (!link) return notFound();
  const loaded = await loadItem(env, link.item_id, { person: caller.person, share: null }, 'edit', {
    manage: true,
  });
  if (loaded instanceof Response) return loaded;
  const db = env.INDEX_DB;

  if (segments.length === 2 && method === 'PATCH') {
    const body = await readObject(request);
    if (!body) return badRequest();
    if (body.level !== undefined && !isLevel(body.level)) return badRequest('invalid_level');
    // A link keeps a level its app no longer offers (a legacy livehuddle Viewer link), but none changes to one.
    if (
      body.level !== undefined &&
      body.level !== link.level &&
      !linkLevelOffered(loaded.row.app, body.level as Level)
    )
      return badRequest('level_not_offered');
    // A public link (a Community post's) and a site's link are always `view`.
    if ((link.public || link.site_id) && body.level !== undefined && body.level !== 'view')
      return badRequest('level_not_offered');
    const tab = readTab(body.tabId);
    if (tab === INVALID) return badRequest('invalid_tab');
    const next: LinkRow = {
      ...link,
      level: (body.level as Level | undefined) ?? link.level,
      tab_id: tab === undefined ? link.tab_id : tab,
    };
    await db
      .prepare('UPDATE share_links SET level = ?, tab_id = ? WHERE code = ?')
      .bind(next.level, next.tab_id, link.code)
      .run();
    if (next.level !== link.level || next.tab_id !== link.tab_id) {
      tellRevoked(ctx, loaded.row, [link.code], 'rescoped');
    }
    return json({ link: toLink(next) });
  }
  if (segments.length === 2 && method === 'DELETE') {
    if (link.public && postIsSpaces(loaded.row, caller.person)) return fail(403, 'community_link');
    // Its app taking away what its post left behind did it for nobody.
    const byApp = !!caller.person.app && ctx.url.searchParams.get('by') === 'app';
    // Recorded before the delete and only while the link is there, so of two removals at one moment one is said.
    await db.batch([
      ...eventStatements(db, {
        itemId: link.item_id,
        type: 'unshared',
        actorId: byApp ? null : caller.person.id,
        ...(link.public
          ? {
              detail: { public: 'true' },
              auditTeams: postAuditTeams(loaded.row, caller.person),
            }
          : {}),
        at: Date.now(),
        when: { sql: 'EXISTS (SELECT 1 FROM share_links WHERE code = ?)', args: [link.code] },
      }),
      db.prepare('DELETE FROM share_links WHERE code = ?').bind(link.code),
      db
        .prepare('DELETE FROM shared_with WHERE item_id = ? AND share_code = ?')
        .bind(link.item_id, link.code),
    ]);
    tellRevoked(ctx, loaded.row, [link.code]);
    return noContent();
  }
  if (segments.length === 3 && segments[2] === 'extend' && method === 'POST') {
    // Another round of its lifetime, from now, whether it is live or lapsed.
    if (link.expiry === 'never') return badRequest('never_expires');
    const now = Date.now();
    const expiresAt = now + SHARE_LINK_EXPIRY_MS[link.expiry];
    await db
      .prepare('UPDATE share_links SET expires_at = ? WHERE code = ?')
      .bind(expiresAt, link.code)
      .run();
    return json({ link: toLink({ ...link, expires_at: expiresAt }) });
  }
  return notFound();
}

// GET /share/:code, public: what a live link opens. A person who opens it finds it under Shared.
async function resolveShare(ctx: RouteContext, code: string): Promise<Response> {
  const { env, caller } = ctx;
  const link = await env.INDEX_DB.prepare(
    `SELECT sl.code, sl.item_id, sl.level, sl.tab_id, sl.public, sl.site_id, sp.hash, ${SIGN_IN_COLUMNS}
     FROM share_links sl
     LEFT JOIN share_passwords sp ON sp.item_id = sl.item_id
     ${SIGN_IN_JOIN('sl')}
     WHERE sl.code = ? AND ${LIVE_LINK('sl')}`,
  )
    .bind(code, Date.now())
    .first<
      {
        code: string;
        item_id: string;
        level: Level;
        tab_id: string | null;
        hash: string | null;
        public: number;
        site_id: string | null;
      } & SignInColumns
    >();
  if (!link) return notFound();
  const row = await getItemRow(env, link.item_id);
  if (!row || row.trashed_at !== null) return notFound();
  // A website shows no file that has been put away (one-explorer-contracts.md "A site's link").
  if (link.site_id && isArchived(row)) return notFound();
  const person = caller.person;
  if (person?.app && person.app !== row.app) return notFound();
  // A public link (a Community post's) opens at its own level for everyone, its author and their team included
  // (access.ts accessTo).
  let access: Access | Response | null =
    link.public || link.site_id ? null : await ownAccess(env, row, person);
  if (!access) {
    // The code is in the path, so the password header may come alone.
    const password = ctx.request.headers.get(SHARE_PASSWORD_HEADER) || null;
    access = await linkAccess(
      env,
      row,
      link,
      password,
      guessVisitorOf(ctx.request, env),
      false,
      person,
    );
    if (access instanceof Response) return access;
    // A public link (a Community post's) is not kept under Shared, and its author is not told of the visit.
    if (person && !link.public && !link.site_id) {
      const [visit] = await env.INDEX_DB.batch([
        firstVisitStatement(env, person.id, row.id),
        sharedWithUpsert(env, person.id, row.id, code, Date.now()),
      ]);
      // Their first time in: the app's "someone joined" email (notices.ts).
      if (wasFirstVisit(visit)) {
        tellApp(ctx.waitUntil, env, row, {
          type: 'joined',
          personId: person.id,
          level: access.level,
        });
      }
    }
  }
  const [item] = await decorate(env, person, [row], new Map([[row.id, access]]));
  // `public`: a Community post's link, whose live image and card its app decides on (liveworkspace/docs/specs/006-media/previews.md).
  return json({
    item,
    level: access.level,
    tabId: access.tabId,
    public: link.public === 1,
    ...(link.site_id ? { siteId: link.site_id } : {}),
  });
}

// GET /shared and DELETE /shared/:itemId.
export async function handleShared(ctx: PersonContext): Promise<Response> {
  const { request, env, url, segments, person } = ctx;
  const db = env.INDEX_DB;
  if (segments.length === 2 && request.method === 'DELETE' && isId(segments[1])) {
    await db
      .prepare('DELETE FROM shared_with WHERE person_id = ? AND item_id = ?')
      .bind(person.id, segments[1])
      .run();
    return noContent();
  }
  if (segments.length !== 1 || request.method !== 'GET') return notFound();
  const limit = parseLimit(url.searchParams.get('limit'));
  const cursor = decodeCursor(url.searchParams.get('cursor'));
  if (limit === null) return badRequest('invalid_query');
  if (cursor === null) return badRequest('invalid_cursor');
  const app = url.searchParams.get('app');
  if (app !== null && !isItemApp(app)) return badRequest('invalid_app');
  const filters = await parseListFilters(env, person, url.searchParams);
  if (filters instanceof Response) return filters;
  const narrow = filterClauses(person, filters);
  const { results } = await db
    .prepare(
      `SELECT ${ITEM_COLUMNS}, sw.share_code, sw.last_seen, sl.level AS link_level, sl.tab_id AS link_tab
       FROM shared_with sw
       JOIN share_links sl ON sl.code = sw.share_code AND sl.item_id = sw.item_id
       JOIN items i ON i.id = sw.item_id
       WHERE sw.person_id = ? AND ${LIVE_LINK('sl')} AND i.trashed_at IS NULL
         AND i.scope NOT IN (SELECT value FROM json_each(?))
         ${app ? 'AND i.app = ?' : ''}
         ${narrow.where.map((clause) => `AND ${clause}`).join(' ')}
         ${cursor ? 'AND (sw.last_seen, sw.item_id) < (?, ?)' : ''}
       ORDER BY sw.last_seen DESC, sw.item_id DESC LIMIT ?`,
    )
    .bind(
      person.id,
      Date.now(),
      JSON.stringify(scopesOf(person)),
      ...(app ? [app] : []),
      ...narrow.args,
      ...(cursor ? [cursor.at, cursor.id] : []),
      limit + 1,
    )
    .all<
      ItemRow & {
        share_code: string;
        last_seen: number;
        link_level: Level;
        link_tab: string | null;
      }
    >();
  const more = results.length > limit;
  const page = more ? results.slice(0, limit) : results;
  const known = new Map<string, Access>(
    page.map((r) => [
      r.id,
      { level: r.link_level, tabId: r.link_tab, via: 'link', code: r.share_code },
    ]),
  );
  const items = await decorate(env, person, page, known);
  const last = page[page.length - 1];
  return json({
    shared: page.map((r, i) => ({
      item: items[i]!,
      code: r.share_code,
      level: r.link_level,
      tabId: r.link_tab,
      lastSeenAt: r.last_seen,
    })),
    nextCursor: more && last ? encodeCursor({ at: last.last_seen, id: last.id }) : null,
  });
}
