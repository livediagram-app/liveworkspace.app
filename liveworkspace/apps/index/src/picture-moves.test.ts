// Pictures follow their file (liveworkspace/docs/specs/006-media/media.md "Pictures follow their file", Work Tracker
// 2140): the index's side. Which moves the media service reads, and when it is told to.
import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from './index';
import { FREQUENT_CRON } from './account-purge';
import { handleItemMoves, ITEM_MOVES_PAGE, tellPictures } from './picture-moves';
import { body, call, h, makeItem, person, settle, useHarness } from './test-support';

const told = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ more: false }));
useHarness({ INDEX_KEY_MEDIA: 'media-key', MEDIA: { fetch: told } as unknown as Fetcher });
afterEach(() => {
  told.mockReset().mockImplementation(async () => Response.json({ more: false }));
});

type Answer = {
  moves: {
    id: string;
    at: number;
    app: string;
    item: string;
    from: { team: string | null; owner: string | null };
  }[];
  next: { at: number; id: string };
  more: boolean;
};
const START = { at: 0, id: '' };
const ask = (after: unknown = START, key = 'media-key') =>
  call('/internal/item-moves', { method: 'POST', auth: key, body: { after } });
const moved = async () =>
  (await body<Answer>(await ask())).moves.map((m) => [m.item, m.from.team, m.from.owner]);
const move = (id: string, auth: string, teamId: string | null) =>
  call(`/items/${id}`, { method: 'PATCH', auth, body: { teamId } });

const TEAMS = { teams: [{ id: 'team_1' }, { id: 'team_2' }] };

describe('the moves the media service reads', () => {
  it('lists each move between spaces with the space it left, and no other change', async () => {
    const ada = await person('user_a', TEAMS);
    const item = await makeItem(ada.auth, { app: 'livediagram' });
    expect((await move(item.id, ada.auth, 'team_1')).status).toBe(200);
    expect((await move(item.id, ada.auth, 'team_2')).status).toBe(200);
    expect((await move(item.id, ada.auth, null)).status).toBe(200);
    await call(`/items/${item.id}`, { method: 'PATCH', auth: ada.auth, body: { title: 'New' } });
    expect(await moved()).toEqual([
      [item.id, null, 'user_a'],
      [item.id, 'team_1', 'user_a'],
      [item.id, 'team_2', 'user_a'],
    ]);
    await settle();
    expect(told).toHaveBeenCalledTimes(3);
    const [url, init] = told.mock.calls[0]!;
    expect(url).toBe('https://media/api/media/app/moves');
    expect(new Headers(init.headers).get('authorization')).toBe('Bearer media-key');
    expect(new Headers(init.headers).get('x-media-app')).toBe('index');
  });

  it('names whose My Work a file left when somebody else moved it', async () => {
    const owner = await person('user_a');
    const item = await makeItem(owner.auth, { app: 'livediagram' });
    const guest = await person('user_b', { teams: [{ id: 'my_user_a' }, { id: 'team_1' }] });
    expect((await move(item.id, guest.auth, 'team_1')).status).toBe(200);
    expect(await moved()).toEqual([[item.id, null, 'user_a']]);
  });

  it("tells of a folder's files in one call, and of a refused move not at all", async () => {
    const ada = await person('user_a', TEAMS);
    const folder = await body<{ folder: { id: string } }>(
      await call('/folders', { method: 'POST', auth: ada.auth, body: { name: 'Deck' } }),
    );
    const folderId = folder.folder.id;
    const a = await makeItem(ada.auth, { app: 'livediagram', folderId });
    const b = await makeItem(ada.auth, { app: 'livedocuments', folderId });
    const res = await call(`/folders/${folderId}`, {
      method: 'PATCH',
      auth: ada.auth,
      body: { teamId: 'team_1' },
    });
    expect(res.status).toBe(200);
    await settle();
    expect(told).toHaveBeenCalledTimes(1);
    expect((await moved()).map(([id]) => id).sort()).toEqual([a.id, b.id].sort());

    // Not a member of the space: nothing moves, nothing is told.
    const own = await makeItem(ada.auth);
    expect((await move(own.id, ada.auth, 'team_9')).status).toBe(403);
    await settle();
    expect(told).toHaveBeenCalledTimes(1);
    expect(await moved()).toHaveLength(2);
  });

  it('pages, and never passes a moment ago', async () => {
    const ada = await person('user_a', TEAMS);
    const item = await makeItem(ada.auth);
    const at = Date.now() - 10 * 60_000;
    const insert = h.db.sql.prepare(
      `INSERT INTO events (id, app, item_id, actor_id, type, title, detail, occurred_at)
       VALUES (?, 'liveplanner', ?, 'user_a', 'moved', 't', '{"fromTeamId":"team_1"}', ?)`,
    );
    for (let i = 0; i <= ITEM_MOVES_PAGE; i++)
      insert.run(`ev_${String(i).padStart(4, '0')}`, item.id, at);
    const first = await body<Answer>(await ask());
    expect(first.moves).toHaveLength(ITEM_MOVES_PAGE);
    expect(first).toMatchObject({ more: true, next: { at, id: 'ev_0099' } });
    const second = await body<Answer>(await ask(first.next));
    expect(second.moves.map((m) => m.id)).toEqual(['ev_0100']);
    expect(second.more).toBe(false);
    expect(second.next.at).toBeLessThanOrEqual(Date.now() - 60_000);
    // A reader ahead of that is never sent back.
    const ahead = { at: Date.now(), id: '' };
    expect((await body<Answer>(await ask(ahead))).next).toEqual(ahead);
  });

  it('refuses any other key, method or body', async () => {
    expect((await ask(START, 'wrong')).status).toBe(401);
    expect((await call('/internal/item-moves', { method: 'GET', auth: 'media-key' })).status).toBe(
      404,
    );
    for (const after of [undefined, {}, { at: 'x', id: '' }, { at: 1 }, { at: 1, id: 'a b' }])
      expect((await ask(after ?? null)).status).toBe(400);
    expect(
      (await handleItemMoves(new Request('https://x/', { method: 'POST' }), h.db.env)).status,
    ).toBe(401);
  });
});

describe('telling the media service', () => {
  it('calls again while it says there is more, and gives up on a failure', async () => {
    told
      .mockResolvedValueOnce(Response.json({ more: true }))
      .mockResolvedValueOnce(Response.json({ more: true }));
    await tellPictures(h.db.env);
    expect(told).toHaveBeenCalledTimes(3);
    told.mockResolvedValueOnce(new Response('no', { status: 503 }));
    await tellPictures(h.db.env);
    expect(told).toHaveBeenCalledTimes(4);
    told.mockRejectedValueOnce(new TypeError('down'));
    await expect(tellPictures(h.db.env)).resolves.toBeUndefined();
    told.mockImplementation(async () => Response.json({ more: true }));
    told.mockClear();
    await tellPictures(h.db.env);
    expect(told).toHaveBeenCalledTimes(20);
  });

  it('sends nothing without the binding or the key, and tries again every quarter hour', async () => {
    await tellPictures({ ...h.db.env, MEDIA: undefined });
    await tellPictures({ ...h.db.env, INDEX_KEY_MEDIA: ' ' });
    expect(told).not.toHaveBeenCalled();
    await worker.scheduled({ cron: FREQUENT_CRON } as ScheduledController, h.db.env);
    expect(told).toHaveBeenCalledTimes(1);
  });
});
