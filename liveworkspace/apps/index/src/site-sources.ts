// Site sources (liveworkspace/docs/specs/004-index/site-sources.md): what a livesites site's rules need with nobody
// signed in.
//
//   PUT  /app/items/:site/site-sources   {sources: [{source, author}]}   the whole set it wants word of
//   POST /app/items/:site/author-reads   {author, ask, …}                one read as a rule's author
//
// Both are livesites' own key's, for its own site alone. A content save of anything a site shows is told to the site
// (`signalSiteSources`) only while one of the authors who asked can open it at that moment; the source's app is told
// nothing. An author read checks the author's right to edit the site, then their access to the item, every time, by
// the access rule everyone's opening goes through, and grants at View whatever their level.

import { eachLimited, callApp } from './app-calls';
import {
  AUTHOR_READ_ITEMS_MAX,
  isSiteShownApp,
  readAuthorRead,
  readSiteSources,
  SITE_CHAIN_MS,
  type App,
  type AuthorRead,
  type CrossAppChain,
  type ShownChange,
} from '@liveworkspace/index-client';
import { loadItem } from './access';
import { archivedRefusal, isArchived } from './archive';
import { isAccountId } from './approval-people';
import type { Caller, Person } from './auth';
import type { Env } from './env';
import { mintGrant } from './grants';
import { badRequest, fail, json, noContent, notFound, readObject } from './http';
import { lookupItems } from './lookup';

const SITE_APP = 'livesites' satisfies App;
// Sites told at once, as the knowledgebases reading an item are.
const TOLD_AT_ONCE = 10;
// The watches one save looks at: a source shown by more sites than this tells the first of them.
const WATCHES_MAX = 500;

// Whether an id is an account still open: never a guest's, and never one whose purge has been asked for, however far
// it has got (account-purge.ts). Everything below reads the id as an account, so this comes first.
async function isOpenAccount(env: Env, id: string): Promise<boolean> {
  if (!isAccountId(id)) return false;
  const closed = await env.INDEX_DB.prepare(
    'SELECT 1 AS closed FROM person_purges WHERE person_id = ?',
  )
    .bind(id)
    .first<{ closed: number }>();
  return closed === null;
}

// The author as the access rule reads them: an account whose teams are read fresh from accounts.
const authorOf = (id: string): Person => ({ id, kind: 'account', teams: [] });
const callerOf = (id: string): Caller => ({ person: authorOf(id), share: null });

/** PUT /app/items/:site/site-sources: the set replaced, a kept source keeping its chain. */
export async function putSiteSources(
  env: Env,
  siteId: string,
  app: App,
  request: Request,
): Promise<Response> {
  if (app !== SITE_APP) return fail(403, 'wrong_app');
  const sources = readSiteSources(await readObject(request));
  if (!sources) return badRequest('invalid_sources');
  const db = env.INDEX_DB;
  const wanted = JSON.stringify(sources);
  await db.batch([
    db
      .prepare(
        `DELETE FROM site_sources WHERE site_id = ?1 AND NOT EXISTS (
           SELECT 1 FROM json_each(?2) w WHERE w.value ->> '$.source' = source_id
             AND w.value ->> '$.author' = person_id)`,
      )
      .bind(siteId, wanted),
    db
      .prepare(
        `INSERT OR IGNORE INTO site_sources (site_id, source_id, person_id)
         SELECT ?1, value ->> '$.source', value ->> '$.author' FROM json_each(?2)`,
      )
      .bind(siteId, wanted),
  ]);
  return noContent();
}

type Watch = {
  site_id: string;
  source_id: string;
  person_id: string;
  chain: string | null;
  chain_at: number | null;
};

function chainOf(watch: Watch, now: number): CrossAppChain | undefined {
  if (!watch.chain || watch.chain_at === null || now - watch.chain_at > SITE_CHAIN_MS)
    return undefined;
  try {
    return JSON.parse(watch.chain) as CrossAppChain;
  } catch {
    return undefined;
  }
}

/** An item changed, went to the Trash or came back: each site that shows it, or its folder, hears so. */
export async function signalSiteSources(env: Env, itemId: string, now = Date.now()): Promise<void> {
  const db = env.INDEX_DB;
  // One statement, by the source's own index: nothing more is read for an item no site watches.
  const { results } = await db
    .prepare(
      `SELECT s.site_id, s.source_id, s.person_id, s.chain, s.chain_at
         FROM items i JOIN site_sources s ON s.source_id IN (i.id, i.folder_id)
         JOIN items site ON site.id = s.site_id
        WHERE i.id = ? AND site.trashed_at IS NULL AND site.archived_at IS NULL LIMIT ?`,
    )
    .bind(itemId, WATCHES_MAX)
    .all<Watch>();
  if (results.length === 0) return;
  // A site hears of a source once, while any of the authors who asked can open what changed. Someone who can see it
  // in the Trash (its owner) hears it went there; nobody else does.
  const reads = new Map<string, Promise<boolean>>();
  const mayOpen = (person: string) => {
    let read = reads.get(person);
    if (!read)
      reads.set(
        person,
        (read = (async () => {
          if (!(await isOpenAccount(env, person))) return false;
          const loaded = await loadItem(env, itemId, callerOf(person), 'view');
          if (!(loaded instanceof Response)) return true;
          await loaded.body?.cancel();
          return false;
        })()),
      );
    return read;
  };
  const told = new Map<string, { site: string; change: ShownChange }>();
  for (const watch of results) {
    const key = `${watch.site_id} ${watch.source_id}`;
    if (told.has(key) || !(await mayOpen(watch.person_id))) continue;
    const chain = chainOf(watch, now);
    told.set(key, {
      site: watch.site_id,
      change: { source: watch.source_id, ...(chain ? { chain } : {}) },
    });
  }
  await eachLimited([...told.values()], TOLD_AT_ONCE, async ({ site, change }) => {
    const sent = await callApp(
      env,
      SITE_APP,
      'POST',
      `/items/${encodeURIComponent(site)}/shown-changed`,
      change,
    );
    if (!sent.ok) console.warn('[index] shown change not delivered', { error: sent.error });
  });
}

/** A rule's step is about to write to `itemId`: its chain is kept on the watches there, for the save it makes. */
export async function noteSiteChain(
  env: Env,
  itemId: string,
  chain: CrossAppChain,
  now = Date.now(),
): Promise<void> {
  await env.INDEX_DB.prepare(
    `UPDATE site_sources SET chain = ?1, chain_at = ?2
      WHERE source_id IN (SELECT id FROM items WHERE id = ?3
                          UNION SELECT folder_id FROM items WHERE id = ?3 AND folder_id IS NOT NULL)`,
  )
    .bind(JSON.stringify(chain), now, itemId)
    .run();
}

const noAccess = () => fail(403, 'author_no_access');

/** POST /app/items/:site/author-reads: one read as the author of one of the site's rules. */
export async function answerAuthorRead(
  env: Env,
  siteId: string,
  app: App,
  request: Request,
): Promise<Response> {
  if (app !== SITE_APP) return fail(403, 'wrong_app');
  const asked = readAuthorRead(await readObject(request));
  if (!asked) return badRequest('invalid_read');
  const { author, read } = asked;
  if (!(await isOpenAccount(env, author))) return noAccess();
  const site = await loadItem(env, siteId, callerOf(author), 'edit');
  if (site instanceof Response) {
    await site.body?.cancel();
    return noAccess();
  }
  // The whole site, in use: a link kept to one tab edits no site, and one put away publishes nothing.
  if (
    site.row.app !== SITE_APP ||
    site.access.tabId !== null ||
    site.row.trashed_at !== null ||
    isArchived(site.row)
  )
    return noAccess();
  return readAs(env, author, read);
}

async function readAs(env: Env, author: string, read: AuthorRead): Promise<Response> {
  switch (read.ask) {
    case 'site':
      return json({ ok: true });
    case 'grant':
      return grantAs(env, author, read.item);
    case 'lookup':
      return json({ items: await lookupItems(env, authorOf(author), read.items) });
    case 'folder': {
      // Everything in the folder, then what of it the author can open, as a lookup decides it.
      const { results } = await env.INDEX_DB.prepare(
        `SELECT id FROM items WHERE folder_id = ? AND app = 'livedocuments' AND trashed_at IS NULL
           AND archived_at IS NULL ORDER BY updated_at DESC, id LIMIT ?`,
      )
        .bind(read.folder, AUTHOR_READ_ITEMS_MAX)
        .all<{ id: string }>();
      return json({
        items: await lookupItems(
          env,
          authorOf(author),
          results.map((r) => r.id),
        ),
      });
    }
  }
}

// The author's grant on one item, as opening it would give them but at View, so nothing it opens can write.
async function grantAs(env: Env, author: string, itemId: string): Promise<Response> {
  const loaded = await loadItem(env, itemId, callerOf(author), 'view');
  if (loaded instanceof Response) {
    await loaded.body?.cancel();
    return notFound();
  }
  const { row, access } = loaded;
  if (!isSiteShownApp(row.app)) return notFound();
  if (isArchived(row)) return archivedRefusal();
  if (row.trashed_at !== null) return json({ trashed: true });
  const grant = await mintGrant(env, {
    app: row.app,
    sub: author,
    itemId: row.id,
    level: 'view',
    tabId: access.tabId,
    ownerId: row.owner_id,
    teamId: row.team_id,
    link: access.via === 'link' ? access.code : null,
    site: access.site !== undefined,
  });
  return grant ? json(grant) : fail(503, 'grants_unavailable');
}
