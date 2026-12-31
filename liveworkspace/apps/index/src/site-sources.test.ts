// Site sources (site-sources.md): the watches a site keeps, who is told of a change and when, the chain a rule's own
// write carries back, and an author read's every check: a removed author, a removed share, a closed account, an item
// the author can't read, and a grant that opens one item for reading and nothing else.
import {
  SITE_CHAIN_MS,
  SITE_SOURCES_MAX,
  type AutomationStepPush,
} from '@liveworkspace/index-client';
import { createLocalJWKSet, decodeJwt, type JSONWebKeySet } from 'jose';
import { createGrantVerifier } from '@liveworkspace/index-client';
import { describe, expect, it } from 'vitest';
import { purgePerson } from './account-purge';
import { signalSiteSources } from './site-sources';
import { body, call, h, makeItem, person, settle, useHarness, type AppCall } from './test-support';

useHarness({
  INDEX_KEY_LIVESITES: 'lst-key',
  INDEX_KEY_LIVEDOCUMENTS: 'ldoc-key',
  INDEX_KEY_LIVEKNOWLEDGE: 'lkb-key',
  APP_ORIGIN_LIVESITES: 'https://www.livesites.app',
  APP_ORIGIN_LIVEKNOWLEDGE: 'https://www.liveknowledge.app',
});

const TEAM = 'team_1';
// Accounts as the index reads it: each person's teams now.
let teams: Record<string, string[]> = {};
const accounts = (now: Record<string, string[]> = {}) => {
  teams = now;
  h.appAnswer = (c: AppCall) =>
    c.url.endsWith('/api/account/index/teams')
      ? Response.json({
          teams: (teams[(c.body as { userId: string }).userId] ?? []).map((id) => ({
            id,
            name: id,
            role: 'member',
          })),
        })
      : Response.json({ ok: true });
};

async function world() {
  accounts();
  const ada = await person('user_ada');
  const ben = await person('user_ben');
  const site = await makeItem(ada.auth, { app: 'livesites', title: 'Harbour' });
  const doc = await makeItem(ada.auth, { app: 'livedocuments', title: 'Autumn News' });
  const bens = await makeItem(ben.auth, { app: 'livedocuments', title: 'Private' });
  h.appCalls = [];
  return { ada, ben, site, doc, bens };
}

const asApp = (
  path: string,
  method: string,
  payload: unknown,
  app = 'livesites',
  key = 'lst-key',
) => call(path, { method, auth: key, headers: { 'X-Index-App': app }, body: payload });
const watch = (site: string, sources: unknown, app?: string, key?: string) =>
  asApp(`/app/items/${site}/site-sources`, 'PUT', { sources }, app, key);
const read = (site: string, payload: unknown, app?: string, key?: string) =>
  asApp(`/app/items/${site}/author-reads`, 'POST', payload, app, key);
let clock = Date.now() + 60_000;
const save = (item: string) =>
  asApp(
    `/app/items/${item}/summary`,
    'PUT',
    { summary: {}, updatedAt: (clock += 1000) },
    'livedocuments',
    'ldoc-key',
  );
const told = () =>
  h.appCalls
    .filter((c) => c.url.includes('/shown-changed'))
    .map((c) => ({ url: new URL(c.url).pathname, body: c.body }));
const rows = () =>
  h.db.sql.prepare('SELECT site_id, source_id, person_id FROM site_sources ORDER BY 1,2,3').all();

async function share(owner: string, item: string, visitor: string, level = 'view') {
  const res = await call(`/items/${item}/share`, { method: 'POST', auth: owner, body: { level } });
  const { link } = await body<{ link: { code: string } }>(res);
  expect((await call(`/share/${link.code}`, { auth: visitor })).status).toBe(200);
  return link.code;
}

describe('the watches', () => {
  it('are the site’s whole set each time, and livesites’ alone', async () => {
    const { site, doc, bens } = await world();
    const one = { source: doc.id, author: 'user_ada' };
    expect((await watch(site.id, [one, one, { source: bens.id, author: 'user_ada' }])).status).toBe(
      204,
    );
    expect(rows()).toHaveLength(2);
    expect((await watch(site.id, [one])).status).toBe(204);
    expect(rows()).toEqual([{ site_id: site.id, source_id: doc.id, person_id: 'user_ada' }]);
    expect((await watch(doc.id, [one], 'livedocuments', 'ldoc-key')).status).toBe(403);
    expect((await watch(doc.id, [one])).status).toBe(403);
    for (const bad of [
      null,
      [{ source: doc.id, author: 'guest_1' }],
      [{ source: '', author: 'user_ada' }],
      Array.from({ length: SITE_SOURCES_MAX + 1 }, (_, i) => ({
        source: `d${i}`,
        author: 'user_ada',
      })),
    ])
      expect((await watch(site.id, bad)).status).toBe(400);
    expect((await watch(site.id, [])).status).toBe(204);
    expect(rows()).toEqual([]);
  });

  it('go with a closed account and with the site', async () => {
    const { site, doc } = await world();
    await watch(site.id, [
      { source: doc.id, author: 'user_ada' },
      { source: doc.id, author: 'user_ben' },
    ]);
    await purgePerson(h.db.env, 'user_ben', [], { deadline: Date.now() + 60_000, calls: 100 });
    expect(rows()).toEqual([{ site_id: site.id, source_id: doc.id, person_id: 'user_ada' }]);
    h.db.sql.prepare('DELETE FROM items WHERE id = ?').run(site.id);
    expect(rows()).toEqual([]);
  });
});

describe('word of a change', () => {
  it('reaches the site that shows it, with the source alone, and the source’s app hears nothing', async () => {
    const { site, doc } = await world();
    await watch(site.id, [{ source: doc.id, author: 'user_ada' }]);
    const res = await save(doc.id);
    expect(res.status).toBe(204);
    expect(await res.text()).toBe('');
    await settle();
    expect(told()).toEqual([
      { url: `/api/internal/items/${site.id}/shown-changed`, body: { source: doc.id } },
    ]);
  });

  it('is never of an item the author can’t open, and stops with a removed share', async () => {
    const { ben, site, bens } = await world();
    await watch(site.id, [{ source: bens.id, author: 'user_ada' }]);
    await save(bens.id);
    await settle();
    expect(told()).toEqual([]);

    const ada = await person('user_ada');
    const code = await share(ben.auth, bens.id, ada.auth);
    await save(bens.id);
    await settle();
    expect(told()).toHaveLength(1);
    await call(`/share/${code}`, { method: 'DELETE', auth: ben.auth });
    h.appCalls = [];
    await save(bens.id);
    await settle();
    expect(told()).toEqual([]);
  });

  it('comes for an article in a folder it shows, once whoever asked', async () => {
    const { ada, site, doc } = await world();
    const made = await call('/folders', {
      method: 'POST',
      auth: ada.auth,
      body: { name: 'Journal' },
    });
    const { folder } = await body<{ folder: { id: string } }>(made);
    h.db.sql.prepare('UPDATE items SET folder_id = ? WHERE id = ?').run(folder.id, doc.id);
    await watch(site.id, [
      { source: folder.id, author: 'user_ada' },
      { source: folder.id, author: 'user_ben' },
    ]);
    await save(doc.id);
    await settle();
    expect(told().map((t) => t.body)).toEqual([{ source: folder.id }]);
  });

  it('goes without a chain that does not read', async () => {
    const { site, doc } = await world();
    await watch(site.id, [{ source: doc.id, author: 'user_ada' }]);
    h.db.sql.prepare("UPDATE site_sources SET chain = 'nonsense', chain_at = ?").run(Date.now());
    await signalSiteSources(h.db.env, doc.id);
    expect(told().map((t) => t.body)).toEqual([{ source: doc.id }]);
  });

  it('is not for a site put away', async () => {
    const { site, doc } = await world();
    await watch(site.id, [{ source: doc.id, author: 'user_ada' }]);
    h.db.sql.prepare('UPDATE items SET archived_at = 1 WHERE id = ?').run(site.id);
    await signalSiteSources(h.db.env, doc.id);
    expect(told()).toEqual([]);
  });

  it('carries the chain of the rule’s step that wrote it, for two minutes', async () => {
    const { ada, site } = await world();
    const kb = await makeItem(ada.auth, { app: 'liveknowledge', title: 'Docs' });
    await watch(site.id, [{ source: kb.id, author: 'user_ada' }]);
    const push: AutomationStepPush = {
      key: 'run:0',
      author: 'user_ada',
      rule: { id: 'r2', name: 'Log It' },
      from: { title: 'Harbour', url: 'https://www.livesites.app/site/s' },
      chain: { id: 'c1', hops: 0, rules: [`livesites:${site.id}:r1`] },
      step: {
        kind: 'kb_page',
        target: { app: 'liveknowledge', item: kb.id, title: 'Docs' },
        title: 'T',
        body: 'B',
      },
    };
    h.appAnswer = () => Response.json({ ok: true, text: 'Wrote it' });
    await asApp(`/app/items/${site.id}/automation-steps`, 'POST', push);
    const chain = {
      id: 'c1',
      hops: 1,
      rules: [`livesites:${site.id}:r1`, `livesites:${site.id}:r2`],
    };
    await signalSiteSources(h.db.env, kb.id);
    expect(told().map((t) => t.body)).toEqual([{ source: kb.id, chain }]);
    h.appCalls = [];
    await signalSiteSources(h.db.env, kb.id, Date.now() + SITE_CHAIN_MS + 1000);
    expect(told().map((t) => t.body)).toEqual([{ source: kb.id }]);
  });
});

describe('an author read', () => {
  const grant = (item: string, author = 'user_ada') => ({ author, ask: 'grant', item });

  it('answers a View grant on that one item, whatever the author’s level, for its own app', async () => {
    const { site, doc } = await world();
    const res = await read(site.id, grant(doc.id));
    expect(res.status).toBe(200);
    const { grant: jwt } = await body<{ grant: string }>(res);
    const claims = decodeJwt(jwt);
    expect(claims).toMatchObject({
      sub: 'user_ada',
      aud: 'livedocuments',
      item: doc.id,
      level: 'view',
    });
    expect(claims.exp! - claims.iat!).toBe(600);
    // The app checks it: only its own audience, and only until it expires.
    const jwks = await body<JSONWebKeySet>(await call('/jwks'));
    const verify = (audience: 'livedocuments' | 'liveknowledge') =>
      createGrantVerifier({ jwksUrl: 'https://x/jwks', audience, keys: createLocalJWKSet(jwks) });
    expect(await verify('livedocuments')(jwt)).toMatchObject({ item: doc.id, level: 'view' });
    expect(await verify('liveknowledge')(jwt)).toBeNull();
  });

  it('is through a link where that is how the author opens it, and stops with the link', async () => {
    const { ada, ben, site, bens } = await world();
    const code = await share(ben.auth, bens.id, ada.auth);
    const { grant: jwt } = await body<{ grant: string }>(await read(site.id, grant(bens.id)));
    expect(decodeJwt(jwt)).toMatchObject({ item: bens.id, level: 'view' });
    await call(`/share/${code}`, { method: 'DELETE', auth: ben.auth });
    expect((await read(site.id, grant(bens.id))).status).toBe(404);
  });

  it('is livesites’ alone, for its own site', async () => {
    const { site, doc } = await world();
    expect((await read(site.id, grant(doc.id), 'livedocuments', 'ldoc-key')).status).toBe(403);
    expect((await read(doc.id, grant(doc.id))).status).toBe(403);
    expect((await read(site.id, { author: 'guest_1', ask: 'site' })).status).toBe(400);
    expect((await read(site.id, { author: 'user_ada', ask: 'write' })).status).toBe(400);
  });

  it('refuses an item the author can’t read, one gone and one no site shows, all alike', async () => {
    const { ada, site, bens } = await world();
    const space = await makeItem(ada.auth, { app: 'livehuddle', title: 'Room' });
    for (const item of [bens.id, 'missing', space.id])
      expect((await read(site.id, grant(item))).status).toBe(404);
  });

  it('refuses everything once the author can’t edit the site: left the team, lost the link, or closed', async () => {
    const { ada, ben, site, doc } = await world();
    const allowed = async (author: string) =>
      (await read(site.id, { author, ask: 'site' })).status === 200;
    expect(await allowed('user_ada')).toBe(true);
    expect(await allowed('user_ben')).toBe(false);
    // Through a link: an Editor's lets them, a Viewer's does not, a removed one does not.
    const code = await share(ada.auth, site.id, ben.auth, 'edit');
    expect(await allowed('user_ben')).toBe(true);
    await call(`/share/${code}`, { method: 'DELETE', auth: ada.auth });
    expect(await allowed('user_ben')).toBe(false);
    expect((await read(site.id, grant(doc.id, 'user_ben'))).status).toBe(403);
    // Through a team, as accounts has it now.
    h.db.sql
      .prepare('UPDATE items SET team_id = ?, scope = ? WHERE id = ?')
      .run(TEAM, TEAM, site.id);
    accounts({ user_cy: [TEAM] });
    expect(await allowed('user_cy')).toBe(true);
    accounts();
    expect(await allowed('user_dee')).toBe(false);
    // An account that never was, or is closed.
    expect(await allowed('user_gone')).toBe(false);
  });

  it('never reads a guest as an account, even one who edits the site or owns the item', async () => {
    const { ada, site } = await world();
    const guest = 'guest_0a1b2c3d-0000-4000-8000-000000000001';
    // A guest who opened an Editor's link, and one who made the site and the article themselves.
    const code = await share(ada.auth, site.id, ada.auth, 'edit');
    h.db.sql
      .prepare(
        'INSERT INTO shared_with (person_id, item_id, share_code, last_seen) VALUES (?, ?, ?, 1)',
      )
      .run(guest, site.id, code);
    const theirs = await makeItem(ada.auth, { app: 'livesites', title: 'Theirs' });
    const notes = await makeItem(ada.auth, { app: 'livedocuments', title: 'Notes' });
    h.db.sql
      .prepare('UPDATE items SET owner_id = ? WHERE id IN (?, ?)')
      .run(guest, theirs.id, notes.id);
    for (const id of [site.id, theirs.id])
      for (const ask of [{ ask: 'site' }, { ask: 'grant', item: notes.id }])
        expect((await read(id, { author: guest, ...ask })).status).toBe(400);
    expect((await watch(theirs.id, [{ source: notes.id, author: guest }])).status).toBe(400);
    // Nor told of a change, were a watch of theirs ever there.
    h.db.sql
      .prepare('INSERT INTO site_sources (site_id, source_id, person_id) VALUES (?, ?, ?)')
      .run(site.id, notes.id, guest);
    h.appCalls = [];
    await signalSiteSources(h.db.env, notes.id);
    expect(told()).toEqual([]);
  });

  it('refuses a closed account from the moment its purge is asked for, however far that has got', async () => {
    const { site, doc } = await world();
    await watch(site.id, [{ source: doc.id, author: 'user_ada' }]);
    expect((await read(site.id, grant(doc.id))).status).toBe(200);
    // Everything of theirs is still there: only the request is written.
    h.db.sql
      .prepare("INSERT INTO person_purges (person_id, team_ids, requested_at) VALUES (?, '[]', 1)")
      .run('user_ada');
    for (const payload of [{ author: 'user_ada', ask: 'site' }, grant(doc.id)]) {
      const res = await read(site.id, payload);
      expect(res.status).toBe(403);
      expect(await body(res)).toEqual({ error: 'author_no_access' });
    }
    h.appCalls = [];
    await signalSiteSources(h.db.env, doc.id);
    expect(told()).toEqual([]);
  });

  it('refuses a site put away, and says when an item is in the Trash or archived', async () => {
    const { site, doc } = await world();
    h.db.sql.prepare('UPDATE items SET trashed_at = 1 WHERE id = ?').run(doc.id);
    expect(await body(await read(site.id, grant(doc.id)))).toEqual({ trashed: true });
    h.db.sql
      .prepare('UPDATE items SET trashed_at = NULL, archived_at = 1 WHERE id = ?')
      .run(doc.id);
    expect((await read(site.id, grant(doc.id))).status).toBe(409);
    h.db.sql.prepare('UPDATE items SET trashed_at = 1 WHERE id = ?').run(site.id);
    expect((await read(site.id, { author: 'user_ada', ask: 'site' })).status).toBe(403);
  });

  it('looks up and lists only what the author can open', async () => {
    const { ada, site, doc, bens } = await world();
    const ids = async (payload: object) =>
      (
        await body<{ items: { id: string }[] }>(
          await read(site.id, { author: 'user_ada', ...payload }),
        )
      ).items.map((i) => i.id);
    expect(await ids({ ask: 'lookup', items: [doc.id, bens.id] })).toEqual([doc.id]);
    const made = await call('/folders', {
      method: 'POST',
      auth: ada.auth,
      body: { name: 'Journal' },
    });
    const { folder } = await body<{ folder: { id: string } }>(made);
    h.db.sql
      .prepare('UPDATE items SET folder_id = ? WHERE id IN (?, ?)')
      .run(folder.id, doc.id, bens.id);
    expect(await ids({ ask: 'folder', folder: folder.id })).toEqual([doc.id]);
  });
});

describe('publishing a site from another app', () => {
  it('asks livesites’ door with the author’s own grant, and never for a site they can’t edit', async () => {
    const { ada, ben, site } = await world();
    const plan = await makeItem(ada.auth, { title: 'Launch' });
    const bensPlan = await makeItem(ben.auth, { title: 'Bens' });
    h.appAnswer = () => Response.json({ ok: true, text: 'Published “Harbour”' });
    const push = (item: string, author: string) =>
      asApp(
        `/app/items/${item}/automation-steps`,
        'POST',
        {
          key: 'run:0',
          author,
          rule: { id: 'r1', name: 'Ship It' },
          from: { title: 'L', url: 'https://x' },
          chain: { id: 'c', hops: 0, rules: [] },
          step: {
            kind: 'site_publish',
            target: { app: 'livesites', item: site.id, title: 'Harbour' },
          },
        },
        'liveplanner',
        'lp-key',
      );
    expect(await body(await push(plan.id, 'user_ada'))).toEqual({
      ok: true,
      text: 'Published “Harbour”',
    });
    const door = h.appCalls.find((c) => c.url.includes('/automation-step'))!;
    expect(decodeJwt(door.headers.get('X-Index-Grant')!)).toMatchObject({
      sub: 'user_ada',
      aud: 'livesites',
      level: 'edit',
    });
    accounts();
    expect(await body(await push(bensPlan.id, 'user_ben'))).toMatchObject({ code: 'no_access' });
  });
});
