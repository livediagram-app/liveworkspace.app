// Pictures follow their file (liveworkspace/docs/specs/006-media/media.md "Pictures follow their file", Work Tracker
// 2140), through the Worker: the index's call, then what each file reads and each gallery holds.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../index';
import { ownerTotals } from '../images';
import { galleryNamed } from '../own-space/gallery';
import { sweepUnusedImages } from '../retention';
import { dropLeft, LEFT_KEEP_MS } from './place';
import { runMoves } from './run';
import { world, type World } from './testing';

const BASE = 'https://liveworkspace.app/api/media/app';
const MINE = 'user_a';
const TEAM = 'team:team_1';

let w: World;
const totals = async (owner: string) => ownerTotals(w.env, await galleryNamed(w.env, owner));
beforeEach(() => {
  w = world();
  w.members.add('team_1/user_a');
});

const kick = (key = 'index-media-key') =>
  worker.fetch(
    new Request(`${BASE}/moves`, {
      method: 'POST',
      headers: { 'X-Media-App': 'index', Authorization: `Bearer ${key}` },
    }),
    w.env,
  );
const app = (path: string, init: RequestInit = {}) =>
  worker.fetch(
    new Request(`${BASE}${path}`, {
      ...init,
      headers: { 'X-Media-App': 'livediagram.app', Authorization: 'Bearer ld-key' },
    }),
    w.env,
  );
// The picture a document shows where its content names `id`: its bytes' own words, and whose it is.
const shown = async (id: string, document: string) => {
  const res = await app(`/images/${id}/bytes?document=${document}`);
  return res.ok ? { bytes: await res.text(), owner: res.headers.get('X-Media-Owner') } : null;
};
const report = (document: string, images: string[]) =>
  app('/refs', {
    method: 'POST',
    body: JSON.stringify({ documents: [{ document, images }] }),
  });
const remove = (id: string, owner: string) =>
  app(`/images/${id}?owner=${encodeURIComponent(owner)}`, { method: 'DELETE' });

describe('a file moved from My Work into a space', () => {
  it('takes the picture only it uses, by the same id, and the storage with it', async () => {
    w.file('doc', null);
    const p = w.picture(MINE, ['doc']);
    w.move('doc', 'team_1');
    expect(await (await kick()).json()).toEqual({ more: false });
    expect(w.gallery(MINE)).toEqual([]);
    expect(w.gallery(TEAM)).toEqual([p]);
    expect(await shown(p, 'doc')).toEqual({ bytes: p, owner: TEAM });
    expect(await totals(MINE)).toEqual({ count: 0, bytes: 0 });
    expect(await totals(TEAM)).toEqual({ count: 1, bytes: 10 });
  });

  it('copies a picture a file left behind uses too, and deleting either breaks neither', async () => {
    w.file('doc', null);
    w.file('stays', null);
    const p = w.picture(MINE, ['doc', 'stays']);
    w.move('doc', 'team_1');
    await kick();
    expect(w.gallery(MINE)).toEqual([p]);
    const [copy] = w.gallery(TEAM);
    expect(copy).not.toBe(p);
    expect(w.holds('doc')).toEqual([copy]);
    expect(w.holds('stays')).toEqual([p]);
    // Its content still names the old id, everywhere it is kept.
    expect(await shown(p, 'doc')).toEqual({ bytes: p, owner: TEAM });
    expect(await shown(p, 'stays')).toEqual({ bytes: p, owner: MINE });
    expect(await totals(TEAM)).toEqual({ count: 1, bytes: 10 });

    await remove(p, MINE);
    expect(await shown(p, 'doc')).toEqual({ bytes: p, owner: TEAM });
    expect(await shown(p, 'stays')).toBeNull();
  });

  it("keeps the files left behind when the space's admin deletes its copy", async () => {
    w.file('doc', null);
    w.file('stays', null);
    const p = w.picture(MINE, ['doc', 'stays']);
    w.move('doc', 'team_1');
    await kick();
    await remove(w.gallery(TEAM)[0]!, TEAM);
    expect(await shown(p, 'stays')).toEqual({ bytes: p, owner: MINE });
  });

  it('reads what the file reports from then on as its own copy', async () => {
    w.file('doc', null);
    w.file('stays', null);
    const p = w.picture(MINE, ['doc', 'stays']);
    w.move('doc', 'team_1');
    await kick();
    const [copy] = w.gallery(TEAM);
    // Taken off, then back by Undo: the content names the old id throughout.
    await report('doc', []);
    expect(w.holds('doc')).toEqual([]);
    await report('doc', [p]);
    expect(w.holds('doc')).toEqual([copy]);
    // What a copy of the file must name instead.
    const held = await app('/held', {
      method: 'POST',
      body: JSON.stringify({ document: 'doc', images: [p, 'other'] }),
    });
    expect(await held.json()).toEqual({ held: { [p]: copy } });
    for (const body of [{ images: [p] }, { document: 'doc' }, { document: 'doc', images: [1] }])
      expect((await app('/held', { method: 'POST', body: JSON.stringify(body) })).status).toBe(400);
  });

  it("uses the space's own picture when it has the same one, and leaves no second", async () => {
    w.file('doc', null);
    w.file('theirs', 'team_1');
    const p = w.picture(MINE, ['doc'], 'same');
    const q = w.picture(TEAM, ['theirs'], 'same');
    w.move('doc', 'team_1');
    await kick();
    expect(w.gallery(TEAM)).toEqual([q]);
    expect(w.gallery(MINE)).toEqual([]);
    expect(w.objects.size).toBe(2);
    expect(await shown(p, 'doc')).toEqual({ bytes: q, owner: TEAM });
  });

  it('moves or copies a picture several moved files share once', async () => {
    for (const d of ['a', 'b', 'stays']) w.file(d, null);
    const only = w.picture(MINE, ['a', 'b']);
    const shared = w.picture(MINE, ['a', 'b', 'stays']);
    w.move('a', 'team_1');
    w.move('b', 'team_1');
    await kick();
    expect(w.gallery(TEAM)).toHaveLength(2);
    expect(w.owner(only)).toBe(TEAM);
    expect(w.owner(shared)).toBe(MINE);
    expect(w.holds('a')).toEqual(w.holds('b'));
  });

  it('settles the same whether files that share a picture come one at a time', async () => {
    w.file('a', null);
    w.file('b', null);
    const p = w.picture(MINE, ['a', 'b']);
    w.move('a', 'team_1');
    await kick();
    expect(w.gallery(MINE)).toEqual([p]);
    w.move('b', 'team_1');
    await kick();
    expect(w.gallery(MINE)).toEqual([]);
    expect(w.gallery(TEAM)).toHaveLength(1);
    expect(w.holds('a')).toEqual(w.holds('b'));
    expect((await shown(p, 'b'))?.owner).toBe(TEAM);
  });

  it('leaves a Library item, a liveplanner plan and an unconfirmed copy their picture', async () => {
    w.file('doc', null);
    w.file('plan', 'team_1');
    const saved = w.picture(MINE, ['doc', ['library', 'lib_1']]);
    const planned = w.picture(MINE, ['doc', ['liveplanner.app', 'plan']]);
    const pending = w.picture(MINE, ['doc']);
    w.sql
      .prepare('INSERT INTO pending_refs VALUES (?, ?, ?, ?)')
      .run('liveplanner.app', 'plan_2', pending, 1);
    w.move('doc', 'team_1');
    await kick();
    expect(w.gallery(MINE)).toEqual([saved, planned, pending]);
    expect(w.gallery(TEAM)).toHaveLength(3);
  });

  it("never follows a liveplanner plan's own move", async () => {
    w.file('plan', null);
    const p = w.picture(MINE, [['liveplanner.app', 'plan']]);
    w.move('plan', 'team_1');
    w.moves[0]!.app = 'liveplanner';
    await kick();
    expect(w.owner(p)).toBe(MINE);
    expect(w.calls.teams).toBe(0);
  });

  it('goes past a full space rather than lose a picture', async () => {
    w.env.IMAGE_MAX_BYTES_PER_OWNER = '5';
    w.file('doc', null);
    w.file('stays', null);
    w.picture(MINE, ['doc']);
    w.picture(MINE, ['doc', 'stays']);
    w.move('doc', 'team_1');
    await kick();
    expect(w.gallery(TEAM)).toHaveLength(2);
  });
});

describe('whose picture may be given to a space', () => {
  it("copies a member's picture and leaves anyone else's where it is", async () => {
    w.members.add('team_1/user_b');
    w.file('doc', null);
    const member = w.picture('user_b', ['doc']);
    const outsider = w.picture('user_c', ['doc']);
    const guest = w.picture('guest:abc', ['doc']);
    w.move('doc', 'team_1');
    await kick();
    expect(w.owner(member)).toBe('user_b');
    expect(w.gallery(TEAM)).toHaveLength(1);
    expect((await shown(member, 'doc'))?.owner).toBe(TEAM);
    expect(w.owner(outsider)).toBe('user_c');
    expect(w.owner(guest)).toBe('guest:abc');
    expect((await shown(outsider, 'doc'))?.owner).toBe('user_c');
  });

  it('gives a space no picture added to the old gallery after the move', async () => {
    w.members.clear();
    w.file('doc', null);
    w.move('doc', 'team_1');
    w.moves[0]!.at -= 10_000;
    const later = w.picture(MINE, ['doc']);
    await kick();
    expect(w.owner(later)).toBe(MINE);
    expect(w.gallery(TEAM)).toEqual([]);
  });

  it('answers only the index, by the key the two share', async () => {
    expect((await kick('wrong')).status).toBe(401);
    expect((await app('/moves', { method: 'POST' })).status).toBe(404);
    expect(
      (await worker.fetch(new Request(`${BASE}/moves`, { method: 'POST' }), w.env)).status,
    ).toBe(401);
  });
});

describe('a file moved on, or back', () => {
  it('puts everything back when the move is undone', async () => {
    w.file('doc', null);
    w.file('stays', null);
    const only = w.picture(MINE, ['doc']);
    const shared = w.picture(MINE, ['doc', 'stays']);
    w.move('doc', 'team_1');
    await kick();
    w.move('doc', null);
    await kick();
    expect(w.gallery(TEAM)).toEqual([]);
    expect(w.gallery(MINE)).toEqual([only, shared]);
    expect(w.holds('doc')).toEqual([only, shared]);
    for (const p of [only, shared])
      expect(await shown(p, 'doc')).toEqual({ bytes: p, owner: MINE });
    expect(await totals(TEAM)).toEqual({ count: 0, bytes: 0 });
  });

  it("brings the original back, and takes nothing of the space's, after one it already had", async () => {
    w.file('doc', null);
    const p = w.picture(MINE, ['doc'], 'same');
    const q = w.picture(TEAM, [], 'same');
    w.move('doc', 'team_1');
    await kick();
    w.move('doc', null);
    await kick();
    expect(w.gallery(MINE)).toEqual([p]);
    expect(w.gallery(TEAM)).toEqual([q]);
    expect(await shown(p, 'doc')).toEqual({ bytes: p, owner: MINE });
  });

  it('makes one copy however often the file goes back and forth', async () => {
    w.file('doc', null);
    w.file('stays', null);
    const p = w.picture(MINE, ['doc', 'stays']);
    for (let i = 0; i < 3; i += 1) {
      w.move('doc', 'team_1');
      await kick();
      expect(w.gallery(TEAM)).toHaveLength(1);
      expect((await shown(p, 'doc'))?.owner).toBe(TEAM);
      w.move('doc', null);
      await kick();
      expect(w.gallery(TEAM)).toEqual([]);
    }
    expect(w.objects.size).toBe(2);
  });

  it('between spaces, takes on what came with it and leaves what was uploaded there', async () => {
    w.file('doc', null);
    const came = w.picture(MINE, ['doc']);
    w.move('doc', 'team_1');
    await kick();
    const theirs = w.picture(TEAM, []);
    await report('doc', [came, theirs]);
    w.move('doc', 'team_2');
    await kick();
    expect(w.owner(came)).toBe('team:team_2');
    expect(w.owner(theirs)).toBe(TEAM);
    expect(w.gallery('team:team_2')).toHaveLength(2);
    expect((await shown(theirs, 'doc'))?.owner).toBe('team:team_2');
  });

  it('settles a file moved twice before anything ran for where it is now', async () => {
    w.file('doc', null);
    const p = w.picture(MINE, ['doc']);
    w.move('doc', 'team_1');
    w.move('doc', 'team_2');
    await kick();
    expect(w.owner(p)).toBe('team:team_2');
    expect(w.objects.size).toBe(1);
  });

  it("leaves a guest's file alone", async () => {
    w.file('doc', 'team_1');
    const p = w.picture(TEAM, ['doc']);
    w.move('doc', null, 'guest_1');
    await kick();
    expect(w.owner(p)).toBe(TEAM);
  });
});

describe('a picture let go', () => {
  const left = async () => {
    w.file('doc', null);
    const p = w.picture(MINE, ['doc'], 'same');
    w.picture(TEAM, [], 'same');
    w.move('doc', 'team_1');
    await kick();
    return p;
  };

  it('goes for good after 30 days, not before, and never by the unused sweep', async () => {
    const p = await left();
    await dropLeft(w.env, Date.now());
    w.sql
      .prepare("INSERT INTO ref_sync VALUES ('livediagram.app', 1), ('livedesign.app', 1)")
      .run();
    await sweepUnusedImages(w.env, Date.now() + 1);
    expect(w.objects.has(p)).toBe(true);
    expect(await dropLeft(w.env, Date.now() + LEFT_KEEP_MS + 1)).toEqual({ back: 0, dropped: 1 });
    expect(w.objects.has(p)).toBe(false);
    expect((await shown(p, 'doc'))?.owner).toBe(TEAM);
  });

  it('comes back when a file turns out to place it', async () => {
    const p = await left();
    await report('other', [p]);
    // Until then it is still its old gallery's.
    expect((await shown(p, 'other'))?.owner).toBe(MINE);
    expect(await dropLeft(w.env, Date.now() + LEFT_KEEP_MS + 1)).toEqual({ back: 1, dropped: 0 });
    expect(w.gallery(MINE)).toEqual([p]);
  });

  it('goes with its owner’s account', async () => {
    const p = await left();
    await app(`/owners/${MINE}`, { method: 'DELETE' });
    expect(w.objects.has(p)).toBe(false);
  });

  it('is kept when the bucket fails to drop it only as bytes', async () => {
    const p = await left();
    vi.spyOn(w.env.MEDIA!, 'delete').mockRejectedValue(new Error('r2'));
    expect(await dropLeft(w.env, Date.now() + LEFT_KEEP_MS + 1)).toEqual({ back: 0, dropped: 1 });
    expect(w.owner(p)).toBeUndefined();
  });
});

describe('a run cut short', () => {
  it('leaves the file its picture at every step, and the next run finishes', async () => {
    w.file('doc', null);
    w.file('stays', null);
    const p = w.picture(MINE, ['doc', 'stays']);
    w.move('doc', 'team_1');
    const batch = w.env.MEDIA_DB.batch.bind(w.env.MEDIA_DB);
    // Every batch from the one that points the file at its copy on: the copy is stored, then the run dies.
    const spy = vi.spyOn(w.env.MEDIA_DB, 'batch').mockImplementation(async (statements) => {
      if (w.gallery(TEAM).length > 0) throw new Error('gone');
      return batch(statements as never) as never;
    });
    await kick();
    expect(w.gallery(TEAM)).toHaveLength(1);
    expect(await shown(p, 'doc')).toEqual({ bytes: p, owner: MINE });
    spy.mockRestore();
    await kick();
    expect(w.gallery(TEAM)).toHaveLength(1);
    expect(w.objects.size).toBe(2);
    expect((await shown(p, 'doc'))?.owner).toBe(TEAM);
  });

  it('tries a picture that failed again, and holds no other move up for it', async () => {
    for (const d of ['doc', 'stays', 'next']) w.file(d, null);
    const bad = w.picture(MINE, ['doc', 'stays']);
    const fine = w.picture(MINE, ['next']);
    w.move('doc', 'team_1');
    const put = vi.spyOn(w.env.MEDIA!, 'put').mockRejectedValue(new Error('r2'));
    await kick();
    expect(w.owner(bad)).toBe(MINE);
    w.move('next', 'team_1');
    await kick();
    expect(w.owner(fine)).toBe(TEAM);
    expect(put).toHaveBeenCalledTimes(2);
    put.mockRestore();
    await kick();
    expect((await shown(bad, 'doc'))?.owner).toBe(TEAM);
    // Two days on it is left as it is.
    w.file('late', null);
    w.picture(MINE, ['late', 'stays']);
    w.move('late', 'team_1');
    for (const m of w.moves) m.at -= 3 * 24 * 60 * 60 * 1000;
    w.sql.prepare("UPDATE picture_moves SET after_at = 0, after_id = ''").run();
    w.sql.prepare('UPDATE images SET created_at = 1').run();
    const again = vi.spyOn(w.env.MEDIA!, 'put').mockRejectedValue(new Error('r2'));
    await kick();
    await kick();
    expect(again).toHaveBeenCalledTimes(1);
  });

  it('keeps its place while the index or accounts gives no answer', async () => {
    w.members.add('team_1/user_b');
    w.file('doc', null);
    const p = w.picture(MINE, ['doc']);
    w.picture('user_b', ['doc']);
    w.move('doc', 'team_1');
    w.down.index = true;
    await kick();
    w.down.index = false;
    w.down.accounts = true;
    await kick();
    expect(w.gallery(TEAM)).toEqual([]);
    w.down.accounts = false;
    await kick();
    expect(w.owner(p)).toBe(TEAM);
    expect(w.gallery(TEAM)).toHaveLength(2);
    // Settled: the next call asks for nothing but new moves.
    const before = w.calls.teams;
    await kick();
    expect(w.calls.teams).toBe(before);
  });

  it('stops at its budget and says there is more', async () => {
    w.file('doc', null);
    w.file('stays', null);
    for (let i = 0; i < 3; i += 1) w.picture(MINE, ['doc', 'stays']);
    w.move('doc', 'team_1');
    expect(await runMoves(w.env, { copies: 2 })).toEqual({ moved: 0, copied: 2, more: true });
    expect(await runMoves(w.env, { copies: 2 })).toEqual({ moved: 0, copied: 1, more: false });
    expect(w.gallery(TEAM)).toHaveLength(3);
  });

  it('leaves a picture whose bytes are missing where it is', async () => {
    w.file('doc', null);
    w.file('stays', null);
    const p = w.picture(MINE, ['doc', 'stays']);
    w.objects.delete(p);
    w.move('doc', 'team_1');
    await kick();
    expect(w.holds('doc')).toEqual([p]);
    expect(w.gallery(TEAM)).toEqual([]);
  });

  it('lets one run work at a time, and that one takes in what came meanwhile', async () => {
    w.file('doc', null);
    w.file('late', null);
    const p = w.picture(MINE, ['doc']);
    const q = w.picture(MINE, ['late']);
    w.move('doc', 'team_1');
    const batch = w.env.MEDIA_DB.batch.bind(w.env.MEDIA_DB);
    let meanwhile = false;
    vi.spyOn(w.env.MEDIA_DB, 'batch').mockImplementation(async (statements) => {
      const out = await batch(statements as never);
      if (!meanwhile && w.owner(p) === TEAM) {
        meanwhile = true;
        w.move('late', 'team_1');
        expect(await (await kick()).json()).toEqual({ more: false });
        expect(w.owner(q)).toBe(MINE);
      }
      return out as never;
    });
    await kick();
    expect(meanwhile).toBe(true);
    expect(w.owner(q)).toBe(TEAM);
  });

  it('does nothing without its keys or bucket', async () => {
    expect((await kick()).status).toBe(200);
    w.env.ACCOUNTS_KEY_MEDIA = undefined;
    expect(await (await kick()).json()).toEqual({ more: false });
    w.env.MEDIA = undefined;
    expect((await kick()).status).toBe(503);
  });
});
