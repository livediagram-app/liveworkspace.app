// Delete Meeting (liveworkspace/docs/specs/004-index/item-calls.md "Deleting a meeting", Work Tracker 2060): any Editor
// of the whole item deletes a meeting that is over, whoever started it; only that meeting's row and invites go, with a
// Space made by Call moved to the Trash; a live call never goes.
import {
  ITEM_CALL_START_GRACE_MS,
  type InboxResponse,
  type ItemCallStart,
  type ItemCallsRead,
} from '@liveworkspace/index-client';
import { describe, expect, it } from 'vitest';
import type { Env } from './env';
import { sweepMadeSpaces } from './item-call-sweep';
import { body, call, h, makeItem, person, settle, token, useHarness } from './test-support';

useHarness({ INDEX_KEY_LIVEHUDDLE: 'lh-key', APP_ORIGIN_LIVEHUDDLE: 'https://www.livehuddle.app' });

const TEAM = { teams: [{ id: 'team_1' }] };

async function world() {
  const ada = await person('user_ada', TEAM);
  const ben = await person('user_ben', TEAM);
  const cy = await person('user_cy');
  const doc = await makeItem(ada.auth, { app: 'livediagram', title: 'Retro', teamId: 'team_1' });
  return { ada, ben, cy, doc };
}

const people = (spaceId: string, count: number) =>
  call(`/app/items/${spaceId}/call-people`, {
    method: 'PUT',
    auth: 'lh-key',
    headers: { 'X-Index-App': 'livehuddle' },
    body: { people: count, names: count > 0 ? ['Ada'] : [] },
  });

const start = async (auth: string, itemId: string, payload: unknown = {}) =>
  (
    await body<ItemCallStart>(
      await call(`/items/${itemId}/calls`, { method: 'POST', auth, body: payload }),
    )
  ).call;

// A call about `itemId` in a Space the template door makes for it; `joined`: someone came and everyone left.
async function callIn(auth: string, itemId: string, joined = true) {
  const space = await makeItem(auth, { app: 'livehuddle', title: 'Retro Call' });
  h.appAnswer = (c) =>
    c.url.endsWith('/items/from-template')
      ? Response.json({ id: space.id })
      : new Response(null, { status: 200 });
  const made = await start(auth, itemId);
  expect(made.spaceId).toBe(space.id);
  if (joined) {
    await people(space.id, 1);
    await people(space.id, 0);
  }
  return { space, id: made.id };
}

const remove = (
  auth: string | null,
  itemId: string,
  callId: string,
  headers?: Record<string, string>,
  env?: Env,
) => call(`/items/${itemId}/calls/${callId}`, { method: 'DELETE', auth, headers, env });

const read = async (auth: string | null, itemId: string, headers?: Record<string, string>) =>
  body<ItemCallsRead>(await call(`/items/${itemId}/calls`, { auth, headers }));

const link = async (auth: string, itemId: string, level: string, tabId?: string) =>
  (
    await body<{ link: { code: string } }>(
      await call(`/items/${itemId}/share`, {
        method: 'POST',
        auth,
        body: { level, ...(tabId ? { tabId } : {}) },
      }),
    )
  ).link.code;

const trashed = (id: string) =>
  (
    h.db.sql.prepare('SELECT trashed_at FROM items WHERE id = ?').get(id) as {
      trashed_at: number | null;
    }
  ).trashed_at !== null;

const exists = (callId: string) =>
  h.db.sql.prepare('SELECT 1 AS one FROM item_calls WHERE id = ?').get(callId) !== undefined;

// Every row of every table, so a delete can be held to exactly what it took.
function everything(): Map<string, string[]> {
  const tables = h.db.sql
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
    .all() as { name: string }[];
  return new Map(
    tables.map(({ name }) => [
      name,
      (h.db.sql.prepare(`SELECT * FROM "${name}"`).all() as unknown[])
        .map((r) => JSON.stringify(r))
        .sort(),
    ]),
  );
}

function changedTables(before: Map<string, string[]>, after: Map<string, string[]>) {
  const gone: Record<string, string[]> = {};
  const added: Record<string, string[]> = {};
  for (const [name, rows] of before) {
    const now = after.get(name) ?? [];
    const left = rows.filter((r) => !now.includes(r));
    const came = now.filter((r) => !rows.includes(r));
    if (left.length > 0) gone[name] = left;
    if (came.length > 0) added[name] = came;
  }
  return { gone, added };
}

const marksCleared = (spaceId: string) =>
  h.appCalls.filter(
    (c) => c.url.endsWith(`/items/${spaceId}/call`) && JSON.stringify(c.body) === '{"callId":null}',
  ).length;

describe('who may delete a meeting', () => {
  it('any Editor, whoever started it: the owner, a teammate, an Editor link’s account and its guest', async () => {
    const { ada, ben, cy, doc } = await world();
    const code = await link(ada.auth, doc.id, 'edit');
    const guest = await token('guest_x', { guest: true });
    const share = { 'X-Share-Code': code };
    const who: [string, string | null, Record<string, string> | undefined][] = [
      [ben.auth, ada.auth, undefined],
      [ada.auth, ben.auth, undefined],
      [ada.auth, cy.auth, share],
      [ada.auth, guest, share],
      [ada.auth, null, share],
    ];
    for (const [starter, deleter, headers] of who) {
      const { id } = await callIn(starter, doc.id);
      expect((await read(deleter, doc.id, headers)).canDelete).toBe(true);
      expect((await remove(deleter, doc.id, id, headers)).status).toBe(204);
      expect(exists(id)).toBe(false);
    }
    // Gone after a reload, for everyone.
    expect((await read(ben.auth, doc.id)).meetings).toEqual([]);
  });

  it('refuses a Participant, a Viewer, a one-tab Editor, a stranger and nobody, writing nothing', async () => {
    const { ada, cy, doc } = await world();
    const { id } = await callIn(ada.auth, doc.id);
    const codes = {
      participate: await link(ada.auth, doc.id, 'participate'),
      view: await link(ada.auth, doc.id, 'view'),
      tab: await link(ada.auth, doc.id, 'edit', 'tab_1'),
    };
    await settle();
    const before = everything();
    for (const code of Object.values(codes)) {
      const headers = { 'X-Share-Code': code };
      expect((await read(cy.auth, doc.id, headers)).canDelete).toBe(false);
      expect((await remove(cy.auth, doc.id, id, headers)).status).toBe(403);
    }
    expect((await remove(cy.auth, doc.id, id)).status).toBe(404);
    expect((await remove(null, doc.id, id)).status).toBe(401);
    await settle();
    expect(changedTables(before, everything())).toEqual({ gone: {}, added: {} });
  });

  it('refuses an app acting for an Editor: a meeting is deleted in person', async () => {
    const { ada, doc } = await world();
    const { id } = await callIn(ada.auth, doc.id);
    const headers = {
      'X-Index-App': 'livediagram',
      'X-Index-Person': ada.id,
      'X-Index-Teams': 'team_1',
    };
    expect((await read('ld-key', doc.id, headers)).canDelete).toBe(false);
    expect((await remove('ld-key', doc.id, id, headers)).status).toBe(403);
    expect(exists(id)).toBe(true);
  });

  it('has none through the Community, nor on an item in the Trash or Archived', async () => {
    const { ada, cy, doc } = await world();
    const { id } = await callIn(ada.auth, doc.id);
    const code = await link(ada.auth, doc.id, 'edit');
    h.db.sql.prepare('UPDATE share_links SET public = 1 WHERE code = ?').run(code);
    const headers = { 'X-Share-Code': code };
    expect((await read(cy.auth, doc.id, headers)).canDelete).toBeUndefined();
    expect((await remove(cy.auth, doc.id, id, headers)).status).toBe(404);
    for (const column of ['trashed_at', 'archived_at']) {
      h.db.sql.exec(`UPDATE items SET ${column} = 1 WHERE id = '${doc.id}'`);
      expect((await read(ada.auth, doc.id)).canDelete).toBe(false);
      expect((await remove(ada.auth, doc.id, id)).status).toBe(404);
      h.db.sql.exec(`UPDATE items SET ${column} = NULL WHERE id = '${doc.id}'`);
    }
    expect(exists(id)).toBe(true);
  });

  it('answers another item’s meeting, one already gone and a malformed id as missing', async () => {
    const { ada, doc } = await world();
    const other = await makeItem(ada.auth, { app: 'liveplanner', title: 'Launch' });
    const { id } = await callIn(ada.auth, doc.id);
    const wrong = await remove(ada.auth, other.id, id);
    expect(wrong.status).toBe(404);
    expect(await body(wrong)).toEqual({ error: 'meeting_gone' });
    expect(exists(id)).toBe(true);
    expect((await remove(ada.auth, doc.id, 'a'.repeat(400))).status).toBe(404);
    expect((await remove(ada.auth, doc.id, id)).status).toBe(204);
    expect(await body(await remove(ada.auth, doc.id, id))).toEqual({ error: 'meeting_gone' });
    // Nothing but a DELETE at a meeting's address.
    expect((await call(`/items/${doc.id}/calls/${id}`, { auth: ada.auth })).status).toBe(404);
  });
});

describe('what goes and what stays', () => {
  it('takes exactly that meeting’s row and invites: every other row of the index is as it was', async () => {
    const { ada, ben, doc } = await world();
    const kb = await makeItem(ada.auth, { app: 'liveknowledge', title: 'Wiki', teamId: 'team_1' });
    const plan = await makeItem(ada.auth, { app: 'liveplanner', title: 'Sprint' });
    const other = await makeItem(ada.auth, { app: 'liveplanner', title: 'Launch' });
    const kept = await callIn(ada.auth, doc.id);
    const others = await callIn(ada.auth, other.id);
    const doomed = await callIn(ada.auth, doc.id);
    // Its Space already in the Trash, as the run leaves it: the delete has no Space to move.
    await sweepMadeSpaces(h.db.env, Date.now() + ITEM_CALL_START_GRACE_MS + 1_000);
    expect(trashed(doomed.space.id)).toBe(true);
    for (const id of [kept.id, others.id, doomed.id]) {
      h.db.sql
        .prepare(
          `UPDATE item_calls SET summary_item_id = ?, summary_link = 'https://kb/p',
             summary_title = 'Notes', plan_id = ? WHERE id = ?`,
        )
        .run(kb.id, plan.id, id);
      h.db.sql
        .prepare(
          `INSERT INTO item_call_invites (id, call_id, person_id, by_name, at) VALUES (?, ?, 'user_ben', 'Ada', ?)`,
        )
        .run(`ci:${id}`, id, Date.now());
    }
    await settle();
    const inbox = async () =>
      (await body<InboxResponse>(await call('/inbox', { auth: ben.auth }))).calls ?? [];
    expect((await inbox()).map((c) => c.id)).toContain(`ci:${doomed.id}`);
    const before = everything();

    expect((await remove(ben.auth, doc.id, doomed.id)).status).toBe(204);
    await settle();

    const { gone, added } = changedTables(before, everything());
    expect(added).toEqual({});
    expect(Object.keys(gone).sort()).toEqual(['item_call_invites', 'item_calls']);
    expect(gone.item_calls).toHaveLength(1);
    expect(JSON.parse(gone.item_calls![0]!)).toMatchObject({ id: doomed.id });
    expect(gone.item_call_invites).toHaveLength(1);
    expect(JSON.parse(gone.item_call_invites![0]!)).toMatchObject({ call_id: doomed.id });
    expect((await inbox()).map((c) => c.id)).not.toContain(`ci:${doomed.id}`);
    expect((await read(ada.auth, doc.id)).meetings).toEqual([
      expect.objectContaining({
        id: kept.id,
        summary: { title: 'Notes', link: 'https://kb/p' },
        plan: expect.objectContaining({ id: plan.id }),
      }),
    ]);
  });

  it('puts a Space made by Call in the Trash at once, and no other Space', async () => {
    const { ada, ben, doc } = await world();
    const other = await makeItem(ada.auth, { app: 'liveplanner', title: 'Launch' });
    const beside = await callIn(ada.auth, other.id);
    const { space, id } = await callIn(ada.auth, doc.id);
    expect((await read(ben.auth, doc.id)).meetings[0]!.spaceGoes).toBe(true);
    h.appCalls = [];
    expect((await remove(ben.auth, doc.id, id)).status).toBe(204);
    await settle();
    expect(trashed(space.id)).toBe(true);
    expect(trashed(beside.space.id)).toBe(false);
    // As the run does it: its event, and livehuddle told.
    expect(
      h.db.sql
        .prepare(`SELECT actor_id FROM events WHERE item_id = ? AND type = 'trashed'`)
        .get(space.id),
    ).toEqual({ actor_id: null });
    expect(h.appCalls).toContainEqual(
      expect.objectContaining({
        url: expect.stringContaining(`/items/${space.id}/standing`),
        body: expect.objectContaining({ trashed: true }),
      }),
    );
    // Its owner may have it back, and it then stays.
    expect((await call(`/items/${space.id}/restore`, { method: 'POST', auth: ada.auth })).ok).toBe(
      true,
    );
    expect(trashed(space.id)).toBe(false);
  });

  it('leaves a Space its owner made their own, and one nobody ever joined', async () => {
    const { ada, doc } = await world();
    const own = await callIn(ada.auth, doc.id);
    await call(`/items/${own.space.id}`, {
      method: 'PATCH',
      auth: ada.auth,
      body: { title: 'Standup Room' },
    });
    const empty = await callIn(ada.auth, doc.id, false);
    h.db.sql
      .prepare('UPDATE item_calls SET started_at = started_at - 600000 WHERE id = ?')
      .run(empty.id);
    for (const { id, space } of [own, empty]) {
      const meeting = (await read(ada.auth, doc.id)).meetings.find((m) => m.id === id)!;
      expect(meeting.spaceGoes).toBeUndefined();
      expect((await remove(ada.auth, doc.id, id)).status).toBe(204);
      await settle();
      expect(exists(id)).toBe(false);
      expect(trashed(space.id)).toBe(false);
      // A plain Space from here: its room's next count is told there is no call.
      expect(marksCleared(space.id)).toBe(1);
      expect((await people(space.id, 1)).status).toBe(404);
    }
  });

  it('keeps a Calls Space as it is, and a later call in it untouched', async () => {
    const { ada, doc } = await world();
    const other = await makeItem(ada.auth, { app: 'liveplanner', title: 'Launch' });
    // A Space made by Call, then chosen: the first meeting keeps its Space as the second takes it over.
    const first = await callIn(ada.auth, doc.id);
    h.db.sql.exec('UPDATE item_calls SET ended_at = ended_at - 600000');
    const second = await start(ada.auth, other.id, { space: first.space.id });
    expect(second.spaceId).toBe(first.space.id);
    await people(first.space.id, 2);
    h.appCalls = [];
    expect((await remove(ada.auth, doc.id, first.id)).status).toBe(204);
    await settle();
    expect(trashed(first.space.id)).toBe(false);
    // The room still counts for the call that is on.
    expect(marksCleared(first.space.id)).toBe(0);
    expect((await read(ada.auth, other.id)).live).toMatchObject({ id: second.id, people: 2 });
    // The Calls Space's own call, once over, goes alone; the Space stays and its room forgets the call.
    await people(first.space.id, 0);
    expect((await remove(ada.auth, other.id, second.id)).status).toBe(204);
    await settle();
    expect(trashed(first.space.id)).toBe(false);
    expect(marksCleared(first.space.id)).toBe(1);
  });
});

describe('a call in progress', () => {
  it('is never deleted: someone in it, or just started', async () => {
    const { ada, doc } = await world();
    const { space, id } = await callIn(ada.auth, doc.id, false);
    const refused = await remove(ada.auth, doc.id, id);
    expect(refused.status).toBe(409);
    expect(await body(refused)).toEqual({ error: 'meeting_live' });
    await people(space.id, 1);
    expect((await remove(ada.auth, doc.id, id)).status).toBe(409);
    expect((await read(ada.auth, doc.id)).live).toMatchObject({ id });
    expect(trashed(space.id)).toBe(false);
  });

  // The meeting read as over, then `sql` lands before the statement that deletes.
  const racing = (sql: string) =>
    ({
      ...h.db.env,
      INDEX_DB: new Proxy(h.db.env.INDEX_DB, {
        get(target, key) {
          if (key === 'prepare')
            return (text: string) => {
              if (text.includes('DELETE FROM item_calls')) h.db.sql.exec(sql);
              return target.prepare(text);
            };
          const value = Reflect.get(target, key) as unknown;
          return typeof value === 'function' ? value.bind(target) : value;
        },
      }),
    }) as Env;

  it('stays when someone rejoins between the read and the delete', async () => {
    const { ada, doc } = await world();
    const { id } = await callIn(ada.auth, doc.id);
    const env = racing('UPDATE item_calls SET people = 1, ended_at = NULL');
    expect((await remove(ada.auth, doc.id, id, undefined, env)).status).toBe(409);
    expect(exists(id)).toBe(true);
  });

  it('answers as gone when somebody else deleted it in between', async () => {
    const { ada, doc } = await world();
    const { id } = await callIn(ada.auth, doc.id);
    const res = await remove(ada.auth, doc.id, id, undefined, racing('DELETE FROM item_calls'));
    expect(res.status).toBe(404);
    expect(await body(res)).toEqual({ error: 'meeting_gone' });
  });
});

describe('everyone else with the item open', () => {
  it('is told to read its calls again, a meeting with no Space left included', async () => {
    const { ada, doc } = await world();
    const withSpace = await callIn(ada.auth, doc.id);
    const without = await callIn(ada.auth, doc.id);
    h.db.sql.prepare('UPDATE item_calls SET space_id = NULL WHERE id = ?').run(without.id);
    for (const [id, about] of [
      [withSpace.id, withSpace.space.id],
      [without.id, without.id],
    ] as const) {
      h.appCalls = [];
      expect((await remove(ada.auth, doc.id, id)).status).toBe(204);
      await settle();
      expect(
        h.appCalls.find((c) => c.url.endsWith(`/items/${doc.id}/source-changed`))?.body,
      ).toEqual({ app: 'livehuddle', itemId: about, sheetIds: [], calls: true });
    }
  });
});
