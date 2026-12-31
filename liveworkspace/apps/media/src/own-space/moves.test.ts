// Pictures follow their file to and from a person's own space (liveworkspace/docs/specs/006-media/media.md "Pictures
// follow their file"), settled before, during and after it is converted: the index's list of moves names it by no team
// from before, and by its id since, and a picture goes the same way whichever each side says.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { galleryKey } from '@liveworkspace/media';
import { sweepUnusedImages } from '../retention';
import { runMoves, walkPictures } from '../picture-moves/run';
import { sweepDeletedTeams } from '../library/deleted-teams';
import { ADA, BEA, OWN, ownWorld, SPACE, type OwnWorld } from './testing';

const TEAM = 'team:team_1';
let w: OwnWorld;
beforeEach(() => {
  w = ownWorld();
  w.members.add(`team_1/${ADA}`);
});

// Where each side is when the move is settled. The index's rows name the space once it is converted; the move it wrote
// may be from before.
const STAGES = {
  'before anything converts': async () => {},
  'media converted, the index not': async () => void (await w.own('convert')),
  'both converted': async () => {
    await w.own('convert');
    for (const [doc, held] of w.items) if (held.team === null) w.file(doc, SPACE, held.owner);
  },
  'both converted, the move written since': async () => {
    await w.own('convert');
    for (const [doc, held] of w.items) if (held.team === null) w.file(doc, SPACE, held.owner);
    for (const move of w.moves) if (move.from.team === null) move.from.team = SPACE;
  },
  'put back since': async () => {
    await w.own('convert');
    await w.own('put_back');
  },
};

describe.each(Object.entries(STAGES))('a move settled %s', (_name, reach) => {
  it('takes the picture only its file uses, and gives a copy of one used by a file left behind', async () => {
    w.file('doc', null, ADA);
    w.file('stays', null, ADA);
    const only = w.picture(ADA, ['doc']);
    const shared = w.picture(ADA, ['doc', 'stays']);
    w.move('doc', 'team_1', ADA);
    await reach();
    await runMoves(w.env);
    expect(w.row(only)).toMatchObject({ owner: TEAM, private_to: null });
    expect(galleryKey(w.owner(shared)!)).toBe(OWN);
    expect(await w.sees(ADA)).toEqual([shared]);
    expect(await w.owns(shared, 'doc')).toBe(TEAM);
    expect(await w.owns(shared, 'stays')).toBe(ADA);
    expect(await w.sees(TEAM, BEA)).toHaveLength(2);
    // Undone, by what each side says by then: the picture comes home, and the copy goes.
    const home = w.items.get('stays')!.team;
    w.move('doc', home, ADA);
    await runMoves(w.env);
    expect(galleryKey(w.owner(only)!)).toBe(OWN);
    expect(await w.owns(shared, 'doc')).toBe(ADA);
    expect(await w.sees(TEAM, BEA)).toEqual([]);
    expect(await w.sees(ADA)).toEqual([only, shared].sort());
  });

  it('gives a team its own copy of a picture of its member’s, and nothing of a stranger’s', async () => {
    w.file('doc', 'team_2', BEA);
    const p = w.picture(ADA, ['doc']);
    w.move('doc', 'team_1', BEA);
    await reach();
    await runMoves(w.env);
    expect(await w.sees(ADA)).toEqual([p]);
    expect(await w.sees(TEAM, BEA)).toHaveLength(1);
    w.move('doc', 'team_3', BEA);
    await runMoves(w.env);
    expect(await w.sees(ADA)).toEqual([p]);
  });
});

describe('a picture of a converted space', () => {
  it('goes while a run holds what it read before', async () => {
    w.file('doc', null, ADA);
    const p = w.picture(ADA, ['doc']);
    w.move('doc', 'team_1', ADA);
    // Converted between the run's reading the picture and its writing it.
    const env = w.env;
    const index = env.INDEX!;
    env.INDEX = {
      fetch: async (url: string, init: RequestInit) => {
        const answer = await index.fetch(url, init);
        if (url.endsWith('/item-teams')) await w.own('convert');
        return answer;
      },
    } as unknown as Fetcher;
    await runMoves(env);
    expect(w.row(p)).toMatchObject({ owner: TEAM, private_to: null });
  });

  it('leaves with its file when it was added since, as from a personal gallery', async () => {
    await w.own('convert');
    w.file('doc', SPACE, ADA);
    const { image } = await w.upload(OWN, BEA);
    w.sql.prepare("INSERT INTO refs VALUES ('livediagram.app', 'doc', ?)").run(image.id);
    w.sql.prepare('UPDATE images SET created_at = created_at - 1000').run();
    w.move('doc', 'team_1', ADA);
    await runMoves(w.env);
    expect(w.owner(image.id)).toBe(TEAM);
  });

  it('is found by the one-time walk, which takes nobody’s pictures into an own space', async () => {
    w.file('doc', 'team_1', ADA);
    w.file('hers', SPACE, ADA);
    const p = w.picture(ADA, ['doc']);
    const beas = w.picture(BEA, ['hers']);
    w.members.add(`${SPACE}/${BEA}`);
    await w.own('convert');
    await walkPictures(w.env);
    expect(w.owner(p)).toBe(TEAM);
    expect(w.owner(beas)).toBe(BEA);
  });

  it('never brings a picture into a guest’s space', async () => {
    w.file('doc', 'team_1', 'guest_1');
    const p = w.picture(TEAM, ['doc']);
    for (const team of [null, 'my_guest_1']) {
      w.move('doc', team, 'guest_1');
      await runMoves(w.env);
      expect(w.owner(p)).toBe(TEAM);
      expect(w.objects.size).toBe(1);
      w.file('doc', 'team_1', 'guest_1');
    }
  });
});

describe('closing an account', () => {
  const close = async () => (await w.app(`/owners/${ADA}`, {}, { method: 'DELETE' })).json();
  const save = (id: string, scope: string, scopeId: string, only: string | null) =>
    w.sql
      .prepare(
        `INSERT INTO library_items (id, scope, scope_id, private_to, title, width, height, kinds, elements, app, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'x', 1, 1, '[]', '[]', 'livediagram.app', 'x', 1, 1)`,
      )
      .run(id, scope, scopeId, only);
  const items = () =>
    (w.sql.prepare('SELECT id FROM library_items ORDER BY id').all() as { id: string }[]).map(
      (r) => r.id,
    );

  it('deletes all of it when it was never converted, or was put back', async () => {
    for (const steps of [[], ['point'], ['convert', 'put_back']]) {
      w.picture(ADA, ['doc']);
      w.picture(`left:${ADA}`, []);
      save(`i${steps.length}`, 'personal', ADA, null);
      for (const op of steps) await w.own(op);
      expect(await close()).toEqual({ deleted: 2 });
      expect(w.objects.size).toBe(0);
      expect(items()).toEqual([]);
      expect(w.sql.prepare('SELECT * FROM own_spaces').all()).toEqual([]);
    }
  });

  it('takes no picture from a space once converted, and only what she alone saw of its Library', async () => {
    const placed = w.picture(ADA, ['doc']);
    save('hers', 'personal', ADA, null);
    await w.own('convert');
    save('shared', 'team', SPACE, null);
    const late = w.picture(ADA, ['doc2']);
    const { image } = await w.upload(OWN, BEA);
    expect(await close()).toEqual({ deleted: 0 });
    expect(await close()).toEqual({ deleted: 0 });
    expect(items()).toEqual(['shared']);
    expect(await w.owns(placed, 'doc')).toBe(ADA);
    expect(await w.owns(late, 'doc2')).toBe(ADA);
    expect(await w.sees(OWN, BEA)).toEqual([image.id]);
    // What others add goes on being the space's.
    const more = await w.upload(OWN, BEA);
    expect(w.row(more.image.id)).toMatchObject({ owner: OWN, private_to: null });
  });

  it('gives up a closed space’s pictures by the daily runs, once nothing places them', async () => {
    const placed = w.picture(ADA, ['doc']);
    const unplaced = w.picture(ADA, []);
    await w.own('convert');
    const { image } = await w.upload(OWN, BEA);
    await close();
    w.sql.prepare('UPDATE images SET created_at = 1').run();
    w.env.ACCOUNTS = {
      fetch: async () => Response.json({ deleted: [SPACE] }),
    } as unknown as Fetcher;
    await sweepDeletedTeams(w.env);
    expect(w.row(image.id)).toBeUndefined();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    w.sql.exec("INSERT INTO ref_sync VALUES ('livediagram.app', 1), ('livedesign.app', 1)");
    await sweepUnusedImages(w.env, 100);
    expect(w.row(unplaced)).toBeUndefined();
    expect(w.row(placed)).toBeDefined();
    w.sql.exec('DELETE FROM refs');
    await sweepUnusedImages(w.env, 100);
    expect(w.objects.size).toBe(0);
  });

  it('leaves someone else’s own things in a space deleted without them', async () => {
    const p = w.picture(ADA, []);
    save('hers', 'personal', ADA, null);
    await w.own('convert');
    await w.own('point', 'team_new');
    w.sql.prepare('UPDATE images SET created_at = 1').run();
    w.env.ACCOUNTS = {
      fetch: async () => Response.json({ deleted: [SPACE] }),
    } as unknown as Fetcher;
    await sweepDeletedTeams(w.env);
    expect(await w.sees(ADA)).toEqual([p]);
    expect(items()).toEqual(['hers']);
  });
});
