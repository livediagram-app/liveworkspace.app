import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nodeSql } from './test-sqlite';
import { editKeyOf } from './outbox';
import {
  createImageGrants,
  editorsOfKeys,
  ensureImageGrantSchema,
  imageGrantSqlOf,
  type ImageGrantDeps,
} from './image-grants';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';

// Which images an item may serve: its owner's, an entitled person's (an editor since the last push, a joined
// teammate), and those it holds a grant for, in the item's own SQLite.

let exec: ReturnType<typeof nodeSql>;
let owners: Map<string, string>;
let members: Map<string, string[]>;
let deps: ImageGrantDeps & {
  lookupOwner: ReturnType<typeof vi.fn>;
  teamMembers: ReturnType<typeof vi.fn>;
};

beforeEach(() => {
  exec = nodeSql();
  ensureImageGrantSchema(exec);
  owners = new Map();
  members = new Map();
  deps = {
    lookupOwner: vi.fn(async (id: string) => owners.get(id) ?? null),
    // A guest is named by a hash at the media service; an account by its id.
    mediaOwnerOf: async (id: string) => (id.startsWith('guest-') ? `h:${id}` : id),
    teamMembers: vi.fn(async (team: string) => members.get(team) ?? []),
  };
});

const sql = () => imageGrantSqlOf(exec);
const granted = () =>
  (
    exec.exec('SELECT image_id FROM image_grants ORDER BY image_id').toArray() as {
      image_id: string;
    }[]
  ).map((r) => r.image_id);
const ada = { ownerId: 'user_ada', teamId: null };

describe('servableImageIds', () => {
  it("serves the owner's own images, and refuses anyone else's and unknown ids", async () => {
    owners.set('mine', 'user_ada').set('bobs', 'user_bob');
    const g = createImageGrants(deps);
    expect([...(await g.servableImageIds(sql(), ada, ['mine', 'bobs', 'nope'], []))]).toEqual([
      'mine',
    ]);
  });

  it('names a guest owner as the media service does', async () => {
    owners.set('g', 'h:guest-1');
    const g = createImageGrants(deps);
    const item = { ownerId: 'guest-1', teamId: null };
    expect([...(await g.servableImageIds(sql(), item, ['g'], []))]).toEqual(['g']);
  });

  it('serves the images of someone who wrote since the last push, read only when needed', async () => {
    owners.set('bobs', 'user_bob').set('mine', 'user_ada');
    const g = createImageGrants(deps);
    const keys = vi.fn(async () => ['user_bob@1']);
    expect([...(await g.servableImageIds(sql(), ada, ['mine'], keys))]).toEqual(['mine']);
    expect(keys).not.toHaveBeenCalled();
    expect([...(await g.servableImageIds(sql(), ada, ['bobs'], keys))]).toEqual(['bobs']);
  });

  it("serves a joined teammate's images, remembering the team for a while", async () => {
    owners.set('bobs', 'user_bob').set('cys', 'user_cy');
    members.set('t1', ['user_ada', 'user_bob']);
    let at = 0;
    const g = createImageGrants(deps, { now: () => at, teamTtlMs: 1_000 });
    const item = { ownerId: 'user_ada', teamId: 't1' };
    expect([...(await g.servableImageIds(sql(), item, ['bobs', 'cys'], []))]).toEqual(['bobs']);
    await g.servableImageIds(sql(), item, ['cys'], []);
    expect(deps.teamMembers).toHaveBeenCalledTimes(1);
    at = 2_000;
    await g.servableImageIds(sql(), item, ['cys'], []);
    expect(deps.teamMembers).toHaveBeenCalledTimes(2);
  });

  it('asks the service once per image, then answers from the item', async () => {
    owners.set('a', 'user_ada').set('b', 'user_ada');
    const g = createImageGrants(deps);
    await g.servableImageIds(sql(), ada, ['a', 'b', 'x'], []);
    await g.servableImageIds(sql(), ada, ['a', 'b', 'x'], []);
    expect(deps.lookupOwner).toHaveBeenCalledTimes(3);
  });

  it('asks again, for the item, before refusing a picture that may have followed it to its team', async () => {
    owners.set('p', 'user_bob').set('q', 'user_cy');
    const g = createImageGrants(deps);
    const db = { ...sql(), itemId: 'doc' };
    const item = { ownerId: 'user_ada', teamId: 't1' };
    expect((await g.servableImageIds(db, item, ['p', 'q'], [])).size).toBe(0);
    // Just asked: not asked twice.
    expect(deps.lookupOwner.mock.calls).toEqual([
      ['p', 'doc'],
      ['q', 'doc'],
    ]);
    owners.set('p', 'team:t1');
    expect([...(await g.servableImageIds(db, item, ['p', 'q'], []))]).toEqual(['p']);
    // Remembered as its team's from here on; the one still refused is asked about each time.
    deps.lookupOwner.mockClear();
    expect([...(await g.servableImageIds(db, item, ['p'], []))]).toEqual(['p']);
    expect(deps.lookupOwner).not.toHaveBeenCalled();
    // No answer is the same refusal.
    deps.lookupOwner.mockRejectedValueOnce(new Error('down'));
    expect((await g.servableImageIds(db, item, ['q'], [])).size).toBe(0);
  });

  it('answers 500 placed images within budget', async () => {
    const ids = Array.from({ length: 500 }, (_, i) => `img-${i}`);
    for (const id of ids) owners.set(id, 'user_bob');
    members.set('t1', ['user_bob']);
    const g = createImageGrants(deps);
    const item = { ownerId: 'user_ada', teamId: 't1' };
    const cold = cpuNowMs();
    expect((await g.servableImageIds(sql(), item, ids, [])).size).toBe(500);
    const coldMs = cpuNowMs() - cold;
    const warm = cpuNowMs();
    expect((await g.servableImageIds(sql(), item, ids, [])).size).toBe(500);
    const warmMs = cpuNowMs() - warm;
    expect(coldMs).toBeLessThan(cpuBudgetMs(2_000));
    expect(warmMs).toBeLessThan(cpuBudgetMs(100));
  });
});

describe('a team\'s pictures (media.md "Team galleries")', () => {
  const teamItem = { ownerId: 'user_ada', teamId: 't1' };

  it("serves a team's picture in that team's items, never in another team's or a person's", async () => {
    owners.set('t1pic', 'team:t1').set('t2pic', 'team:t2').set('odd', 'team:');
    const g = createImageGrants(deps);
    expect([...(await g.servableImageIds(sql(), teamItem, ['t1pic', 't2pic', 'odd'], []))]).toEqual(
      ['t1pic'],
    );
    expect([...(await g.servableImageIds(sql(), ada, ['t1pic'], []))]).toEqual([]);
    // Its own team's picture needs no grant on the push.
    expect(await g.grantPlaced(sql(), teamItem, ['t1pic'], ['user_bob@1'], 1)).toBe(0);
  });

  it("serves and grants another team's picture while an editor since the push is its member", async () => {
    owners.set('t2pic', 'team:t2');
    members.set('t2', ['user_bob']);
    const g = createImageGrants(deps);
    // Nobody wrote: not served, and the team is not read.
    expect([...(await g.servableImageIds(sql(), ada, ['t2pic'], []))]).toEqual([]);
    expect(deps.teamMembers).not.toHaveBeenCalled();
    // An outsider wrote: not served.
    expect([...(await g.servableImageIds(sql(), ada, ['t2pic'], ['user_cy@1']))]).toEqual([]);
    // A member wrote: served, and the push grants it.
    expect([...(await g.servableImageIds(sql(), ada, ['t2pic'], ['user_bob@1']))]).toEqual([
      't2pic',
    ]);
    expect(await g.grantPlaced(sql(), ada, ['t2pic'], ['user_bob@1'], 1)).toBe(1);
    expect([...(await g.servableImageIds(sql(), ada, ['t2pic'], []))]).toEqual(['t2pic']);
  });

  it("grants a member's claim on their team's picture, and nobody else's", async () => {
    owners.set('t2pic', 'team:t2').set('t3pic', 'team:t3');
    members.set('t2', ['user_bob']);
    const g = createImageGrants(deps);
    expect(await g.grantOwn(sql(), ['t2pic', 't3pic'], 'user_bob', 1)).toBe(1);
    expect(await g.grantOwn(sql(), ['t3pic'], 'user_cy', 1)).toBe(0);
    expect(granted()).toEqual(['t2pic']);
  });
});

// A person's own space has one gallery under two names, and its items name it or no team (media.md "A person's own
// space"): the room, the service and the index may each say it either way.
describe("a person's own space", () => {
  const space = 'my_user_ada';
  const old = { ownerId: 'user_ada', teamId: null };
  const named = { ownerId: 'user_ada', teamId: space };
  const beas = { ownerId: 'user_bea', teamId: space };

  it('serves its gallery’s pictures in its items, whichever way each names it', async () => {
    owners.set('hers', 'user_ada').set('new', `team:${space}`).set('other', 'team:my_user_cy');
    const ids = ['hers', 'new', 'other'];
    const g = createImageGrants(deps);
    for (const item of [old, named, beas]) {
      expect([...(await g.servableImageIds(sql(), item, ids, []))].sort()).toEqual(['hers', 'new']);
      expect(await g.grantPlaced(sql(), item, ids, [], 1)).toBe(0);
    }
    expect(granted()).toEqual([]);
  });

  it('goes on serving what a room remembers from before it was converted', async () => {
    owners.set('hers', 'user_ada');
    const g = createImageGrants(deps);
    await g.servableImageIds(sql(), old, ['hers'], []);
    owners.set('hers', `team:${space}`);
    deps.lookupOwner.mockClear();
    expect((await g.servableImageIds(sql(), named, ['hers'], [])).size).toBe(1);
    expect(deps.lookupOwner).not.toHaveBeenCalled();
  });

  it('serves its pictures in its person’s items elsewhere while they are in it', async () => {
    owners.set('new', `team:${space}`);
    members.set(space, ['user_ada', 'user_bea']);
    const away = { ownerId: 'user_ada', teamId: 't1' };
    let at = 0;
    const g = createImageGrants(deps, { now: () => at, teamTtlMs: 1_000 });
    expect((await g.servableImageIds(sql(), away, ['new'], [])).size).toBe(1);
    // In somebody else's, only while one of its people wrote.
    const cys = { ownerId: 'user_cy', teamId: null };
    expect((await g.servableImageIds(sql(), cys, ['new'], ['user_dee@1'])).size).toBe(0);
    expect((await g.servableImageIds(sql(), cys, ['new'], ['user_bea@1'])).size).toBe(1);
    members.set(space, ['user_bea']);
    at = 2_000;
    expect((await g.servableImageIds(sql(), away, ['new'], [])).size).toBe(0);
  });

  it('grants an item leaving it what it held from there, by either name', async () => {
    owners.set('hers', 'user_ada').set('new', `team:${space}`).set('cys', 'user_cy');
    const g = createImageGrants(deps);
    const next = { ownerId: 'user_bea', teamId: 't1' };
    expect(await g.grantLeaving(sql(), space, next, ['hers', 'new', 'cys'], 1)).toBe(2);
    expect(granted()).toEqual(['hers', 'new']);
  });

  it('asks accounts nothing of a guest’s', async () => {
    owners.set('bobs', 'user_bob');
    const g = createImageGrants(deps);
    const guests = { ownerId: 'guest-1', teamId: 'my_guest_1' };
    expect((await g.servableImageIds(sql(), guests, ['bobs'], [])).size).toBe(0);
    expect(deps.teamMembers).not.toHaveBeenCalled();
  });
});

describe('leaving a team (media.md "Team galleries")', () => {
  const home = { ownerId: 'user_ada', teamId: null };

  it("grants what it holds from that team's gallery, and nobody else's", async () => {
    owners
      .set('t1pic', 'team:t1')
      .set('t2pic', 'team:t2')
      .set('bobs', 'user_bob')
      .set('mine', 'user_ada');
    const g = createImageGrants(deps);
    const held = ['t1pic', 't2pic', 'bobs', 'mine', 'nope'];
    expect(await g.grantLeaving(sql(), 't1', home, held, 1)).toBe(1);
    expect(granted()).toEqual(['t1pic']);
    expect([...(await g.servableImageIds(sql(), home, held, []))].sort()).toEqual([
      'mine',
      't1pic',
    ]);
    // Again, and with nothing held: nothing more to do, and the granted one is not asked about.
    deps.lookupOwner.mockClear();
    expect(await g.grantLeaving(sql(), 't1', home, ['t1pic'], 2)).toBe(0);
    expect(await g.grantLeaving(sql(), 't1', home, [], 2)).toBe(0);
    expect(deps.lookupOwner).not.toHaveBeenCalled();
  });

  it("asks again about a person's picture that has since moved to the team's gallery", async () => {
    owners.set('moved', 'user_bob').set('own', 'user_ada');
    const g = createImageGrants(deps);
    await g.imageOwners(sql(), ['moved', 'own']);
    owners.set('moved', 'team:t1').set('own', 'team:t1');
    deps.lookupOwner.mockClear();
    // The next owner's own, as remembered, serves without a grant, so it is not asked about.
    expect(await g.grantLeaving(sql(), 't1', home, ['moved', 'own'], 1)).toBe(1);
    expect(deps.lookupOwner.mock.calls).toEqual([['moved', undefined]]);
    expect([...(await g.servableImageIds(sql(), home, ['moved', 'own'], []))].sort()).toEqual([
      'moved',
      'own',
    ]);
    // Left to someone else, it is asked about too.
    exec.exec('DELETE FROM image_grants');
    const admin = { ownerId: null, teamId: 't9' };
    expect(await g.grantLeaving(sql(), 't1', admin, ['own'], 1)).toBe(1);
  });

  it('grants nothing when the service cannot be asked', async () => {
    deps.lookupOwner.mockRejectedValue(new Error('unreached'));
    const g = createImageGrants(deps);
    await expect(g.grantLeaving(sql(), 't1', home, ['t1pic'], 1)).rejects.toThrow('unreached');
    expect(granted()).toEqual([]);
  });
});

describe('grants', () => {
  it("grants an editor's placed images and keeps serving them once the editor is gone", async () => {
    owners.set('bobs', 'user_bob');
    const g = createImageGrants(deps);
    expect(await g.grantPlaced(sql(), ada, ['bobs'], ['user_bob@1'], 1)).toBe(1);
    expect(granted()).toEqual(['bobs']);
    expect([...(await g.servableImageIds(sql(), ada, ['bobs'], []))]).toEqual(['bobs']);
  });

  it('grants nothing for an image its owner may not place here, nor the owner’s own', async () => {
    owners.set('mine', 'user_ada').set('pasted', 'user_mallory');
    const g = createImageGrants(deps);
    expect(await g.grantPlaced(sql(), ada, ['mine', 'pasted'], ['user_bob@1'], 1)).toBe(0);
    expect(granted()).toEqual([]);
  });

  it('grants outright, idempotently (a copy)', async () => {
    const g = createImageGrants(deps);
    await g.grant(sql(), ['a', 'b'], 1);
    await g.grant(sql(), ['a'], 2);
    expect(granted()).toEqual(['a', 'b']);
  });

  it("grants a claimant's own images only, named as the service names them (a Participant's claim)", async () => {
    owners.set('bobs', 'user_bob').set('guests', 'h:guest-1').set('adas', 'user_ada');
    const g = createImageGrants(deps);
    expect(await g.grantOwn(sql(), [], 'user_bob', 1)).toBe(0);
    expect(await g.grantOwn(sql(), ['bobs', 'adas', 'nope'], 'user_bob', 1)).toBe(1);
    expect(await g.grantOwn(sql(), ['guests'], 'guest-1', 1)).toBe(1);
    expect(granted()).toEqual(['bobs', 'guests']);
    // Kept once Bob's tie to the item ends: no edit key, no team.
    expect([...(await g.servableImageIds(sql(), ada, ['bobs', 'guests'], []))]).toEqual([
      'bobs',
      'guests',
    ]);
  });

  it('reads the people edit keys name', () => {
    expect(editorsOfKeys(['user_bob@1', 'a@b@2', '@3'])).toEqual(['user_bob', 'a@b']);
    // An agent's edit for its person names the person.
    expect(editorsOfKeys([editKeyOf('user_cy', 4, { name: 'Claude', via: 'mcp' })])).toEqual([
      'user_cy',
    ]);
  });
});
