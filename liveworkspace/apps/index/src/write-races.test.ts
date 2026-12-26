// Two writes at the same moment on the index: another write lands between a route's read and its batch. An archive that
// lost keeps the item's links; a decision on a request that closed changes nothing, and the last approval says it was
// the last; two presses on Start a Call Here make one call; a folder or an item deleted meanwhile is 404.
import type { Approval, Folder, ItemCallStart } from '@liveworkspace/index-client';
import { TRASH_PURGE_AT_HEADER } from '@liveworkspace/api-schema/trash';
import { describe, expect, it } from 'vitest';
import type { Env } from './env';
import { body, call, h, makeItem, person, settle, useHarness } from './test-support';

useHarness({ INDEX_KEY_LIVEHUDDLE: 'lh-key', APP_ORIGIN_LIVEHUDDLE: 'https://www.livehuddle.app' });

// The database with `other` landing just before the first batch whose first statement `matches`.
function beforeBatch(matches: (sql: string) => boolean, other: () => unknown): Env {
  let landed = false;
  const sqlOf = new WeakMap<object, string>();
  const db = new Proxy(h.db.env.INDEX_DB, {
    get(target, key) {
      if (key === 'prepare')
        return (sql: string) => {
          const made = target.prepare(sql);
          const bind = made.bind.bind(made);
          made.bind = (...args: unknown[]) => {
            const bound = bind(...args);
            sqlOf.set(bound, sql);
            return bound;
          };
          return made;
        };
      if (key === 'batch')
        return async (statements: D1PreparedStatement[]) => {
          if (!landed && statements.some((s) => matches(sqlOf.get(s) ?? ''))) {
            landed = true;
            await other();
          }
          return target.batch(statements);
        };
      const value = Reflect.get(target, key) as unknown;
      return typeof value === 'function' ? (value as () => unknown).bind(target) : value;
    },
  });
  return { ...h.db.env, INDEX_DB: db };
}

const run = (sql: string, ...args: (string | number | null)[]) =>
  h.db.sql.prepare(sql).run(...args);
const rows = (sql: string, ...args: (string | number | null)[]) =>
  h.db.sql.prepare(sql).all(...args) as Record<string, unknown>[];
const share = async (auth: string, itemId: string, level = 'edit') =>
  (
    await body<{ link: { code: string } }>(
      await call(`/items/${itemId}/share`, { method: 'POST', auth, body: { level } }),
    )
  ).link.code;

describe('archiving an item another request moved', () => {
  const archiving = (sql: string) => sql.includes('SET archived_at');

  it('keeps the links of one trashed meanwhile, and says it is in the Trash', async () => {
    const ada = await person('user_a');
    const item = await makeItem(ada.auth);
    await share(ada.auth, item.id);
    const env = beforeBatch(archiving, () =>
      run('UPDATE items SET trashed_at = 5 WHERE id = ?', item.id),
    );
    const res = await call(`/items/${item.id}/archive`, { method: 'POST', auth: ada.auth, env });
    expect(res.status).toBe(409);
    expect(await body(res)).toEqual({ error: 'trashed' });
    expect(rows('SELECT code FROM share_links WHERE item_id = ?', item.id)).toHaveLength(1);
    expect(rows("SELECT id FROM events WHERE item_id = ? AND type = 'moved'", item.id)).toEqual([]);
  });

  it('never files another person’s item in the first owner’s Archived', async () => {
    const ada = await person('user_a', { teams: [{ id: 'team_1' }] });
    const item = await makeItem(ada.auth, { teamId: 'team_1' });
    const env = beforeBatch(archiving, () =>
      run(
        "UPDATE items SET owner_id = 'user_b', team_id = NULL, scope = 'p:user_b' WHERE id = ?",
        item.id,
      ),
    );
    const res = await call(`/items/${item.id}/archive`, { method: 'POST', auth: ada.auth, env });
    expect(res.status).toBe(404);
    expect(rows('SELECT scope, archived_at FROM items WHERE id = ?', item.id)).toEqual([
      { scope: 'p:user_b', archived_at: null },
    ]);
  });
});

describe('approvals closing at the same moment', () => {
  async function asked() {
    const ada = await person('user_a');
    const bo = await person('user_b');
    const cy = await person('user_c');
    h.appAnswer = (c) =>
      c.url.endsWith('/api/account/index/people')
        ? Response.json({
            people: (c.body as { ids: string[] }).ids.map((id) => ({ id, name: id })),
          })
        : c.url.endsWith('/api/account/index/teams')
          ? Response.json({ teams: [] })
          : new Response(null, { status: 200 });
    const item = await makeItem(ada.auth);
    const code = await share(ada.auth, item.id);
    for (const p of [bo, cy])
      expect((await call(`/share/${code}`, { auth: p.auth })).status).toBe(200);
    const res = await call(`/items/${item.id}/approval`, {
      method: 'POST',
      auth: ada.auth,
      body: { approverIds: ['user_b', 'user_c'] },
    });
    expect(res.status).toBe(201);
    return { ada, bo, cy, item };
  }
  const approve = (auth: string, id: string, env?: Env) =>
    call(`/items/${id}/approval/decision`, {
      method: 'POST',
      auth,
      body: { decision: 'approve' },
      env,
    });
  const deciding = (sql: string) => sql.includes('UPDATE approval_people');
  const events = (id: string, type: string) =>
    rows('SELECT detail FROM events WHERE item_id = ? AND type = ? ORDER BY rowid', id, type).map(
      (r) => JSON.parse(r.detail as string) as Record<string, string | null>,
    );

  it('marks the later of two last approvals complete', async () => {
    const { bo, cy, item } = await asked();
    const env = beforeBatch(deciding, async () => {
      expect((await approve(bo.auth, item.id)).status).toBe(200);
    });
    const { approval } = await body<{ approval: Approval }>(await approve(cy.auth, item.id, env));
    expect(approval.state).toBe('approved');
    expect(events(item.id, 'approval_approved')).toEqual([
      { note: null },
      { note: null, complete: 'true' },
    ]);
  });

  it('takes no decision on a request cancelled meanwhile', async () => {
    const { ada, bo, item } = await asked();
    const env = beforeBatch(deciding, async () => {
      const gone = await call(`/items/${item.id}/approval`, { method: 'DELETE', auth: ada.auth });
      expect(gone.status).toBe(204);
    });
    expect((await approve(bo.auth, item.id, env)).status).toBe(404);
    expect(rows("SELECT 1 FROM approval_people WHERE decision <> 'pending'")).toEqual([]);
    expect(events(item.id, 'approval_approved')).toEqual([]);
  });

  it('cancels nothing once the last approval has closed it', async () => {
    const { ada, bo, cy, item } = await asked();
    expect((await approve(bo.auth, item.id)).status).toBe(200);
    const env = beforeBatch(
      (sql) => sql.includes("SET state = 'cancelled'"),
      () => approve(cy.auth, item.id),
    );
    const res = await call(`/items/${item.id}/approval`, { method: 'DELETE', auth: ada.auth, env });
    expect(res.status).toBe(404);
    expect(rows('SELECT state FROM approvals')).toEqual([{ state: 'approved' }]);
    expect(events(item.id, 'approval_cancelled')).toEqual([]);
  });
});

describe('two presses on Start a Call Here', () => {
  const calling = (sql: string) => sql.includes('INSERT INTO item_calls');
  const start = (auth: string, itemId: string, input: Record<string, unknown> = {}, env?: Env) =>
    call(`/items/${itemId}/calls`, { method: 'POST', auth, body: input, env });
  // livehuddle's template door: a new Space of the starter's each time.
  function templates(auth: string) {
    h.appAnswer = async (c) =>
      c.url.endsWith('/items/from-template')
        ? Response.json({ id: (await makeItem(auth, { app: 'livehuddle', title: 'Call' })).id })
        : new Response(null, { status: 200 });
  }

  it('make one call, the second joining it, its own Space gone', async () => {
    const ada = await person('user_a');
    const doc = await makeItem(ada.auth, { app: 'livediagram' });
    templates(ada.auth);
    let first: ItemCallStart | undefined;
    const env = beforeBatch(calling, async () => {
      first = await body<ItemCallStart>(await start(ada.auth, doc.id));
    });
    const res = await start(ada.auth, doc.id, {}, env);
    expect(res.status).toBe(200);
    const second = await body<ItemCallStart>(res);
    await settle();
    expect(first!.started).toBe(true);
    expect(second).toMatchObject({ started: false, call: { id: first!.call.id } });
    expect(rows('SELECT id FROM item_calls')).toEqual([{ id: first!.call.id }]);
    expect(rows("SELECT id FROM items WHERE app = 'livehuddle'")).toEqual([
      { id: first!.call.spaceId },
    ]);
  });

  it('in a Calls Space keep the first call live, and another item’s falls back as busy', async () => {
    const ada = await person('user_a');
    const doc = await makeItem(ada.auth, { app: 'livediagram' });
    const other = await makeItem(ada.auth, { app: 'livediagram' });
    const space = await makeItem(ada.auth, { app: 'livehuddle', title: 'Mine' });
    templates(ada.auth);
    let first: ItemCallStart | undefined;
    const env = beforeBatch(calling, async () => {
      first = await body<ItemCallStart>(await start(ada.auth, doc.id, { space: space.id }));
    });
    const second = await body<ItemCallStart>(
      await start(ada.auth, doc.id, { space: space.id }, env),
    );
    expect(second).toMatchObject({ started: false, call: { id: first!.call.id } });
    expect(rows('SELECT id, ended_at FROM item_calls')).toEqual([
      { id: first!.call.id, ended_at: null },
    ]);

    run('DELETE FROM item_calls');
    const again = beforeBatch(calling, () => start(ada.auth, doc.id, { space: space.id }));
    const elsewhere = await body<ItemCallStart>(
      await start(ada.auth, other.id, { space: space.id }, again),
    );
    expect(elsewhere).toMatchObject({ started: true, fallback: 'busy' });
    expect(elsewhere.call.spaceId).not.toBe(space.id);
    expect(rows('SELECT id FROM item_calls WHERE ended_at IS NULL')).toHaveLength(2);
  });
});

describe('a folder or an item deleted at the same moment', () => {
  // The database with `other` landing once the first statement `matches` has run.
  function afterRun(matches: (sql: string) => boolean, other: () => unknown): Env {
    const db = new Proxy(h.db.env.INDEX_DB, {
      get(target, key) {
        const value = Reflect.get(target, key) as unknown;
        if (key !== 'prepare') return (value as () => unknown).bind(target);
        return (sql: string) => {
          if (matches(sql)) other();
          return target.prepare(sql);
        };
      },
    });
    return { ...h.db.env, INDEX_DB: db };
  }

  it('answers 404 to the rename or the move, not a crash or a cycle', async () => {
    const ada = await person('user_a');
    for (const patch of [{ name: 'New' }, { parentId: null }]) {
      const { folder } = await body<{ folder: Folder }>(
        await call('/folders', { method: 'POST', auth: ada.auth, body: { name: 'F' } }),
      );
      const env = afterRun(
        (sql) => sql.startsWith('UPDATE folders SET'),
        () => run('DELETE FROM folders WHERE id = ?', folder.id),
      );
      const res = await call(`/folders/${folder.id}`, {
        method: 'PATCH',
        auth: ada.auth,
        body: patch,
        env,
      });
      expect(res.status).toBe(404);
    }
  });

  it('answers 404 to a restore whose item was purged', async () => {
    const ada = await person('user_a');
    const item = await makeItem(ada.auth);
    await call(`/items/${item.id}`, { method: 'DELETE', auth: ada.auth });
    const env = afterRun(
      (sql) => sql.includes('SET trashed_at = NULL'),
      () => run('DELETE FROM items WHERE id = ?', item.id),
    );
    const res = await call(`/items/${item.id}/restore`, { method: 'POST', auth: ada.auth, env });
    expect(res.status).toBe(404);
  });
});

describe('two people putting one item in the Trash, or bringing it back, at once', () => {
  const recorded = (id: string, type: string) =>
    rows('SELECT id FROM events WHERE item_id = ? AND type = ?', id, type);

  it('records one move, tells the date of the one that landed, and is 404 when it is gone', async () => {
    const ada = await person('user_a');
    const item = await makeItem(ada.auth);
    const trashing = (sql: string) => sql.includes('SET trashed_at = ?');
    const remove = (env?: Env) =>
      call(`/items/${item.id}`, { method: 'DELETE', auth: ada.auth, env });
    let first: string | null = null;
    const env = beforeBatch(trashing, async () => {
      first = (await remove()).headers.get(TRASH_PURGE_AT_HEADER);
    });
    const second = await remove(env);
    expect(second.status).toBe(204);
    expect(first).not.toBeNull();
    expect(second.headers.get(TRASH_PURGE_AT_HEADER)).toBe(first);
    expect(recorded(item.id, 'trashed')).toHaveLength(1);

    const restore = (over?: Env) =>
      call(`/items/${item.id}/restore`, { method: 'POST', auth: ada.auth, env: over });
    const restoring = beforeBatch(
      (sql) => sql.includes('SET trashed_at = NULL'),
      () => restore(),
    );
    expect((await restore(restoring)).status).toBe(200);
    expect(recorded(item.id, 'restored')).toHaveLength(1);

    const gone = beforeBatch(trashing, () => run('DELETE FROM items WHERE id = ?', item.id));
    expect((await remove(gone)).status).toBe(404);
  });
});
