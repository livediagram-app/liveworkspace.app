// One item an attempt (liveworkspace/docs/specs/004-index/send-to.md "Trying again"): a send whose answer was lost is
// tried again with the same attempt and gets the item the first try made, never a second; someone else's attempt, a
// changed ask or an item put away since gets another; and a caller that names no attempt gets a new item every time.
import { describe, expect, it } from 'vitest';
import { body, call, h, makeItem, person, settle, useHarness, type AppCall } from './test-support';

const APPS = ['livediagram', 'liveplanner', 'livedocuments', 'livedesign', 'livehuddle'] as const;
useHarness(
  Object.fromEntries(
    APPS.flatMap((app) => [
      [`INDEX_KEY_${app.toUpperCase()}`, `${app}-key`],
      [`APP_ORIGIN_${app.toUpperCase()}`, `https://${app}.app`],
    ]),
  ),
);

const ATTEMPT = '0d5f1f0e-7c1b-4a55-9b1e-1a2b3c4d5e6f';
const OTHER = '9a8b7c6d-1111-4222-8333-444455556666';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const appOf = (c: AppCall) => new URL(c.url).hostname.replace(/^www\.|\.app$/g, '');
const isMake = (c: AppCall) => /\/items\/(from-template|from-graph|plan-diagram)$/.test(c.url);
type Made = { newId?: string; owner: string; name: string };
const asked = () => h.appCalls.filter(isMake).map((c) => (c.body as Made).newId);

const rowsOf = (app: string) =>
  h.db.sql
    .prepare('SELECT id, title FROM items WHERE app = ? ORDER BY created_at, id')
    .all(app) as {
    id: string;
    title: string;
  }[];

// The apps' doors as they answer: an item made through the index's own create, under the id the index names; one there
// already is answered as it is. `lost`: the item is made, and its answer never arrives. `movedOn`: ids the app says
// hold something else.
function doors(auth: string) {
  const state = { lost: false, movedOn: new Set<string>() };
  h.appAnswer = async (c) => {
    const op = (c.body as { op?: string } | null)?.op;
    if (op === 'graph') return Response.json({ ok: true, graph: PLAN_GRAPH });
    if (!isMake(c)) return Response.json({ ok: true });
    const input = c.body as Made;
    if (input.newId && state.movedOn.has(input.newId)) return new Response(null, { status: 409 });
    const there = input.newId
      ? h.db.sql.prepare('SELECT id FROM items WHERE id = ?').get(input.newId)
      : undefined;
    const id = there
      ? input.newId!
      : (
          await makeItem(auth, {
            app: appOf(c),
            title: input.name,
            ...(input.newId ? { id: input.newId } : {}),
          })
        ).id;
    if (state.lost) return new Response(null, { status: 503 });
    return Response.json({ id, tabId: 'dt1' }, { status: 201 });
  };
  return state;
}

const PLAN_GRAPH = {
  title: 'Board',
  lanes: [{ id: 'c0', label: 'To Do' }],
  nodes: [
    { card: 'k1', label: '#1', lane: 'c0', done: false, critical: false, link: 'https://x.test/1' },
  ],
  edges: [],
  total: 1,
};
const GRAPH = { nodes: [{ id: 'a', label: 'Start' }], edges: [] };

async function world() {
  const ada = await person('user_ada');
  const ben = await person('user_ben');
  const source = await makeItem(ada.auth, { app: 'liveknowledge', title: 'Handbook' });
  h.appCalls = [];
  return { ada, ben, source };
}

const post = (auth: string, path: string, payload: unknown, headers?: Record<string, string>) =>
  call(path, { method: 'POST', auth, body: payload, ...(headers ? { headers } : {}) });

type Send = {
  what: string;
  app: string;
  ask: (auth: string, sourceId: string, attempt?: string, name?: string) => Promise<Response>;
};
const SENDS: Send[] = [
  {
    what: 'New Plan for a send',
    app: 'liveplanner',
    ask: (auth, _source, attempt, name = 'Mine') =>
      post(auth, '/plan-sends/plans', { name, ...(attempt ? { attempt } : {}) }),
  },
  {
    what: 'Send to Slide Deck',
    app: 'livedocuments',
    ask: (auth, sourceId, attempt, name = 'Mine') =>
      post(auth, '/document-sends/documents', {
        kind: 'slides',
        name,
        sourceId,
        ...(attempt ? { attempt } : {}),
      }),
  },
  {
    what: 'Send to a new diagram',
    app: 'livediagram',
    ask: (auth, sourceId, attempt, name = 'Mine') =>
      post(auth, '/diagram-sends/diagrams', {
        name,
        graph: GRAPH,
        source: { app: 'liveknowledge', itemId: sourceId, tabId: 't1', label: 'Intro' },
        ...(attempt ? { attempt } : {}),
      }),
  },
];

describe.each(SENDS)('$what, tried again', ({ app, ask }) => {
  it('gets the item a lost answer made, and makes no second', async () => {
    const { ada, source } = await world();
    const door = doors(ada.auth);
    door.lost = true;
    expect((await ask(ada.auth, source.id, ATTEMPT)).status).toBe(503);
    const [first] = rowsOf(app);
    expect(first!.id).toMatch(UUID);
    door.lost = false;
    const again = await ask(ada.auth, source.id, ATTEMPT);
    expect(again.status).toBe(201);
    expect((await body<{ item: { id: string } }>(again)).item.id).toBe(first!.id);
    expect(rowsOf(app)).toHaveLength(1);
  });

  it('makes a new one each time with no attempt, naming none to the app', async () => {
    const { ada, source } = await world();
    doors(ada.auth);
    await ask(ada.auth, source.id);
    await ask(ada.auth, source.id);
    expect(rowsOf(app)).toHaveLength(2);
    expect(asked()).toEqual([undefined, undefined]);
  });

  it('is another item for another attempt or a changed ask, and none for an attempt that does not read', async () => {
    const { ada, source } = await world();
    doors(ada.auth);
    await ask(ada.auth, source.id, ATTEMPT);
    await ask(ada.auth, source.id, OTHER);
    await ask(ada.auth, source.id, ATTEMPT, 'Renamed');
    expect(rowsOf(app)).toHaveLength(3);
    expect((await ask(ada.auth, source.id, 'no')).status).toBe(400);
    expect(rowsOf(app)).toHaveLength(3);
  });

  it('never hands back one in the Trash or begun anew', async () => {
    const { ada, source } = await world();
    const door = doors(ada.auth);
    await ask(ada.auth, source.id, ATTEMPT);
    const [first] = rowsOf(app);
    expect((await call(`/items/${first!.id}`, { method: 'DELETE', auth: ada.auth })).status).toBe(
      204,
    );
    const second = await body<{ item: { id: string } }>(await ask(ada.auth, source.id, ATTEMPT));
    expect(second.item.id).not.toBe(first!.id);
    door.movedOn.add(second.item.id);
    const third = await body<{ item: { id: string } }>(await ask(ada.auth, source.id, ATTEMPT));
    expect([first!.id, second.item.id]).not.toContain(third.item.id);
    expect(rowsOf(app)).toHaveLength(3);
  });
});

describe('an attempt', () => {
  it("is its person's own: the same id from someone else names another item", async () => {
    const { ada, ben, source } = await world();
    doors(ada.auth);
    await SENDS[0]!.ask(ada.auth, source.id, ATTEMPT);
    doors(ben.auth);
    expect((await SENDS[0]!.ask(ben.auth, source.id, ATTEMPT)).status).toBe(201);
    const [mine, theirs] = asked();
    expect(mine).toMatch(UUID);
    expect(theirs).not.toBe(mine);
  });

  it('makes a plain new item once every name is put away', async () => {
    const { ada, source } = await world();
    const door = doors(ada.auth);
    const real = h.appAnswer;
    h.appAnswer = (c) => {
      const id = (c.body as Made).newId;
      if (id) door.movedOn.add(id);
      return real!(c);
    };
    expect((await SENDS[0]!.ask(ada.auth, source.id, ATTEMPT)).status).toBe(201);
    expect(asked()).toHaveLength(5);
    expect(asked().at(-1)).toBeUndefined();
  });
});

describe('a new tab in a diagram there already is, tried again', () => {
  it('names the same tab each time, and none for a tab redrawn or with no attempt', async () => {
    const { ada, source } = await world();
    const diagram = await makeItem(ada.auth, { app: 'livediagram', title: 'Map' });
    h.appCalls = [];
    h.appAnswer = () => Response.json({ id: diagram.id, tabId: 'dt1' }, { status: 201 });
    const into = async (over: Record<string, unknown>, target: Record<string, unknown> = {}) => {
      const res = await post(ada.auth, '/diagram-sends/diagrams', {
        name: 'Mine',
        graph: GRAPH,
        source: { app: 'liveknowledge', itemId: source.id, tabId: 't1', label: 'Intro' },
        target: { itemId: diagram.id, ...target },
        ...over,
      });
      expect(res.status).toBe(201);
      return h.appCalls.at(-1)!.body as { newId?: string; newTabId?: string };
    };
    const first = await into({ attempt: ATTEMPT });
    expect(first.newTabId).toMatch(UUID);
    expect(first.newId).toBeUndefined();
    expect((await into({ attempt: ATTEMPT })).newTabId).toBe(first.newTabId);
    expect((await into({ attempt: OTHER })).newTabId).not.toBe(first.newTabId);
    expect((await into({ attempt: ATTEMPT }, { tabId: 'dt1' })).newTabId).toBeUndefined();
    expect((await into({})).newTabId).toBeUndefined();
  });
});

describe('View As Diagram, tried again', () => {
  it('gets the diagram a lost answer made', async () => {
    const { ada } = await world();
    const plan = await makeItem(ada.auth, { title: 'Launch' });
    const door = doors(ada.auth);
    const view = () =>
      post(ada.auth, `/items/${plan.id}/plan-views`, {
        board: 'b1',
        name: 'Launch diagram',
        attempt: ATTEMPT,
      });
    door.lost = true;
    expect((await view()).status).toBe(503);
    const [first] = rowsOf('livediagram');
    door.lost = false;
    const again = await view();
    expect(again.status).toBe(201);
    expect(await body(again)).toMatchObject({ diagram: { id: first!.id } });
    expect(rowsOf('livediagram')).toHaveLength(1);
  });
});

describe('a file made beside an item, tried again', () => {
  const grantFor = async (auth: string, id: string) =>
    (await body<{ grant: string }>(await post(auth, `/items/${id}/grant`, undefined))).grant;

  it('connects the file a lost answer made, the new tab naming the attempt', async () => {
    const { ada } = await world();
    const host = await makeItem(ada.auth, { app: 'livedocuments', title: 'Sync' });
    const grant = await grantFor(ada.auth, host.id);
    const door = doors(ada.auth);
    const make = () =>
      post(
        ada.auth,
        `/items/${host.id}/beside`,
        { offer: 'plan', tabId: 'tab-9' },
        { 'X-Index-Grant': grant },
      );
    door.lost = true;
    expect((await make()).status).toBe(503);
    door.lost = false;
    // Its answer lost on the way to the browser too: the same tab keeps one connection.
    expect((await make()).status).toBe(201);
    expect((await make()).status).toBe(201);
    const plans = rowsOf('liveplanner');
    expect(plans).toHaveLength(1);
    expect(h.db.sql.prepare('SELECT host_tab_id, target_item_id FROM connections').all()).toEqual([
      { host_tab_id: 'tab-9', target_item_id: plans[0]!.id },
    ]);
  });

  it("finds one already placed in the host's team", async () => {
    const ada = await person('user_ada', { teams: [{ id: 'team1' }] });
    const host = await makeItem(ada.auth, { title: 'Relaunch', teamId: 'team1' });
    const grant = await grantFor(ada.auth, host.id);
    doors(ada.auth);
    const make = async () =>
      (
        await post(
          ada.auth,
          `/items/${host.id}/beside`,
          { kind: 'slide-deck', tabId: 'tab-9' },
          { 'X-Index-Grant': grant },
        )
      ).status;
    expect([await make(), await make()]).toEqual([201, 201]);
    expect(h.db.sql.prepare("SELECT team_id FROM items WHERE app = 'livedocuments'").all()).toEqual(
      [{ team_id: 'team1' }],
    );
  });

  it('keeps a file an earlier try made when the connection is refused', async () => {
    const { ada } = await world();
    const host = await makeItem(ada.auth, { app: 'livedocuments', title: 'Sync' });
    const grant = await grantFor(ada.auth, host.id);
    const door = doors(ada.auth);
    const make = (level?: string) =>
      post(
        ada.auth,
        `/items/${host.id}/beside`,
        { offer: 'plan', tabId: 'tab-9', ...(level ? { level } : {}) },
        { 'X-Index-Grant': grant },
      );
    door.lost = true;
    await make();
    door.lost = false;
    h.db.sql.exec(
      `CREATE TRIGGER refuse BEFORE INSERT ON connections BEGIN SELECT RAISE(ABORT, 'refused'); END`,
    );
    await make().catch(() => undefined);
    await settle();
    expect(rowsOf('liveplanner')).toHaveLength(1);
  });
});

describe('a call started again', () => {
  const start = (auth: string, id: string) =>
    post(auth, `/items/${id}/calls`, { attempt: ATTEMPT });

  it('uses the Space a lost answer made, and two tries at once keep it', async () => {
    const { ada, source } = await world();
    const door = doors(ada.auth);
    door.lost = true;
    expect((await start(ada.auth, source.id)).status).toBe(503);
    const [space] = rowsOf('livehuddle');
    door.lost = false;
    const both = await Promise.all([start(ada.auth, source.id), start(ada.auth, source.id)]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 201]);
    await settle();
    expect(rowsOf('livehuddle')).toEqual([space]);
    expect(h.db.sql.prepare('SELECT space_id FROM item_calls').all()).toEqual([
      { space_id: space!.id },
    ]);
    expect(
      h.db.sql.prepare('SELECT item_id FROM share_links WHERE item_id = ?').all(space!.id),
    ).toHaveLength(1);
  });
});
