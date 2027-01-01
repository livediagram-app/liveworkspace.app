// A person's own space deleted, as media sees it (liveworkspace/docs/specs/003-accounts/ending-a-space.md "Where the files
// go"): its pictures and saved shapes follow what they chose for their files.
import { beforeEach, describe, expect, it } from 'vitest';
import worker from '../index';
import { ADA, BEA, OWN, ownWorld, SPACE, type OwnWorld } from './testing';

let w: OwnWorld;
beforeEach(async () => {
  w = ownWorld();
  await w.own('convert');
});
const shape = (id: string, privateTo: string | null = null) =>
  w.sql
    .prepare(
      `INSERT INTO library_items (id, scope, scope_id, title, width, height, kinds, elements, app, created_by, created_at, updated_at, private_to)
       VALUES (?, 'team', ?, ?, 1, 1, '[]', '[]', 'livediagram.app', ?, 1, 1, ?)`,
    )
    .run(id, SPACE, id, ADA, privateTo);
const shapes = () =>
  w.sql.prepare('SELECT id, scope_id, private_to FROM library_items ORDER BY id').all();
const ends = async (to: unknown, personId = ADA) => {
  const res = await worker.fetch(
    new Request('https://liveworkspace.app/api/media/internal/own-space', {
      method: 'POST',
      headers: { 'X-Media-App': 'index', Authorization: 'Bearer index-media-key' },
      body: JSON.stringify({ personId, ownSpaceId: SPACE, op: 'end', to }),
    }),
    w.env,
  );
  return res.status;
};
const mark = (id: string, person: string | null) =>
  w.sql.prepare('UPDATE images SET private_to = ? WHERE id = ?').run(person, id);

describe('the end of their own space', () => {
  it('takes its gallery and Library where their files went, for only them to see', async () => {
    const theirs = w.picture(OWN, []);
    const placed = w.picture(OWN, ['doc']);
    const left = w.picture(`left:${OWN}`, []);
    shape('everyone’s');
    shape('hers', ADA);
    for (let i = 0; i < 2; i++) expect(await ends('works')).toBe(200);
    for (const id of [theirs, placed])
      expect(w.row(id)).toMatchObject({ owner: 'team:works', private_to: ADA });
    expect(w.row(left)).toMatchObject({ owner: 'left:team:works', private_to: ADA });
    expect(shapes()).toEqual([
      { id: 'everyone’s', scope_id: 'works', private_to: ADA },
      { id: 'hers', scope_id: 'works', private_to: ADA },
    ]);
    // Nobody else in it finds them.
    expect(await w.sees('team:works', BEA)).toEqual([]);
    expect(await w.sees('team:works', ADA)).toEqual([theirs, placed].sort());
  });

  it('leaves one whose bytes are there already where it is, so nothing that places it loses it', async () => {
    const mine = w.picture(OWN, ['doc']);
    const there = w.picture('team:works', []);
    w.sql
      .prepare('UPDATE images SET sha256 = (SELECT sha256 FROM images WHERE id = ?) WHERE id = ?')
      .run(there, mine);
    expect(await ends('works')).toBe(200);
    expect(w.row(mine)).toMatchObject({ owner: OWN });
  });

  it('lets go what only they saw when their files were deleted for good', async () => {
    const mine = w.picture(OWN, []);
    const beas = w.picture(OWN, []);
    mark(mine, ADA);
    mark(beas, BEA);
    shape('hers', ADA);
    expect(await ends(null)).toBe(200);
    expect(w.row(mine)).toMatchObject({ owner: OWN, private_to: null });
    expect(w.row(beas)).toMatchObject({ private_to: BEA });
    expect(shapes()).toEqual([{ id: 'hers', scope_id: SPACE, private_to: null }]);
  });

  it('refuses a space it can’t read, and does nothing for a guest', async () => {
    const mine = w.picture(OWN, []);
    expect(await ends(7)).toBe(400);
    expect(await ends('works', 'guest_1')).toBe(200);
    expect(w.row(mine)).toMatchObject({ owner: OWN });
  });
});
