// Whole stories of spaces ending, over the real services (liveworkspace/docs/specs/003-accounts/ending-a-space.md): after
// each, whose every file and picture is, who can open it, and that none is missing.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sweepDeletedTeams } from '../../../index/src/deleted-teams';
import { storeDeletionCode } from '../../src/deletion-code.ts';
import { callOwnSpace } from '../../src/own-spaces/services.ts';
import { tellWaitingOwnSpaces } from '../../src/own-spaces/tell.ts';
import { ADA, BEA, ownSpaceStack, SPACE, type Stack, type Who } from './kit.ts';

let s: Stack;
beforeEach(async () => {
  vi.stubGlobal('fetch', async () => new Response(null, { status: 200 }));
  s = await ownSpaceStack();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

type Row = Record<string, unknown>;
const team = async (who: Who, name: string) =>
  String((await s.asks(who, 'POST', '/teams', { name, onItsOwn: true })).body['id']);
const ownOf = async (who: Who) =>
  ((await s.asks(who, 'GET', '/teams')).body as { own?: { id: string } | null }).own?.id ?? null;
const deletes = (who: Who, id: string, body: Row = {}) =>
  s.asks(who, 'DELETE', `/teams/${id}`, body);
const leaves = (who: Who, id: string) =>
  s.asks(who, 'DELETE', `/teams/${id}/members/${s.memberId(who, id)}`);
const cronsRun = async () => {
  for (let i = 0; i < 3; i++) {
    await tellWaitingOwnSpaces(s.db, callOwnSpace(s.accounts));
    await sweepDeletedTeams(s.idx.env, s.now());
    s.later(15 * 60_000);
  }
};
const bothConverted = async () => {
  s.jobOn();
  s.queue('convert', BEA);
  await s.converts();
};

/** Whose each file is and who opens it, for every file there is: one missing, or one too many, is a difference. */
const ends = async (files: Record<string, { owner: string; opens: Who[] }>) => {
  const found: Record<string, unknown> = {};
  for (const row of s.items()) {
    const id = row['id'] as string;
    const opens: Who[] = [];
    for (const who of ['ada', 'bea'] as const)
      if ((await s.reads(who, id)) === 200) opens.push(who);
    found[id] = { owner: row['owner_id'], opens };
  }
  expect(found).toEqual(files);
};

describe('a picture private to somebody else', () => {
  it('is still theirs after a second space it was moved through ends', async () => {
    s.picture('beas', BEA);
    await bothConverted();
    const hers = await s.makes('bea');
    await s.joins('bea', SPACE, 'ada', 'admin');
    // Bea's space goes, into Ada's.
    expect((await deletes('bea', `my_${BEA}`, { files: 'move', to: SPACE })).status).toBe(200);
    expect(s.images()).toEqual([{ id: 'beas', owner: `team:${SPACE}`, private_to: BEA }]);
    // Then Ada's goes, into one Bea isn't in.
    const works = await team('ada', 'Works');
    const adas = await s.makes('ada', { folderId: null });
    expect((await deletes('ada', SPACE, { files: 'move', to: works })).status).toBe(200);
    await cronsRun();
    expect(s.images()).toMatchObject([{ id: 'beas', private_to: BEA }]);
    expect(s.images()[0]!['owner']).not.toBe(`team:${works}`);
    await ends({
      [hers]: { owner: BEA, opens: ['bea'] },
      [adas]: { owner: ADA, opens: ['ada'] },
    });
  });
});

describe('a file kept in a browser and synced', () => {
  it('goes to a space of its person’s own though they have left theirs and their default is shared', async () => {
    await s.converts();
    const works = await team('ada', 'Works');
    await s.joins('bea', works, 'ada');
    await s.joins('bea', SPACE, 'ada', 'admin');
    const old = await s.token('ada');
    // The word of it is lost, so neither her token nor the index knows she has left.
    s.drop = (sent) => sent.path === 'own-space';
    expect((await leaves('ada', SPACE)).status).toBe(200);
    await s.asks('ada', 'PUT', '/default-space', { spaceId: works });
    const synced = await s.makes('ada', { synced: true }, old);
    const another = await s.makes('ada', { synced: true });
    s.drop = null;
    await cronsRun();
    const own = await ownOf('ada');
    expect(s.items().map((row) => row['team_id'])).toEqual([own, own]);
    await ends({
      [synced]: { owner: ADA, opens: ['ada'] },
      [another]: { owner: ADA, opens: ['ada'] },
    });
  });
});

describe('something aimed at a space they have just left', () => {
  it('never lands there, whatever makes it', async () => {
    await s.converts();
    const works = await team('ada', 'Works');
    const moved = await s.makes('ada', { teamId: works });
    await s.joins('bea', SPACE, 'ada', 'admin');
    const old = await s.token('ada');
    s.drop = (sent) => sent.path === 'own-space';
    expect((await leaves('ada', SPACE)).status).toBe(200);
    const made = [
      await s.makes('ada', { teamId: null }, old),
      await s.makes('ada', { folderId: null }, old),
      await s.makes('ada', {}, old),
    ];
    const folder = await s.opens(old, 'POST', '/folders', { name: 'Plans', teamId: null });
    expect(folder.body.folder.teamId).not.toBe(SPACE);
    expect((await s.opens(old, 'PATCH', `/items/${moved}`, { teamId: null })).status).toBe(200);
    s.drop = null;
    await cronsRun();
    await ends(
      Object.fromEntries(
        [moved, ...made].map((id) => [id, { owner: ADA, opens: ['ada'] as Who[] }]),
      ),
    );
  });
});

describe('a file somebody else made in a My Work', () => {
  const shared = async () => {
    const hers = await s.makes('ada');
    await s.asks('ada', 'POST', '/my-work/share', { accepted: true });
    await s.joins('bea', SPACE, 'ada', 'admin');
    const beas = await s.makes('bea', { teamId: SPACE });
    return { hers, beas };
  };

  for (const choice of ['delete', 'move'] as const)
    it(`goes home to them when its owner ends the space months after it converted (${choice})`, async () => {
      const { hers, beas } = await shared();
      await s.converts();
      const works = await team('ada', 'Works');
      // The event log keeps 30 days: by now it says nothing of who made either.
      s.idx.sql.exec('DELETE FROM events');
      const token = await s.token('ada');
      expect((await s.opens(token, 'GET', `/spaces/${SPACE}/ending`)).body).toEqual({
        mine: 1,
        others: 1,
        unknown: 0,
      });
      const body =
        choice === 'delete' ? { files: 'delete', count: 1 } : { files: 'move', to: works };
      expect((await deletes('ada', SPACE, body)).status).toBe(200);
      await cronsRun();
      await ends({
        [beas]: { owner: BEA, opens: ['bea'] },
        ...(choice === 'move' && { [hers]: { owner: ADA, opens: ['ada'] as Who[] } }),
      });
    });
});

describe('files moved into a My Work as it converts', () => {
  it('outlive the account it was made for, whose close converts it', async () => {
    await onlyAdaConverted();
    const hers = await s.makes('ada', { folderId: null });
    const his = await s.makes('bea');
    // Bea's close converts her My Work between the move's read of it and its write.
    const db = s.idx.env.INDEX_DB;
    const real = db.batch.bind(db);
    let closing = false;
    const spy = vi.spyOn(db, 'batch').mockImplementation(async (statements) => {
      const moves = s.idx.sql.prepare('SELECT 1 AS y FROM space_ends').get();
      if (moves && !closing) {
        closing = true;
        // Only as far as the conversion: the purge comes after the move is written.
        await callOwnSpace(s.accounts)('index', 'convert', {
          personId: BEA,
          ownSpaceId: `my_${BEA}`,
        });
      }
      return real(statements);
    });
    expect((await deletes('ada', SPACE, { files: 'move', to: `my_${BEA}` })).status).toBe(200);
    spy.mockRestore();
    expect(closing).toBe(true);
    await storeDeletionCode(s.db, BEA, '123456');
    expect((await s.asks('bea', 'POST', '/close', { code: '123456' })).status).toBe(200);
    await cronsRun();
    expect(s.items().map((row) => row['scope'])).toEqual([`t:my_${BEA}`, `t:my_${BEA}`]);
    await ends({
      [hers]: { owner: ADA, opens: ['ada'] },
      [his]: { owner: 'deleted', opens: ['ada'] },
    });
  });

  /** Ada's is converted; Bea's is a shared My Work still, with Ada in it. */
  const onlyAdaConverted = async () => {
    await s.converts();
    await s.asks('bea', 'POST', '/my-work/share', { accepted: true });
    await s.joins('ada', `my_${BEA}`, 'bea', 'admin');
  };
});

describe('Delete for Good pressed twice', () => {
  it('deletes what was agreed to, once', async () => {
    const before = await s.makes('ada');
    await s.converts();
    await team('ada', 'Works');
    await s.joins('bea', SPACE, 'ada');
    const beas = await s.makes('bea', { teamId: SPACE });
    // The second press is counted after the first and before the first's space has gone, and so is one with an old number.
    let pressed = false;
    const again: Promise<{ status: number }>[] = [];
    s.meanwhile = async (sent) => {
      if (sent.path !== 'teams-deleted' || pressed) return;
      pressed = true;
      const counts = (count: number) =>
        s.accounts.INDEX!.fetch('https://liveworkspace.app/api/index/internal/space-end', {
          method: 'POST',
          headers: { authorization: 'Bearer merge-key', 'content-type': 'application/json' },
          body: JSON.stringify({ spaceId: SPACE, personId: ADA, count }),
        });
      again.push(counts(1), counts(5));
      await Promise.all(again);
    };
    expect((await deletes('ada', SPACE, { files: 'delete', count: 1 })).status).toBe(200);
    expect((await Promise.all(again)).map((res) => res.status)).toEqual([200, 409]);
    s.meanwhile = null;
    await cronsRun();
    expect(s.items().some((row) => row['id'] === before)).toBe(false);
    await ends({ [beas]: { owner: BEA, opens: ['bea'] } });
    expect(s.idx.sql.prepare('SELECT * FROM space_end_lists').all()).toEqual([]);
  });

  it('by two tabs at once, is one deletion and one refusal', async () => {
    const before = await s.makes('ada');
    await s.converts();
    await team('ada', 'Works');
    const press = () => deletes('ada', SPACE, { files: 'delete', count: 1 });
    const answers = (await Promise.all([press(), press()])).map((answer) => answer.status);
    expect(answers.filter((status) => status === 200)).toHaveLength(1);
    await cronsRun();
    expect(before).toBeTruthy();
    await ends({});
  });
});
