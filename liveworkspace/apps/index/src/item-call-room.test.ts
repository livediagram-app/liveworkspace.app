// The room behind a new Meeting (liveworkspace/docs/specs/004-index/item-calls.md "The room behind a new Meeting", Work
// Tracker 2073): the starter's room, Team Pod until they choose another; one Space for everyone, two presses at once
// included; a room that can't be made never stops the call or leaves a second Space; its Screen names the item and
// gives nobody access to it; and the Space goes to the Trash as any Space made by Call does.
import {
  CALL_ROOMS,
  ITEM_CALL_START_GRACE_MS,
  type ItemCallStart,
} from '@liveworkspace/index-client';
import { describe, expect, it } from 'vitest';
import { sweepMadeSpaces } from './item-call-sweep';
import { body, call, h, makeItem, person, settle, useHarness } from './test-support';

useHarness({ INDEX_KEY_LIVEHUDDLE: 'lh-key', APP_ORIGIN_LIVEHUDDLE: 'https://www.livehuddle.app' });

type Ask = { template: string; newId: string; owner: string; name: string; screen?: unknown };
type Person = Awaited<ReturnType<typeof person>>;

const asks = () =>
  h.appCalls.filter((c) => c.url.endsWith('/items/from-template')).map((c) => c.body as Ask);

// livehuddle's template door as it is: the Space made under the id asked for, or found there already.
async function makeSpace(people: readonly Person[], ask: Ask): Promise<Response> {
  const owner = people.find((p) => p.id === ask.owner)!;
  const res = await call('/items', {
    method: 'POST',
    auth: owner.auth,
    body: { id: ask.newId, app: 'livehuddle', title: ask.name },
  });
  expect([201, 409]).toContain(res.status);
  return Response.json({ id: ask.newId }, { status: 201 });
}

// `refuse`: what the door answers for a template instead, null to make it.
function door(
  people: readonly Person[],
  refuse: (ask: Ask) => Response | Promise<Response> | null = () => null,
) {
  h.appCalls = [];
  h.appAnswer = async (c) => {
    if (!c.url.endsWith('/items/from-template')) return new Response(null, { status: 200 });
    const ask = c.body as Ask;
    return (await refuse(ask)) ?? makeSpace(people, ask);
  };
}

const start = (auth: string, itemId: string, payload: unknown = { meeting: true }) =>
  call(`/items/${itemId}/calls`, { method: 'POST', auth, body: payload });

const spaces = () =>
  (h.db.sql.prepare("SELECT id FROM items WHERE app = 'livehuddle'").all() as { id: string }[]).map(
    (row) => row.id,
  );

const link = async (auth: string, itemId: string, level: string) =>
  (
    await body<{ link: { code: string } }>(
      await call(`/items/${itemId}/share`, { method: 'POST', auth, body: { level } }),
    )
  ).link.code;

async function world(app = 'livediagram') {
  const ada = await person('user_ada');
  const ben = await person('user_ben');
  const doc = await makeItem(ada.auth, { app, title: 'Retro' });
  door([ada, ben]);
  return { ada, ben, doc };
}

describe('the room behind a new Meeting', () => {
  it('is Team Pod for a starter who never chose, from an editor that names no room', async () => {
    const { ada, doc } = await world();
    const res = await start(ada.auth, doc.id);
    expect(res.status).toBe(201);
    expect(asks()).toEqual([
      {
        owner: 'user_ada',
        folderId: null,
        name: 'Retro Call',
        template: 'team-pod',
        opensAs: 'meeting',
        screen: { app: 'livediagram', itemId: doc.id, name: 'Retro' },
        newId: expect.any(String),
      },
    ]);
  });

  it.each(CALL_ROOMS.map((room) => room.kind))('is the room chosen: %s', async (room) => {
    const { ada, doc } = await world();
    expect((await start(ada.auth, doc.id, { meeting: true, room })).status).toBe(201);
    expect(asks().map((a) => a.template)).toEqual([room]);
  });

  it('is Team Pod for a stored room that has gone, or anything that is not one', async () => {
    const { ada } = await world();
    for (const room of ['war-room', '', 7, null, { kind: 'cafe' }]) {
      const doc = await makeItem(ada.auth, { app: 'livediagram', title: 'Retro' });
      h.appCalls = [];
      expect((await start(ada.auth, doc.id, { meeting: true, room })).status).toBe(201);
      expect(asks().map((a) => a.template)).toEqual(['team-pod']);
    }
  });

  it('is one Space for everyone: a second person joins it, whatever room they chose', async () => {
    const { ada, ben, doc } = await world();
    const code = await link(ada.auth, doc.id, 'view');
    await call(`/share/${code}`, { auth: ben.auth });
    const first = await body<ItemCallStart>(
      await start(ada.auth, doc.id, { meeting: true, room: 'cafe' }),
    );
    const second = await body<ItemCallStart>(
      await start(ben.auth, doc.id, { meeting: true, room: 'document-room' }),
    );
    expect(second).toMatchObject({ started: false, call: { spaceId: first.call.spaceId } });
    expect(second.call.link).toBe(first.call.link);
    expect(asks().map((a) => a.template)).toEqual(['cafe']);
  });

  it('is one Space when two people press at once, and the other’s is not left behind', async () => {
    const { ada, ben, doc } = await world();
    const code = await link(ada.auth, doc.id, 'view');
    await call(`/share/${code}`, { auth: ben.auth });
    const [one, two] = await Promise.all([
      start(ada.auth, doc.id).then((r) => body<ItemCallStart>(r)),
      start(ben.auth, doc.id).then((r) => body<ItemCallStart>(r)),
    ]);
    await settle();
    expect(one.call.spaceId).toBe(two.call.spaceId);
    expect(one.call.link).toBe(two.call.link);
    expect([one.started, two.started].sort()).toEqual([false, true]);
    expect(spaces()).toEqual([one.call.spaceId]);
  });
});

describe('a room that can’t be made', () => {
  const lost: [string, () => Response | Promise<Response>][] = [
    ['its template has gone (404)', () => Response.json({}, { status: 404 })],
    ['livehuddle is unwell (503)', () => Response.json({}, { status: 503 })],
    ['the door refuses the ask (400)', () => Response.json({}, { status: 400 })],
    ['its answer names nothing', () => new Response('hello', { status: 201 })],
    ['the request fails', () => Promise.reject(new DOMException('slow', 'TimeoutError'))],
  ];
  it.each(lost)('starts the call in the empty Space: %s', async (_why, answer) => {
    const { ada, ben, doc } = await world();
    door([ada, ben], (ask) => (ask.template === 'blank-session' ? null : answer()));
    const res = await start(ada.auth, doc.id, { meeting: true, room: 'rooftop-bar' });
    expect(res.status).toBe(201);
    const [room, empty] = asks();
    expect(room!.template).toBe('rooftop-bar');
    // The plainest ask, under the same id, still a Meeting.
    expect(empty).toEqual({
      owner: 'user_ada',
      folderId: null,
      name: 'Retro Call',
      template: 'blank-session',
      opensAs: 'meeting',
      newId: room!.newId,
    });
    expect((await body<ItemCallStart>(res)).call.spaceId).toBe(room!.newId);
  });

  it('leaves one Space when the first try was made after all and its answer was lost', async () => {
    const { ada, ben, doc } = await world();
    door([ada, ben], (ask) =>
      ask.template === 'blank-session'
        ? null
        : makeSpace([ada, ben], ask).then(() => {
            throw new DOMException('slow', 'TimeoutError');
          }),
    );
    const made = await body<ItemCallStart>(await start(ada.auth, doc.id));
    expect(asks()).toHaveLength(2);
    expect(spaces()).toEqual([made.call.spaceId]);
  });

  it('asks once for the empty Space, and answers 503 when even that can’t be made', async () => {
    const { ada, ben, doc } = await world();
    door([ada, ben], () => Response.json({}, { status: 503 }));
    const blank = { meeting: true, room: 'blank-session' };
    expect((await start(ada.auth, doc.id, blank)).status).toBe(503);
    expect(asks()).toHaveLength(1);
    h.appCalls = [];
    expect((await start(ada.auth, doc.id)).status).toBe(503);
    expect(asks().map((a) => a.template)).toEqual(['team-pod', 'blank-session']);
  });

  it('finds the same Space when the press is tried again, its room changed meanwhile or not', async () => {
    const { ada, ben, doc } = await world();
    door([ada, ben]);
    const attempt = '3f0c5a2e-0000-4000-8000-000000000001';
    await start(ada.auth, doc.id, { meeting: true, room: 'cafe', attempt });
    h.db.sql.prepare('DELETE FROM item_calls').run();
    await start(ada.auth, doc.id, { meeting: true, room: 'document-room', attempt });
    const [first, again] = asks();
    expect(again!.newId).toBe(first!.newId);
    expect(spaces()).toHaveLength(1);
  });
});

describe('the item on the room’s Screen', () => {
  // The Screen holds a link and a name. What each person sees through it is the index's answer for them.
  it('gives nobody access they lack: none, a Viewer and a guest', async () => {
    const { ada, ben, doc } = await world();
    const cat = await person('user_cat');
    const guest = await person('guest_gus', { guest: true });
    const made = await body<ItemCallStart>(
      await start(ada.auth, doc.id, { meeting: true, room: 'document-room' }),
    );
    expect(asks()[0]!.screen).toEqual({ app: 'livediagram', itemId: doc.id, name: 'Retro' });
    const callCode = new URL(made.call.link).searchParams.get('s')!;
    // Everyone is in the room through the call's link.
    for (const p of [ben, cat, guest]) {
      const opened = await call(`/share/${callCode}`, { auth: p.auth });
      expect((await body<{ item: { access: string } }>(opened)).item.access).toBe('participate');
    }
    // Cat has nothing on the diagram, and the call's link is no way to it.
    const shareCode = { 'X-Share-Code': callCode };
    expect((await call(`/items/${doc.id}`, { auth: cat.auth })).status).toBe(404);
    expect((await call(`/items/${doc.id}`, { auth: cat.auth, headers: shareCode })).status).toBe(
      404,
    );
    // Nor has the guest, until they hold a link of the diagram's own.
    expect((await call(`/items/${doc.id}`, { auth: guest.auth, headers: shareCode })).status).toBe(
      404,
    );
    const viewCode = await link(ada.auth, doc.id, 'view');
    const access = async (auth: string) => {
      const res = await call(`/items/${doc.id}`, {
        auth,
        headers: { 'X-Share-Code': viewCode },
      });
      return (await body<{ item: { access: string } }>(res)).item.access;
    };
    // Ben, a Viewer, and the guest with the diagram's view link see it at view, no more.
    expect(await access(ben.auth)).toBe('view');
    expect(await access(guest.auth)).toBe('view');
  });

  // A site has no live frame: a Screen can't show one, and the door refuses an ask that names it.
  it('is left off for a site, whose call has the room all the same', async () => {
    const { ada, doc } = await world('livesites');
    expect((await start(ada.auth, doc.id, { meeting: true, room: 'document-room' })).status).toBe(
      201,
    );
    expect(asks()[0]).not.toHaveProperty('screen');
    const other = await makeItem(ada.auth, { app: 'livesites', title: 'Shop' });
    h.appCalls = [];
    h.appAnswer = (c) => makeSpaceUnnamed(ada, c.url);
    expect((await start(ada.auth, other.id, {})).status).toBe(201);
    expect(asks()[0]).toMatchObject({ template: 'document-room' });
    expect(asks()[0]).not.toHaveProperty('screen');
  });
});

// A New Space from an editor that names no attempt: the door mints the id.
async function makeSpaceUnnamed(owner: Person, url: string): Promise<Response> {
  if (!url.endsWith('/items/from-template')) return new Response(null, { status: 200 });
  const space = await makeItem(owner.auth, { app: 'livehuddle', title: 'Shop Call' });
  return Response.json({ id: space.id }, { status: 201 });
}

describe('when the call ends', () => {
  const people = (spaceId: string, count: number) =>
    call(`/app/items/${spaceId}/call-people`, {
      method: 'PUT',
      auth: 'lh-key',
      headers: { 'X-Index-App': 'livehuddle' },
      body: { people: count, names: count ? ['Ada'] : [] },
    });
  const trashed = (id: string) =>
    (
      h.db.sql.prepare('SELECT trashed_at FROM items WHERE id = ?').get(id) as {
        trashed_at: unknown;
      }
    ).trashed_at !== null;
  const past = () => Date.now() + ITEM_CALL_START_GRACE_MS + 1_000;

  it.each(['team-pod', 'blank-session'])(
    'the Space goes to the Trash, furnished or not: %s',
    async (room) => {
      const { ada, doc } = await world();
      const { call: made } = await body<ItemCallStart>(
        await start(ada.auth, doc.id, { meeting: true, room }),
      );
      await people(made.spaceId!, 1);
      expect(await sweepMadeSpaces(h.db.env, past())).toBe(0);
      await people(made.spaceId!, 0);
      expect(await sweepMadeSpaces(h.db.env, past())).toBe(1);
      expect(trashed(made.spaceId!)).toBe(true);
    },
  );

  it('a Calls Space is neither refurnished nor deleted, whatever room is chosen', async () => {
    const { ada, doc } = await world();
    const mine = await makeItem(ada.auth, { app: 'livehuddle', title: 'Studio' });
    h.appCalls = [];
    const { call: made } = await body<ItemCallStart>(
      await start(ada.auth, doc.id, { space: mine.id, room: 'cafe' }),
    );
    expect(made.spaceId).toBe(mine.id);
    expect(asks()).toEqual([]);
    await people(mine.id, 1);
    await people(mine.id, 0);
    expect(await sweepMadeSpaces(h.db.env, past())).toBe(0);
    expect(trashed(mine.id)).toBe(false);
  });
});
