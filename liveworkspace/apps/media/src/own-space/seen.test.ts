// Who sees what in a person's own space before and after it is converted (liveworkspace/docs/specs/006-media/media.md "A
// person's own space"): the same answers for everyone. A picture from a personal gallery stays that person's to browse,
// an admin of the space included; one added since is everyone's there.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { libraryActorOf } from '@liveworkspace/media';
import { BY_SHA_SQL, LIST_SQL } from '../images';
import { LIST_SQL as LIBRARY_SQL } from '../library/store';
import { ADA, BEA, OWN, ownWorld, SPACE, type Claim, type OwnWorld } from './testing';

let w: OwnWorld;
beforeEach(() => {
  w = ownWorld();
});
afterEach(() => {
  vi.restoreAllMocks();
});

const mine: Claim = { id: SPACE, name: 'Ada’s Space', role: 'admin', own: true };
const inIt = (role: 'admin' | 'member'): Claim => ({ id: SPACE, name: 'Ada’s Space', role });
const sha = async (bytes: number) => {
  const body = new Uint8Array(40).fill(bytes);
  body.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const hash = await crypto.subtle.digest('SHA-256', body);
  return Buffer.from(hash).toString('hex');
};
const usage = async (owner: string, viewer?: string) =>
  (await (await w.app('/usage', { owner, viewer })).json()) as {
    usage: Record<string, unknown>;
    library: string[];
    space?: true;
  };
const unused = async (owner: string, viewer: string | undefined, ids: string[]) =>
  (
    (await (
      await w.app('/unused', { owner, viewer, document: 'none', ids: ids.join(',') })
    ).json()) as { unused: string[] }
  ).unused;
const remove = (id: string, owner: string, viewer?: string, admin?: string) =>
  w.app(`/images/${id}`, { owner, viewer, admin }, { method: 'DELETE' });

describe('browsing', () => {
  it('answers everyone as before', async () => {
    const p = w.picture(ADA, ['doc']);
    // Each person as the apps ask for them: Ada by her bare id, someone in the space by its name and who they are.
    const answers = async () => ({
      ada: await w.sees(ADA),
      bea: await w.sees(BEA),
      stranger: await w.sees('user_cy'),
      guest: await w.sees('guest:abc'),
      reads: [await w.owns(p), await w.owns(p, 'doc'), await w.owns(p, 'other')],
      usage: [(await usage(ADA)).usage, (await usage(OWN, BEA)).usage, (await usage(OWN)).usage],
      unused: [await unused(ADA, undefined, [p]), await unused(OWN, BEA, [p])],
      beaDeletes: (await remove(p, OWN, BEA)).status,
      beaDeletesHers: (await remove(p, BEA)).status,
    });
    const before = await answers();
    expect(before).toMatchObject({ ada: [p], bea: [], stranger: [], guest: [] });
    // Someone's My Work is no gallery to anyone it is shared with.
    expect(await w.sees(OWN, BEA)).toBe(404);
    expect(await w.sees(OWN)).toBe(404);
    await w.own('convert');
    expect(await answers()).toEqual(before);
    expect(await w.sees(OWN, ADA)).toEqual([p]);
    // By now it is a gallery, with nothing in it for them. A call that names nobody sees no more.
    expect(await w.sees(OWN, BEA)).toEqual([]);
    expect(await w.sees(OWN)).toEqual([]);
  });

  it('shows everyone in the space what is added to it from then on', async () => {
    const p = w.picture(ADA, []);
    await w.own('convert');
    const hers = await w.upload(ADA, undefined);
    const beas = await w.upload(OWN, BEA);
    expect(await w.sees(OWN, BEA)).toEqual([hers.image.id, beas.image.id].sort());
    expect(await w.sees(ADA)).toEqual([p, hers.image.id, beas.image.id].sort());
    expect(await w.owns(hers.image.id)).toBe(OWN);
    expect((await usage(ADA)).space).toBe(true);
    // The list marks what only she sees, for her api to remember whose it is.
    const res = await w.app('/images', { owner: OWN, viewer: ADA });
    const { images } = (await res.json()) as { images: { id: string; private?: true }[] };
    expect(images.filter((i) => i.private).map((i) => i.id)).toEqual([p]);
  });

  it('keeps showing someone taken out of the space what was theirs alone, and nothing else of it', async () => {
    const p = w.picture(ADA, []);
    await w.own('convert');
    const { image } = await w.upload(OWN, BEA);
    await w.own('point', 'team_new');
    expect(await w.sees(ADA)).toEqual([p]);
    expect(await w.sees(OWN, BEA)).toEqual([image.id]);
    expect((await remove(image.id, ADA, undefined, '1')).status).toBe(403);
    expect((await remove(p, ADA)).status).toBe(200);
  });

  it("puts a guest's pictures in the account's own space, still theirs alone to see", async () => {
    await w.own('convert');
    const p = w.picture('guest:abc', ['doc']);
    const dup = w.picture('guest:abc', [], 'same');
    w.picture(ADA, [], 'same');
    const res = await w.app(
      '/owners/merge',
      {},
      {
        method: 'POST',
        body: JSON.stringify({ from: 'guest:abc', to: ADA }),
      },
    );
    expect(await res.json()).toEqual({ moved: [p], kept: [dup] });
    expect(w.row(p)).toMatchObject({ owner: OWN, private_to: ADA });
    expect(await w.sees(OWN, BEA)).toEqual([]);
    expect(await w.sees(ADA)).toContain(p);
  });
});

describe('a hash', () => {
  it('tells nobody that the space holds a picture only Ada sees', async () => {
    await w.upload(ADA, undefined, { bytes: 7, name: 'secret.png' });
    const hash = await sha(7);
    await w.own('convert');
    // A bare hash with a body that isn't it: a match would answer the picture without reading a byte.
    for (const viewer of [BEA, undefined]) {
      const asked = await w.upload(OWN, viewer, { bytes: 8, sha: hash, name: 'x.png' });
      expect(asked).toMatchObject({ deduped: viewer === undefined });
      expect(JSON.stringify(asked)).not.toContain('secret');
    }
    // Ada's own finds it, by either name.
    for (const owner of [ADA, OWN])
      expect(await w.upload(owner, ADA, { bytes: 9, sha: hash })).toMatchObject({ deduped: true });
  });

  it('nor that it had let one go', async () => {
    const { image } = await w.upload(ADA, undefined, { bytes: 7 });
    w.sql
      .prepare('UPDATE images SET owner = ?, left_at = 1 WHERE id = ?')
      .run(`left:${ADA}`, image.id);
    await w.own('convert');
    const asked = await w.upload(OWN, BEA, { bytes: 8, sha: await sha(7) });
    expect(asked.image.id).not.toBe(image.id);
    expect(w.row(image.id)?.owner).toBe(`left:${OWN}`);
    expect((await w.upload(OWN, ADA, { bytes: 9, sha: await sha(7) })).image.id).toBe(image.id);
    expect(w.row(image.id)).toMatchObject({ owner: OWN, private_to: ADA });
  });
});

describe('the bytes of a picture only Ada sees, sent again', () => {
  beforeEach(async () => {
    await w.upload(ADA, undefined, { bytes: 7, name: 'secret.png' });
    await w.own('convert');
  });

  it("by someone else are the space's from then on, under their name for it", async () => {
    const again = await w.upload(OWN, BEA, { bytes: 7, name: 'logo.png' });
    expect(again).toMatchObject({ deduped: false, image: { originalName: 'logo.png' } });
    expect(await w.sees(OWN, BEA)).toEqual([again.image.id]);
    expect(await w.sees(ADA)).toEqual([again.image.id]);
    expect(w.row(again.image.id)).toMatchObject({ private_to: null, original_name: 'logo.png' });
  });

  it('by Ada, or by a call that names nobody, open it to no one', async () => {
    const hers = await w.upload(OWN, ADA, { bytes: 7 });
    expect(hers).toMatchObject({ deduped: true, image: { originalName: 'secret.png' } });
    const nobody = await w.upload(OWN, undefined, { bytes: 7, name: 'logo.png' });
    expect(nobody).toMatchObject({ deduped: false, image: { originalName: 'logo.png' } });
    expect(nobody.image.id).toBe(hers.image.id);
    expect(await w.sees(OWN, BEA)).toEqual([]);
  });
});

describe('deleting', () => {
  it("is Ada's for her own, and the space's admins' for the rest", async () => {
    const p = w.picture(ADA, []);
    await w.own('convert');
    const { image } = await w.upload(OWN, BEA);
    const refused = await remove(image.id, ADA);
    expect([refused.status, await refused.json()]).toEqual([403, { error: 'admin_only' }]);
    expect((await remove(p, OWN, BEA, '1')).status).toBe(403);
    expect((await remove(p, OWN)).status).toBe(403);
    expect(w.row(p)).toBeDefined();
    expect((await remove(p, ADA)).status).toBe(200);
    expect((await remove(image.id, ADA, undefined, '1')).status).toBe(200);
    expect(w.objects.size).toBe(0);
  });
});

describe('two uploads of the same bytes at once', () => {
  it('are one picture, everyone’s in the space, whichever lands first', async () => {
    await w.own('convert');
    const prepare = w.env.MEDIA_DB.prepare.bind(w.env.MEDIA_DB);
    let first: string | undefined;
    vi.spyOn(w.env.MEDIA_DB, 'prepare').mockImplementation((query) => {
      if (!query.startsWith('INSERT OR IGNORE INTO images') || first) return prepare(query);
      // Ada's from before the space was one, back in the moment before Bea's lands.
      first = 'ada_first';
      w.sql
        .prepare(
          `INSERT INTO images (id, owner, app, content_type, byte_size, width, height, sha256, created_at, private_to)
           VALUES (?, ?, 'livediagram.app', 'image/png', 40, 1, 1, ?, 1, ?)`,
        )
        .run(first, OWN, hash, ADA);
      return prepare(query);
    });
    const hash = await sha(77);
    const { image, deduped } = await w.upload(OWN, BEA, { bytes: 77, name: 'hers.png' });
    expect([image.id, image.originalName, deduped]).toEqual(['ada_first', 'hers.png', false]);
    expect(w.row('ada_first')).toMatchObject({ owner: OWN, private_to: null });
    // The bytes that lost are not left behind.
    expect(w.objects.size).toBe(0);
  });
});

describe('the Library', () => {
  const BOX = { id: 'a', type: 'shape', shape: 'square', x: 0, y: 0, width: 40, height: 20 };
  const save = (person: string, claims: Claim[], body: object) =>
    w.library('save', person, claims, {
      title: 'Box',
      folder: 'Shapes',
      width: 1,
      height: 1,
      elements: [BOX],
      ...body,
    });
  const idOf = (answer: { body: Record<string, unknown> }) =>
    (answer.body.item as { id: string }).id;
  const own = { scope: 'personal' };
  const space = { scope: 'team', teamId: SPACE };

  it('answers everyone as before, an admin of the space included', async () => {
    const old = idOf(await save(ADA, [], own));
    const answers = async () => ({
      ada: await w.saved(ADA, [mine]),
      bea: (await w.saved(BEA, [inIt('admin')])).items,
      place: (await w.library('place', BEA, [inIt('admin')], { id: old })).status,
      rename: (await w.library('rename', BEA, [inIt('admin')], { id: old, title: 'x' })).status,
      remove: (await w.library('delete', BEA, [inIt('admin')], { id: old })).status,
    });
    const before = await answers();
    expect(before).toMatchObject({ bea: [], place: 404, rename: 404, remove: 404 });
    expect((await save(BEA, [inIt('admin')], space)).status).toBe(404);
    expect((await w.saved(BEA, [inIt('admin')])).teams).toEqual([]);
    await w.own('convert');
    expect(await answers()).toEqual(before);
    expect(before.ada).toMatchObject({ teams: [], items: [{ scope: 'personal', teamId: null }] });
    // It is a Library Bea may save to by now.
    expect((await w.saved(BEA, [inIt('admin')])).teams).toEqual([
      { id: SPACE, name: 'Ada’s Space', role: 'admin' },
    ]);
  });

  it("shares what is saved from then on, its admins' to tidy", async () => {
    const old = idOf(await save(ADA, [mine], own));
    await w.own('convert');
    const hers = idOf(await save(ADA, [mine], own));
    const beas = idOf(await save(BEA, [inIt('member')], space));
    const seen = async (person: string, claims: Claim[]) =>
      (await w.saved(person, claims)).items.map((i) => [i.id, i.scope, i.teamId]).sort();
    expect(await seen(BEA, [inIt('member')])).toEqual(
      [hers, beas].map((id) => [id, 'team', SPACE]).sort(),
    );
    expect(await seen(ADA, [mine])).toEqual(
      [old, hers, beas].map((id) => [id, 'personal', null]).sort(),
    );
    expect((await w.library('delete', BEA, [inIt('member')], { id: hers })).status).toBe(403);
    // Ada, no longer an admin of it: what is hers alone is still hers to tidy.
    const demoted: Claim = { ...mine, role: 'member' };
    const rename = { id: old, title: 'Mine' };
    expect((await w.library('rename', ADA, [demoted], rename)).status).toBe(200);
    expect((await w.library('rename', ADA, [demoted], { ...rename, id: beas })).status).toBe(403);
    const folder = { from: 'Shapes', to: 'Icons' };
    expect((await w.library('rename-folder', ADA, [demoted], { ...own, ...folder })).body).toEqual({
      renamed: 1,
    });
    expect((await w.library('rename-folder', ADA, [demoted], { ...own, ...folder })).status).toBe(
      403,
    );
    expect(
      (await w.library('rename-folder', BEA, [inIt('admin')], { ...space, ...folder })).body,
    ).toEqual({ renamed: 2 });
  });

  it('never lets someone taken out of the space tidy what is left there', async () => {
    const old = idOf(await save(ADA, [mine], own));
    await w.own('convert');
    const beas = idOf(await save(BEA, [inIt('admin')], space));
    await w.own('point', 'team_new');
    const claims: Claim[] = [{ id: 'team_new', name: 'New', role: 'admin', own: true }];
    expect((await w.saved(ADA, claims)).items.map((i) => i.id)).toEqual([old]);
    expect((await w.library('delete', ADA, claims, { id: beas })).status).toBe(404);
    const folder = { ...own, from: 'Shapes', to: 'Icons' };
    expect((await w.library('rename-folder', ADA, claims, folder)).body).toEqual({ renamed: 1 });
  });

  it("copies a space's pictures into the placer's own gallery, and none of Ada's into her own", async () => {
    const elements = async (id: string, person: string, claims: Claim[]) =>
      (
        (await w.library('place', person, claims, { id })).body.elements as { imageId: string }[]
      )[0]!.imageId;
    const p = (await w.upload(ADA, undefined)).image.id;
    const image = { ...BOX, type: 'image', imageId: p };
    const old = idOf(await save(ADA, [mine], { ...own, elements: [image] }));
    await w.own('convert');
    expect(await elements(old, ADA, [mine])).toBe(p);
    expect(await w.sees(ADA)).toEqual([p]);
    // Saved to the space by Bea, from her own gallery: the space gets its copy, and she gets one back when she places it.
    const q = (await w.upload(BEA, undefined)).image.id;
    const beas = idOf(
      await save(BEA, [inIt('member')], { ...space, elements: [{ ...image, imageId: q }] }),
    );
    const copy = await elements(beas, ADA, [mine]);
    expect(copy).not.toBe(q);
    expect(w.row(copy)).toMatchObject({ owner: OWN, private_to: null });
    expect(await elements(beas, BEA, [inIt('member')])).toBe(q);
    // One of Ada's own, pasted in by Bea, is copied nowhere.
    const pasted = idOf(await save(BEA, [inIt('member')], { ...own, elements: [image] }));
    const stays = idOf(await save(BEA, [inIt('member')], { ...space, elements: [image] }));
    expect(await elements(pasted, BEA, [inIt('member')])).toBe(p);
    expect(await w.sees(OWN, BEA)).toEqual([copy]);
    const hers = await w.sees(BEA);
    expect(await elements(stays, BEA, [inIt('member')])).toBe(p);
    expect(await w.sees(BEA)).toEqual(hers);
    // What Ada saves for everyone there brings its pictures with it.
    const shared = idOf(await save(ADA, [mine], { ...own, elements: [image] }));
    const brought = await elements(shared, BEA, [inIt('member')]);
    expect(w.row(brought)).toMatchObject({ owner: BEA });
  });

  it('is the space’s from then on, a picture of Ada’s whose bytes Bea saves there from her own', async () => {
    const p = (await w.upload(ADA, undefined, { bytes: 200 })).image.id;
    await w.own('convert');
    expect(await w.sees(OWN, BEA)).toEqual([]);
    const q = (await w.upload(BEA, undefined, { bytes: 200, name: 'hers.png' })).image.id;
    const elements = [{ ...BOX, type: 'image', imageId: q }];
    const item = idOf(await save(BEA, [inIt('member')], { ...space, elements }));
    expect(w.row(p)).toMatchObject({ owner: OWN, private_to: null, original_name: 'hers.png' });
    expect((await w.library('place', BEA, [inIt('member')], { id: item })).body).toMatchObject({
      elements,
    });
  });

  it('counts both forms against the most a Library holds', async () => {
    const fill = w.sql.prepare(
      `INSERT INTO library_items (id, scope, scope_id, title, width, height, kinds, elements, app, created_by, created_at, updated_at)
       VALUES (?, ?, ?, 'x', 1, 1, '[]', '[]', 'livediagram.app', 'x', 1, 1)`,
    );
    for (let i = 0; i < 250; i += 1) {
      fill.run(`a${i}`, 'personal', ADA);
      fill.run(`b${i}`, 'team', SPACE);
    }
    expect((await save(ADA, [mine], own)).status).toBe(409);
    await w.own('convert');
    expect((await save(ADA, [mine], own)).status).toBe(409);
    expect((await save(BEA, [inIt('admin')], space)).status).toBe(409);
  });

  it('is her own by its id too, and missing to someone who isn’t in it', async () => {
    await w.own('convert');
    const { body } = await save(ADA, [mine], space);
    expect(body.item).toMatchObject({ scope: 'personal', teamId: null });
    expect((await w.saved(BEA, [inIt('member')])).items).toHaveLength(1);
    const folder = { ...space, from: 'Shapes', to: 'Icons' };
    expect((await w.library('rename-folder', BEA, [], folder)).status).toBe(404);
    expect((await w.library('rename-folder', BEA, [inIt('member')], folder)).status).toBe(403);
    expect((await w.library('rename-folder', ADA, [mine], folder)).body).toEqual({ renamed: 1 });
  });

  it('names the actor’s own space to the service', () => {
    expect(libraryActorOf(ADA, [mine]).teams).toEqual([mine]);
  });
});

describe('the reads', () => {
  const planOf = (sql: string, ...binds: (string | null)[]) =>
    (w.sql.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(...binds) as { detail: string }[])
      .map((r) => r.detail)
      .join(' | ');
  it('go through an index, whoever asks', () => {
    const list = planOf(`${LIST_SQL} ORDER BY created_at DESC, id`, '[]', OWN, ADA);
    expect(list).toMatch(/SEARCH images USING INDEX images_owner_\w+ \(owner=\?\)/);
    const bySha = planOf(BY_SHA_SQL, OWN, ADA, 'x');
    expect(bySha).toMatch(/USING INDEX images_owner_sha_idx \(owner=\? AND sha256=\?\)/);
    const library = planOf(LIBRARY_SQL, ADA, '[]', SPACE);
    expect(library).toMatch(/library_items_scope_idx/);
    for (const plan of [list, bySha, library])
      expect(plan).not.toMatch(/SCAN (images|library_items)/);
  });
});
