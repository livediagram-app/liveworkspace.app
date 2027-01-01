// A person's own space in the media service (liveworkspace/docs/specs/003-accounts/blueprints/own-space.md "media"),
// through the Worker: converting, putting back, and the same bytes held twice. Nothing is ever lost on the way.
import { beforeEach, describe, expect, it } from 'vitest';
import { convertOwnSpace } from './convert';
import { ADA, BEA, OWN, ownWorld, SPACE, type OwnWorld } from './testing';

let w: OwnWorld;
beforeEach(() => {
  w = ownWorld();
});

const all = (table: string) => w.sql.prepare(`SELECT * FROM ${table} ORDER BY 1, 2, 3`).all();
const everything = () => ({
  images: all('images'),
  items: all('library_items'),
  refs: all('refs'),
});
const item = (id: string, owner = ADA) =>
  w.sql
    .prepare(
      `INSERT INTO library_items (id, scope, scope_id, title, width, height, kinds, elements, app, created_by, created_at, updated_at)
       VALUES (?, 'personal', ?, ?, 1, 1, '[]', '[]', 'livediagram.app', ?, 1, 1)`,
    )
    .run(id, owner, id, owner);

describe('the door', () => {
  it('opens to the index with its key alone, and refuses what names no person', async () => {
    w.picture(ADA, []);
    expect((await w.own('count')).status).toBe(200);
    expect((await w.own('count', SPACE, ADA, 'ld-key')).status).toBe(401);
    expect((await w.own('drop')).status).toBe(400);
    expect((await w.own('convert', SPACE, 'team_1')).status).toBe(400);
    expect((await w.own('convert', '')).status).toBe(400);
    expect(all('own_spaces')).toEqual([]);
    // No app's key reaches it under its own name.
    const res = await w.app('/internal/own-space', {}, { method: 'POST', body: '{}' });
    expect(res.status).toBe(404);
  });

  it("leaves a guest's gallery where it is, and keeps nothing of them", async () => {
    const p = w.picture('guest:abc', []);
    expect((await w.own('convert', 'my_guest_1', 'guest_1')).body).toEqual({
      ok: true,
      counts: { images: 0, library: 0, letGo: 0 },
    });
    expect(w.row(p)).toMatchObject({ owner: 'guest:abc', private_to: null });
    expect(all('own_spaces')).toEqual([]);
  });
});

describe('converting', () => {
  it('takes every picture and item, let-go ones too, with no id, byte or reference changed', async () => {
    const placed = w.picture(ADA, ['doc']);
    const left = w.picture(`left:${ADA}`, []);
    const bea = w.picture(BEA, []);
    item('i1');
    item('i2', BEA);
    const before = everything();
    const objects = new Map(w.objects);
    const counts = { images: 1, library: 1, letGo: 1 };
    expect((await w.own('count')).body).toEqual({ counts });
    expect((await w.own('convert')).body).toEqual({ ok: true, counts });
    expect((await w.own('count')).body).toEqual({ counts });
    expect(w.row(placed)).toMatchObject({ owner: OWN, private_to: ADA });
    expect(w.row(left)).toMatchObject({ owner: `left:${OWN}`, private_to: ADA });
    expect(w.row(bea)).toMatchObject({ owner: BEA, private_to: null });
    const after = everything();
    expect(after.refs).toEqual(before.refs);
    expect(w.objects).toEqual(objects);
    expect(after.items.map((i) => [i.scope, i.scope_id, i.private_to])).toEqual([
      ['team', SPACE, ADA],
      ['personal', BEA, null],
    ]);
    // Put back, not a value differs.
    expect((await w.own('put_back')).body).toEqual({ ok: true, left: 0, counts });
    expect(everything()).toEqual(before);
    expect(all('own_space_undo')).toEqual([]);
    expect(all('own_spaces')).toEqual([]);
  });

  it('may run twice, or two at once, and changes nothing the second time', async () => {
    w.picture(ADA, ['doc']);
    item('i1');
    await Promise.all([w.own('convert'), w.own('convert')]);
    const once = { ...everything(), undo: all('own_space_undo'), own: all('own_spaces') };
    await w.own('convert');
    expect({ ...everything(), undo: all('own_space_undo'), own: all('own_spaces') }).toEqual(once);
  });

  it('takes what landed under the old name since, on a second pass', async () => {
    const first = w.picture(ADA, []);
    await w.own('convert');
    const late = w.picture(ADA, []);
    item('late');
    // Theirs to see already, and nobody else's.
    expect(await w.sees(ADA)).toEqual([first, late].sort());
    expect(await w.sees(OWN, BEA)).toEqual([]);
    await w.own('convert');
    expect(w.row(late)).toMatchObject({ owner: OWN, private_to: ADA });
    expect(await w.sees(OWN, BEA)).toEqual([]);
    expect((await w.own('put_back')).body).toMatchObject({ left: 0 });
    expect(w.gallery(ADA)).toEqual([first, late].sort());
  });

  it('leaves everything as it was when it fails halfway', async () => {
    w.picture(ADA, []);
    item('i1');
    const before = everything();
    w.sql.exec('DROP TABLE own_spaces');
    await expect(convertOwnSpace(w.env, ADA, SPACE)).rejects.toThrow();
    expect(everything()).toEqual(before);
    expect(all('own_space_undo')).toEqual([]);
  });
});

// A gallery holds the same bytes once under one name. One added under the old name whose bytes the space has by then
// keeps that name: each stays reachable by its id, and whoever saw one of them still does.
describe('the same bytes twice', () => {
  for (const theirs of ['private', 'open'] as const)
    for (const lateUsed of [true, false])
      for (const heldUsed of [true, false])
        it(`${theirs} there (${heldUsed ? 'placed' : 'not placed'}), late one ${lateUsed ? 'placed' : 'not placed'}`, async () => {
          const held = w.picture(theirs === 'private' ? ADA : OWN, heldUsed ? ['a'] : [], 'same');
          await w.own('convert');
          const late = w.picture(ADA, lateUsed ? ['b'] : [], 'same');
          await w.own('convert');
          expect(await w.owns(late, 'b')).toBe(ADA);
          expect(await w.owns(held, 'a')).toBe(theirs === 'private' ? ADA : OWN);
          expect(w.holds('b')).toEqual(lateUsed ? [late] : []);
          expect(await w.sees(ADA)).toEqual([held, late].sort());
          expect(await w.sees(OWN, BEA)).toEqual(theirs === 'private' ? [] : [held]);
          expect((await w.own('count')).body).toMatchObject({ counts: { images: 2 } });
          const back = (await w.own('put_back')).body;
          // The bytes are under the old name already, so the one in the space stays there, reachable all the same.
          expect(back).toMatchObject({ left: 1, counts: { images: 2 } });
          expect(await w.sees(ADA)).toEqual([held, late].sort());
          expect(await w.owns(held, 'a')).toBe(theirs === 'private' ? ADA : OWN);
        });
});

describe('putting back', () => {
  it('leaves what was added since, still open to everyone who could open it', async () => {
    const old = w.picture(ADA, []);
    await w.own('convert');
    const { image } = await w.upload(OWN, BEA);
    expect((await w.own('put_back')).body).toMatchObject({ left: 1 });
    expect(w.gallery(ADA)).toEqual([old]);
    expect(await w.sees(ADA)).toEqual([old, image.id].sort());
    expect(await w.sees(OWN, BEA)).toEqual([image.id]);
    // What Ada adds from then on is hers alone, as before.
    const mine = await w.upload(ADA, undefined);
    expect(w.gallery(ADA)).toContain(mine.image.id);
    expect(await w.sees(OWN, BEA)).toEqual([image.id]);
  });

  it('leaves a picture that moved on with its file, and one moved back to the space', async () => {
    w.file('gone', null, ADA);
    w.file('back', null, ADA);
    const gone = w.picture(ADA, ['gone']);
    const back = w.picture(ADA, ['back']);
    await w.own('convert');
    for (const doc of ['gone', 'back']) w.file(doc, SPACE, ADA);
    const moves = () =>
      w.app(
        '/moves',
        {},
        { method: 'POST' },
        { 'X-Media-App': 'index', Authorization: 'Bearer index-media-key' },
      );
    w.move('gone', 'team_1', ADA);
    w.move('back', 'team_1', ADA);
    await moves();
    w.move('back', SPACE, ADA);
    await moves();
    expect(w.owner(gone)).toBe('team:team_1');
    expect(w.owner(back)).toBe(OWN);
    expect((await w.own('put_back')).body).toMatchObject({ left: 1 });
    expect(w.owner(gone)).toBe('team:team_1');
    expect(w.owner(back)).toBe(OWN);
    expect(await w.sees(ADA)).toEqual([back]);
  });

  it('puts nothing back for someone taken out of the space', async () => {
    const p = w.picture(ADA, []);
    await w.own('convert');
    await w.own('point', 'team_new');
    expect((await w.own('put_back')).body).toMatchObject({ left: 1 });
    expect(w.row(p)).toMatchObject({ owner: OWN, private_to: ADA });
    expect(all('own_spaces')).toMatchObject([{ space_id: 'team_new' }]);
  });
});

describe('the pointer', () => {
  it('alone converts nothing while it names the space made for them', async () => {
    const p = w.picture(ADA, []);
    await w.own('point');
    expect(all('own_spaces')).toMatchObject([{ space_id: SPACE, converted_at: null }]);
    expect(w.row(p)).toMatchObject({ owner: ADA });
    const added = await w.upload(ADA, undefined);
    expect(w.row(added.image.id)).toMatchObject({ owner: ADA });
    await w.own('convert');
    expect(w.row(p)).toMatchObject({ owner: OWN, private_to: ADA });
  });

  it('to another space converts first, so nothing others add there is theirs to open', async () => {
    const p = w.picture(ADA, []);
    await w.own('point', 'team_new');
    expect(w.row(p)).toMatchObject({ owner: OWN, private_to: ADA });
    const { image } = await w.upload(OWN, BEA);
    expect(w.row(image.id)).toMatchObject({ owner: OWN, private_to: null });
    expect(await w.sees(ADA)).toEqual([p]);
    expect(await w.owns(image.id)).toBe(OWN);
    const mine = await w.upload(ADA, undefined);
    expect(w.row(mine.image.id)).toMatchObject({ owner: 'team:team_new', private_to: null });
    // A second pass never moves the pointer's own date, nor hers back.
    const [{ converted_at: at }] = all('own_spaces') as [{ converted_at: number }];
    await w.own('convert', 'team_new');
    expect(all('own_spaces')).toMatchObject([{ space_id: 'team_new', converted_at: at }]);
  });
});

describe('opening', () => {
  it('shows everyone in the space what was one person’s, let-go ones and the Library too, and may run twice', async () => {
    const p = w.picture(ADA, ['doc']);
    const left = w.picture(`left:${ADA}`, []);
    item('i1');
    await w.own('convert');
    expect(await w.sees(OWN, BEA)).toEqual([]);
    for (const _ of [1, 2]) {
      expect((await w.own('open')).status).toBe(200);
      expect(await w.sees(OWN, BEA)).toEqual([p]);
      expect(await w.sees(ADA)).toEqual([p]);
      expect(w.row(left)).toMatchObject({ owner: `left:${OWN}`, private_to: null });
      expect(all('library_items')).toMatchObject([{ id: 'i1', scope_id: SPACE, private_to: null }]);
    }
  });

  it('loses nothing when the account is put back afterwards', async () => {
    const p = w.picture(ADA, ['doc']);
    await w.own('convert');
    await w.own('open');
    await w.own('put_back');
    expect(await w.sees(ADA)).toEqual([p]);
    expect(w.holds('doc')).toEqual([p]);
  });

  it('does nothing before the space is converted, for another space, for anyone else’s, or for a guest', async () => {
    const p = w.picture(ADA, []);
    await w.own('open');
    expect(w.row(p)).toMatchObject({ owner: ADA, private_to: null });
    expect(await w.sees(OWN, BEA)).not.toEqual([p]);
    await w.own('convert');
    await w.own('open', 'team_other');
    await w.own('open', SPACE, BEA);
    expect((await w.own('open', 'my_guest_1', 'guest_1')).status).toBe(200);
    expect(w.row(p)).toMatchObject({ owner: OWN, private_to: ADA });
  });
});
