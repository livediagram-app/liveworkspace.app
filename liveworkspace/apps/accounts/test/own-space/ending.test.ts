// A person's own space deleted, left and taken from them, over the real services (liveworkspace/docs/specs/003-accounts/
// ending-a-space.md): where every file goes, who can open it after, and that a stop anywhere is carried on from.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sweepDeletedTeams } from '../../../index/src/deleted-teams';
import { ownerStandings } from '../../src/account-api/owners-gone.ts';
import { storeDeletionCode } from '../../src/deletion-code.ts';
import { callOwnSpace } from '../../src/own-spaces/services.ts';
import { tellWaitingOwnSpaces } from '../../src/own-spaces/tell.ts';
import { ADA, BEA, ownSpaceStack, PEOPLE, SPACE, type Stack, type Who } from './kit.ts';

let s: Stack;
beforeEach(async () => {
  // The apps hear of what is put away, and answer.
  vi.stubGlobal('fetch', async () => new Response(null, { status: 200 }));
  s = await ownSpaceStack();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

type Row = Record<string, unknown>;
const team = async (who: Who, name: string) => {
  const made = await s.asks(who, 'POST', '/teams', { name, onItsOwn: true });
  expect(made.status).toBe(201);
  return String(made.body['id']);
};
const spaces = async (who: Who) => (await s.asks(who, 'GET', '/teams')).body as Row;
const item = (id: string) =>
  s.idx.sql.prepare('SELECT * FROM items WHERE id = ?').get(id) as unknown as Row | undefined;
const folder = async (who: Who, teamId: string | null, name = 'Plans', parentId?: string) => {
  const made = await s.opens(await s.token(who), 'POST', '/folders', {
    name,
    teamId,
    ...(parentId ? { parentId } : {}),
  });
  expect(made.status).toBe(201);
  return made.body.folder.id as string;
};
const deletes = (who: Who, id: string, body: Row = {}) =>
  s.asks(who, 'DELETE', `/teams/${id}`, body);
const refusal = async (asked: ReturnType<Stack['asks']>) => {
  const { status, body } = await asked;
  return [status, (body as Row)['error']];
};
/** Both crons, as they run every 15 minutes. */
const cronsRun = async () => {
  for (let i = 0; i < 3; i++) {
    await tellWaitingOwnSpaces(s.db, callOwnSpace(s.accounts));
    await sweepDeletedTeams(s.idx.env, s.now());
    s.later(15 * 60_000);
  }
};
const tombstones = () =>
  (s.idx.sql.prepare('SELECT item_id AS id FROM purge_tombstones ORDER BY id').all() as Row[]).map(
    (row) => row['id'],
  );

/** Ada's own space, converted, with Bea in it and Works beside it: a file each in a folder, one in the Trash, one archived. */
async function furnished() {
  const before = await s.makes('ada');
  s.picture('pic');
  await s.converts();
  await s.joins('bea', SPACE, 'ada', 'admin');
  const works = await team('ada', 'Works');
  const outer = await folder('ada', null, 'Outer');
  const inner = await folder('ada', null, 'Inner', outer);
  const empty = await folder('ada', null, 'Empty');
  const filed = await s.makes('ada', { folderId: inner });
  const trashed = await s.makes('ada', { folderId: null });
  const archived = await s.makes('ada', { folderId: null });
  const token = await s.token('ada');
  expect((await s.opens(token, 'DELETE', `/items/${trashed}`)).status).toBe(204);
  expect((await s.opens(token, 'POST', `/items/${archived}/archive`)).status).toBe(200);
  const beas = await s.makes('bea', { teamId: SPACE, folderId: inner });
  return { works, before, outer, inner, empty, filed, trashed, archived, beas };
}
type Furnished = Awaited<ReturnType<typeof furnished>>;
const adas = (f: Furnished) => [f.before, f.filed, f.trashed, f.archived];

describe('someone deleting their own space', () => {
  it('is told how many files go, theirs and others’', async () => {
    const f = await furnished();
    const token = await s.token('ada');
    expect((await s.opens(token, 'GET', `/spaces/${SPACE}/ending`)).body).toEqual({
      mine: 4,
      others: 1,
      unknown: 0,
    });
    expect((await s.opens(await s.token('bea'), 'GET', `/spaces/${SPACE}/ending`)).body).toEqual({
      mine: 1,
      others: 4,
      unknown: 0,
    });
    expect((await s.opens(await s.token('bea'), 'GET', `/spaces/${f.works}/ending`)).status).toBe(
      404,
    );
  });

  it('moves the files they made, folders and all, and sends everyone else’s home', async () => {
    const f = await furnished();
    const old = await s.token('bea');
    expect(
      (await deletes('ada', SPACE, { files: 'move', to: f.works, defaultSpaceId: f.works })).status,
    ).toBe(200);
    for (const id of adas(f)) {
      expect(item(id), id).toMatchObject({ team_id: f.works, owner_id: ADA });
      // Whoever was in the old space no longer opens them, whatever their token says.
      expect((await s.opens(old, 'GET', `/items/${id}`)).status).toBe(404);
    }
    expect(item(f.filed)).toMatchObject({ scope: `t:${f.works}`, folder_id: f.inner });
    expect(item(f.trashed)?.['trashed_at']).not.toBeNull();
    expect(item(f.archived)).toMatchObject({ scope: `a:t:${f.works}` });
    const folders = s.idx.sql.prepare('SELECT id, scope, parent_id FROM folders ORDER BY id').all();
    expect(folders).toHaveLength(2);
    expect(folders).toEqual(
      expect.arrayContaining([
        { id: f.outer, scope: `t:${f.works}`, parent_id: null },
        { id: f.inner, scope: `t:${f.works}`, parent_id: f.outer },
      ]),
    );
    // Bea isn't converted: hers is in her My Work, at the top.
    expect(item(f.beas)).toMatchObject({ scope: `p:${BEA}`, owner_id: BEA, folder_id: null });
    expect(await s.reads('bea', f.beas)).toBe(200);
    expect(await s.reads('ada', f.beas)).toBe(404);
    // The picture of hers follows, still only for her to see.
    expect(s.images()).toEqual([{ id: 'pic', owner: `team:${f.works}`, private_to: ADA }]);
    expect(await spaces('ada')).toMatchObject({
      own: null,
      noOwn: true,
      defaultSpace: { id: f.works, ask: false },
      teams: [{ id: f.works }],
    });
    expect(tombstones()).toEqual([]);
    expect(s.idx.sql.prepare('SELECT * FROM space_ends').all()).toEqual([]);
    await cronsRun();
    expect(s.items()).toHaveLength(5);
    // Nothing made her another space of her own.
    expect(await spaces('ada')).toMatchObject({ own: null, noOwn: true });
  });

  it('deletes none that other people may have made until told how many', async () => {
    const f = await furnished();
    s.idx.sql.prepare(`UPDATE items SET made_by = 'unknown' WHERE id = ?`).run(f.before);
    for (const told of [{}, { unknown: 2 }]) {
      const { status, body } = await deletes('ada', SPACE, { files: 'delete', count: 4, ...told });
      expect([status, body]).toEqual([409, { error: 'files_changed', files: 4, unknown: 1 }]);
    }
    for (const unknown of [-1, 'one', 1.5])
      expect(
        (await deletes('ada', SPACE, { files: 'delete', count: 4, unknown })).body,
      ).toMatchObject({ error: 'files_choice_required' });
    expect(s.items()).toHaveLength(5);
    expect((await deletes('ada', SPACE, { files: 'delete', count: 4, unknown: 1 })).status).toBe(
      200,
    );
    expect(s.items().map((row) => row['id'])).toEqual([f.beas]);
  });

  it('deletes for good exactly the files they were told of, and nobody else’s', async () => {
    const f = await furnished();
    const wrong = await deletes('ada', SPACE, { files: 'delete', count: 3 });
    expect([wrong.status, wrong.body]).toEqual([
      409,
      { error: 'files_changed', files: 4, unknown: 0 },
    ]);
    expect(s.items()).toHaveLength(5);
    expect((await spaces('ada'))['own']).toMatchObject({ id: SPACE });
    const right = await deletes('ada', SPACE, { files: 'delete', count: 4 });
    expect(right.status).toBe(200);
    expect(s.items().map((row) => row['id'])).toEqual([f.beas]);
    expect(await s.reads('bea', f.beas)).toBe(200);
    expect(tombstones()).toEqual([...adas(f)].sort());
    // Not chosen in the dialog, so it is asked for when she next makes something.
    expect(await spaces('ada')).toMatchObject({
      noOwn: true,
      defaultSpace: { id: f.works, ask: true },
    });
    // Seen by nobody from now on, and gone with the space once the daily run finds nothing places it.
    expect(s.images()).toEqual([{ id: 'pic', owner: `team:${SPACE}`, private_to: 'deleted' }]);
  });

  it('never deletes a file that arrives after they were told: it goes home', async () => {
    const f = await furnished();
    let late = '';
    s.meanwhile = async (sent) => {
      if (sent.path !== 'teams-deleted' || late) return;
      late = 'late';
      s.idx.sql
        .prepare(
          `INSERT INTO items (id, app, kind, owner_id, team_id, scope, title, summary, created_at, updated_at)
           VALUES ('late', 'liveplanner', 'plan', ?, ?, ?, 'Late', '{}', 1, 1)`,
        )
        .run(ADA, SPACE, `t:${SPACE}`);
    };
    expect((await deletes('ada', SPACE, { files: 'delete', count: 4 })).status).toBe(200);
    const body = await spaces('ada');
    const own = (body['own'] as Row)['id'];
    expect(own).not.toBe(SPACE);
    expect(item('late')).toMatchObject({ team_id: own, owner_id: ADA });
    expect(await s.reads('ada', 'late')).toBe(200);
    expect(await s.reads('bea', 'late')).toBe(404);
    expect(item(f.before)).toBeUndefined();
  });

  it('asks for a choice, and for a space they are in', async () => {
    const f = await furnished();
    const beas = await team('bea', 'Bea’s');
    for (const [body, answer] of [
      [{}, [400, 'files_choice_required']],
      [{ files: 'trash' }, [400, 'files_choice_required']],
      [{ files: 'delete' }, [400, 'files_choice_required']],
      [{ files: 'delete', count: -1 }, [400, 'files_choice_required']],
      [{ files: 'move' }, [400, 'space_invalid']],
      [{ files: 'move', to: SPACE }, [400, 'space_invalid']],
      [{ files: 'move', to: beas }, [400, 'space_invalid']],
    ] as const)
      expect(await refusal(deletes('ada', SPACE, body)), JSON.stringify(body)).toEqual(answer);
    s.drop = (sent) => sent.path === 'space-end';
    expect(await refusal(deletes('ada', SPACE, { files: 'delete', count: 4 }))).toEqual([
      503,
      'files_unavailable',
    ]);
    expect(s.items()).toHaveLength(5);
    expect(await s.reads('ada', f.before)).toBe(200);
  });

  it('sends the files home when the space they picked is gone by then', async () => {
    const f = await furnished();
    const spare = await team('ada', 'Spare');
    s.drop = (sent) => sent.path === 'teams-deleted';
    expect((await deletes('ada', SPACE, { files: 'move', to: f.works })).status).toBe(200);
    expect((await deletes('ada', f.works)).status).toBe(200);
    s.drop = null;
    await cronsRun();
    const own = ((await spaces('ada'))['own'] as Row)['id'];
    expect(own).not.toBe(SPACE);
    for (const id of [f.before, f.filed, f.trashed])
      expect(item(id), id).toMatchObject({ team_id: own });
    expect(item(f.archived)).toMatchObject({ scope: `a:${ADA}` });
    expect((await spaces('ada'))['teams']).toMatchObject([{ id: spare }]);
  });

  it('is refused while it is being converted, with nothing changed', async () => {
    const file = await s.makes('ada');
    await team('ada', 'Works');
    expect(await refusal(deletes('ada', SPACE, { files: 'delete', count: 1 }))).toEqual([
      409,
      'my_work_not_shared',
    ]);
    await s.makesSpace();
    const mine = s.memberId('ada', SPACE);
    for (const asked of [
      deletes('ada', SPACE, { files: 'delete', count: 1 }),
      s.asks('ada', 'DELETE', `/teams/${SPACE}/members/${mine}`),
    ])
      expect(await refusal(asked)).toEqual([409, 'own_space_not_ready']);
    s.later(21 * 60_000);
    await s.run();
    expect(s.jobRow()).toMatchObject({ state: 'done' });
    // Put back, the old form is what everything reads again.
    s.queue('put_back');
    await s.run();
    expect(await refusal(deletes('ada', SPACE, { files: 'delete', count: 1 }))).toEqual([
      409,
      'own_space_not_ready',
    ]);
    expect(await s.reads('ada', file)).toBe(200);
  });

  it('is refused for a My Work never asked for, shared or not', async () => {
    await s.makes('ada');
    await s.asks('ada', 'POST', '/my-work/share', { accepted: true });
    await team('ada', 'Works');
    await s.joins('bea', SPACE, 'ada', 'admin');
    for (const who of ['ada', 'bea'] as const)
      expect(await refusal(deletes(who, SPACE))).toEqual([409, 'my_work_fixed']);
    expect(
      await refusal(s.asks('ada', 'DELETE', `/teams/${SPACE}/members/${s.memberId('ada', SPACE)}`)),
    ).toEqual([409, 'owner_of_my_work']);
  });

  it('stops being charged for', async () => {
    const f = await furnished();
    s.sent.length = 0;
    expect((await deletes('ada', SPACE, { files: 'move', to: f.works })).status).toBe(200);
    // Billing is told at once, asks, and cancels on this answer (subscription's gone-owners.ts).
    expect(s.sent.find((c) => c.path === 'owners-gone')?.body).toEqual({ owners: [`t:${SPACE}`] });
    expect(await ownerStandings(s.db, [`t:${SPACE}`, `t:${f.works}`])).toEqual({
      [`t:${SPACE}`]: 'gone',
      [`t:${f.works}`]: 'here',
    });
  });
});

describe('what only they see of their own space', () => {
  /** A file archived before spaces had an Archive is its owner's alone. */
  const alone = async () => {
    const id = await s.makes('ada', { folderId: null });
    s.idx.sql
      .prepare(`UPDATE items SET team_id = NULL, archived_at = 1, scope = ? WHERE id = ?`)
      .run(`a:${ADA}`, id);
    return id;
  };
  const opensAt = async (who: Who, id: string) => ({
    reads: await s.reads(who, id),
    listed: (
      (await s.opens(await s.token(who), 'GET', '/items?view=archived')).body.items as Row[]
    ).some((row) => row['id'] === id),
  });

  it('never goes to a space other people are in, and they still find, open and restore it', async () => {
    const f = await furnished();
    const hers = await alone();
    await s.joins('bea', f.works, 'ada', 'admin');
    expect((await deletes('ada', SPACE, { files: 'move', to: f.works })).status).toBe(200);
    expect(item(f.before)).toMatchObject({ team_id: f.works });
    expect(item(hers)).toMatchObject({ scope: `a:${ADA}`, owner_id: ADA });
    expect(await opensAt('bea', hers)).toEqual({ reads: 404, listed: false });
    expect(await opensAt('ada', hers)).toEqual({ reads: 200, listed: true });
    // A space of her own holds it: her archive has somewhere to be looked for, and it comes back there.
    const own = ((await spaces('ada'))['own'] as Row)['id'];
    expect(own).not.toBe(SPACE);
    const back = await s.opens(await s.token('ada'), 'PATCH', `/items/${hers}`, { folderId: null });
    expect(back.status).toBe(200);
    expect(item(hers)).toMatchObject({ team_id: own, scope: `t:${own}` });
    expect(await s.reads('bea', hers)).toBe(404);
  });

  it('goes with the rest when they are deleted for good, and is in the number', async () => {
    const f = await furnished();
    const hers = await alone();
    expect(
      (await s.opens(await s.token('ada'), 'GET', `/spaces/${SPACE}/ending`)).body,
    ).toMatchObject({ mine: 5 });
    expect((await deletes('ada', SPACE, { files: 'delete', count: 5 })).status).toBe(200);
    expect(item(hers)).toBeUndefined();
    expect(s.items().map((row) => row['id'])).toEqual([f.beas]);
  });

  it('has no empty space made for it on its way out, whichever word reaches the index first', async () => {
    await furnished();
    const hers = await alone();
    // The index hears that the space is no longer her own before it hears that it is going.
    s.sent.length = 0;
    s.drop = (sent) => sent.path === 'teams-deleted';
    expect((await deletes('ada', SPACE, { files: 'delete', count: 5 })).status).toBe(200);
    expect((await spaces('ada'))['noOwn']).toBe(true);
    expect(s.sent.find((c) => c.service === 'index' && c.path === 'own-space')?.body).toMatchObject(
      { op: 'convert', ending: true },
    );
    s.drop = null;
    await cronsRun();
    expect(item(hers)).toBeUndefined();
    expect((await spaces('ada'))['noOwn']).toBe(true);
  });

  it('has a space to be found in once a move is over, whichever word reaches the index first', async () => {
    const f = await furnished();
    const hers = await alone();
    s.drop = (sent) => sent.path === 'teams-deleted';
    expect((await deletes('ada', SPACE, { files: 'move', to: f.works })).status).toBe(200);
    s.drop = null;
    await cronsRun();
    expect((await spaces('ada'))['own']).not.toBeNull();
    expect(await opensAt('ada', hers)).toEqual({ reads: 200, listed: true });
  });

  it('is moved once: an ending the index’s cron finished is over for accounts too', async () => {
    const f = await furnished();
    s.drop = (sent) => sent.path === 'teams-deleted';
    expect((await deletes('ada', SPACE, { files: 'move', to: f.works })).status).toBe(200);
    s.drop = null;
    await cronsRun();
    expect(s.sql.prepare('SELECT done_at FROM space_end').all()).toEqual([
      { done_at: expect.any(Number) },
    ]);
    // Something turning up in the old space after that goes home, and nothing asks for the move again.
    const late = await s.makes('ada', { teamId: f.works });
    s.idx.sql
      .prepare('UPDATE items SET team_id = ?, scope = ? WHERE id = ?')
      .run(SPACE, `t:${SPACE}`, late);
    await cronsRun();
    const own = ((await spaces('ada'))['own'] as Row)['id'];
    expect(item(late)).toMatchObject({ team_id: own });
    s.sent.length = 0;
    await storeDeletionCode(s.db, ADA, '123456');
    expect((await s.asks('ada', 'POST', '/close', { code: '123456' })).status).toBe(200);
    expect(
      s.sent.filter(
        (c) =>
          (c.body['teamIds'] as string[] | undefined)?.includes(SPACE) &&
          c.path === 'teams-deleted',
      ),
    ).toEqual([]);
  });
});

describe('a stop at any step', () => {
  /** Fails the `at`-th write to the index's database after the deletion, once. */
  const breakAt = (at: number) => {
    const db = s.idx.env.INDEX_DB;
    const batch = db.batch.bind(db);
    let n = 0;
    const spy = vi.spyOn(db, 'batch').mockImplementation(async (statements) => {
      if (n++ === at) throw new Error('D1 is away');
      return batch(statements);
    });
    return () => {
      spy.mockRestore();
      return n > at;
    };
  };

  for (const choice of ['move', 'delete'] as const)
    it(`is carried on from, with nothing lost and nothing twice (${choice})`, async () => {
      let broke = true;
      for (let at = 0; broke; at++) {
        vi.restoreAllMocks();
        vi.useRealTimers();
        s = await ownSpaceStack();
        const f = await furnished();
        let mend = () => false;
        s.meanwhile = (sent) => {
          if (sent.path === 'teams-deleted') mend = breakAt(at);
        };
        const body =
          choice === 'move' ? { files: 'move', to: f.works } : { files: 'delete', count: 4 };
        expect((await deletes('ada', SPACE, body)).status).toBe(200);
        broke = mend();
        s.meanwhile = null;
        await cronsRun();
        expect(await s.reads('bea', f.beas), `step ${at}`).toBe(200);
        if (choice === 'move') {
          for (const id of adas(f))
            expect(item(id), `step ${at}`).toMatchObject({ team_id: f.works, owner_id: ADA });
          expect(item(f.filed)).toMatchObject({ folder_id: f.inner });
        } else {
          expect(s.items().map((row) => row['id'])).toEqual([f.beas]);
          expect(tombstones()).toEqual([...adas(f)].sort());
        }
        expect(s.idx.sql.prepare('SELECT * FROM space_ends').all()).toEqual([]);
        expect((await spaces('ada'))['noOwn']).toBe(true);
        expect(at).toBeLessThan(20);
      }
      // Every step builds the whole stack again, which a busy CI runner takes more than the usual 5 s over.
    }, 30_000);

  it('waits for media, and finishes once it answers', async () => {
    const f = await furnished();
    const media = s.idx.env.MEDIA;
    (s.idx.env as unknown as Row)['MEDIA'] = {
      fetch: async () => new Response(null, { status: 503 }),
    };
    expect((await deletes('ada', SPACE, { files: 'move', to: f.works })).status).toBe(200);
    expect(item(f.before)).toMatchObject({ team_id: f.works });
    expect(s.images()).toEqual([{ id: 'pic', owner: `team:${SPACE}`, private_to: ADA }]);
    (s.idx.env as unknown as Row)['MEDIA'] = media;
    await cronsRun();
    expect(s.images()).toEqual([{ id: 'pic', owner: `team:${f.works}`, private_to: ADA }]);
  });
});

describe('leaving their own space', () => {
  it('leaves their files to the people in it, and has none of their own after', async () => {
    const f = await furnished();
    const left = await s.asks(
      'ada',
      'DELETE',
      `/teams/${SPACE}/members/${s.memberId('ada', SPACE)}`,
      {
        defaultSpaceId: f.works,
      },
    );
    expect(left.status).toBe(200);
    expect(await spaces('ada')).toMatchObject({
      own: null,
      noOwn: true,
      defaultSpace: { id: f.works, ask: false },
    });
    expect(await s.reads('bea', f.before)).toBe(200);
    expect(await s.reads('ada', f.before)).toBe(404);
    // What she makes next is where she said, never in the space she left.
    expect(item(await s.makes('ada'))).toMatchObject({ team_id: f.works });
    // It is still an ordinary space made for somebody: in no organisation, and Bea's to delete.
    expect((await spaces('bea'))['teams']).toMatchObject([{ id: SPACE, role: 'admin' }]);
    expect((await deletes('bea', SPACE)).status).toBe(200);
    // Ada is due her files back, so she has a space of her own again, and her default is as she left it.
    const after = await spaces('ada');
    const own = (after['own'] as Row)['id'];
    expect(after['defaultSpace']).toEqual({ id: f.works, ask: false });
    expect(item(f.before)).toMatchObject({ team_id: own, owner_id: ADA });
    expect(await s.reads('ada', f.before)).toBe(200);
    expect(await s.reads('bea', f.before)).toBe(404);
  });

  it('is deleting it when nobody else is in it', async () => {
    await s.converts();
    await team('ada', 'Works');
    expect(
      await refusal(s.asks('ada', 'DELETE', `/teams/${SPACE}/members/${s.memberId('ada', SPACE)}`)),
    ).toEqual([409, 'delete_instead']);
  });

  it('keeps a file only they could see within their reach', async () => {
    const f = await furnished();
    s.idx.sql
      .prepare(`UPDATE items SET team_id = NULL, scope = ? WHERE id = ?`)
      .run(`a:${ADA}`, f.archived);
    await s.asks('ada', 'DELETE', `/teams/${SPACE}/members/${s.memberId('ada', SPACE)}`);
    expect((await spaces('ada'))['own']).not.toBeNull();
  });
});

describe('somebody else deleting it, or taking them out', () => {
  it('gives each their files, in a new space for whoever has none', async () => {
    const f = await furnished();
    await s.asks('ada', 'DELETE', `/teams/${f.works}`);
    const old = await s.token('ada');
    expect((await deletes('bea', SPACE)).status).toBe(200);
    const after = await spaces('ada');
    const own = (after['own'] as Row)['id'] as string;
    expect(own).not.toBe(SPACE);
    expect(after).toMatchObject({
      noOwn: false,
      teams: [],
      defaultSpace: { id: null, ask: false },
    });
    for (const id of [f.before, f.filed, f.trashed])
      expect(item(id)).toMatchObject({ team_id: own, owner_id: ADA });
    // With the token she had: by its id, and with nothing named.
    expect((await s.opens(old, 'GET', `/items/${f.before}`)).status).toBe(200);
    expect(item(await s.makes('ada', {}, old))).toMatchObject({ team_id: own });
    expect(item(await s.makes('ada', { teamId: own }, old))).toMatchObject({ team_id: own });
    expect(item(await s.makes('ada', { folderId: null }, old))).toMatchObject({ team_id: own });
  });

  it('asks someone taken out of their default space, where it can, and uses the longest-standing where it can’t', async () => {
    const f = await furnished();
    s.later(1000);
    await team('ada', 'Later');
    await s.asks('bea', 'DELETE', `/teams/${SPACE}/members/${s.memberId('ada', SPACE)}`);
    const token = await s.token('ada');
    const asked = await s.opens(token, 'POST', '/items', { app: 'liveplanner', ask: true });
    expect([asked.status, asked.body]).toEqual([409, { error: 'pick_default_space' }]);
    expect(item(await s.makes('ada'))).toMatchObject({ team_id: f.works });
    expect((await s.asks('ada', 'PUT', '/default-space', { spaceId: f.works })).body).toEqual({
      id: f.works,
      ask: false,
    });
    expect(item(await s.makes('ada', { ask: true }))).toMatchObject({ team_id: f.works });
  });

  it('keeps a new file to its maker while accounts can’t say, and hands it over after', async () => {
    const f = await furnished();
    await s.asks('ada', 'DELETE', `/teams/${SPACE}/members/${s.memberId('ada', SPACE)}`, {
      defaultSpaceId: f.works,
    });
    const token = await s.token('ada');
    const accounts = s.idx.env.ACCOUNTS!;
    const real = accounts.fetch.bind(accounts);
    const spy = vi
      .spyOn(accounts, 'fetch')
      .mockImplementation(async (input, init) =>
        String((input as Request).url ?? input).endsWith('/new-file-space')
          ? new Response(null, { status: 503 })
          : real(input as Request, init),
      );
    const made = await s.makes('ada', {}, token);
    spy.mockRestore();
    expect(item(made)?.['team_id']).not.toBe(f.works);
    await cronsRun();
    const own = ((await spaces('ada'))['own'] as Row)['id'];
    expect(item(made)).toMatchObject({ team_id: own });
    expect(await s.reads('ada', made)).toBe(200);
  });
});

describe('closing an account', () => {
  const close = async (who: Who) => {
    await storeDeletionCode(s.db, PEOPLE[who].id, '123456');
    return s.asks(who, 'POST', '/close', { code: '123456' });
  };

  it('waits for the files of a space deleted a moment ago', async () => {
    const f = await furnished();
    await s.joins('bea', f.works, 'ada');
    s.drop = (sent) => sent.path === 'teams-deleted';
    await deletes('ada', SPACE, { files: 'move', to: f.works });
    expect(await refusal(close('ada'))).toEqual([503, 'files_moving']);
    s.drop = null;
    expect((await close('ada')).status).toBe(200);
    // Works carries on with what she moved there, and Bea runs it.
    expect(await s.reads('bea', f.before)).toBe(200);
    expect((await spaces('bea'))['teams']).toMatchObject([{ id: f.works, role: 'admin' }]);
  });
});
