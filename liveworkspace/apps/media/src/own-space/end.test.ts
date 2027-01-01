// A person's own space deleted, as media sees it (liveworkspace/docs/specs/003-accounts/ending-a-space.md "Where the files
// go"): its pictures and saved shapes follow what they chose for their files.
import { beforeEach, describe, expect, it } from 'vitest';
import worker from '../index';
import { sweepDeletedTeams } from '../library/deleted-teams';
import { personOf } from '../picture-moves/settle';
import { NOBODY } from './gallery';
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

  it('keeps what is private to somebody else theirs, and sends it home to them', async () => {
    const beas = w.picture(OWN, []);
    const left = w.picture(`left:${OWN}`, []);
    const cys = w.picture(OWN, []);
    mark(beas, BEA);
    mark(left, BEA);
    mark(cys, 'user_cy');
    shape('beas', BEA);
    shape('cys', 'user_cy');
    // Bea has a space of the new kind; Cy's is in the old form.
    await w.own('convert', 'my_user_bea', BEA);
    for (let i = 0; i < 2; i++) expect(await ends('works')).toBe(200);
    expect(w.row(beas)).toMatchObject({ owner: 'team:my_user_bea', private_to: BEA });
    expect(w.row(left)).toMatchObject({ owner: 'left:team:my_user_bea', private_to: BEA });
    expect(w.row(cys)).toMatchObject({ owner: 'user_cy', private_to: null });
    expect(shapes()).toEqual([
      { id: 'beas', scope_id: 'my_user_bea', private_to: BEA },
      { id: 'cys', scope_id: 'user_cy', private_to: null },
    ]);
    expect(await w.sees(BEA)).toEqual([beas]);
    expect(await w.sees('user_cy')).toEqual([cys]);
    expect(await w.sees('team:works', ADA)).toEqual([]);
    expect((await w.saved(BEA, [])).items.map((i) => i.id)).toEqual(['beas']);
    expect((await w.saved('user_cy', [])).items.map((i) => i.id)).toEqual(['cys']);
  });

  it('shows nobody what only they saw once their files were deleted for good, until the daily run takes it', async () => {
    const mine = w.picture(OWN, []);
    const beas = w.picture(OWN, []);
    mark(mine, ADA);
    mark(beas, BEA);
    shape('hers', ADA);
    expect(await ends(null)).toBe(200);
    // Bea was in it, and her token still says so.
    const claims = [{ id: SPACE, name: 'Ada', role: 'admin' as const }];
    for (const who of [ADA, BEA]) {
      expect(await w.sees(OWN, who)).not.toContain(mine);
      expect((await w.saved(who, claims)).items).toEqual([]);
    }
    expect(await w.sees(ADA)).toEqual([]);
    expect([OWN, ADA, BEA]).not.toContain(await w.owns(mine));
    expect(w.row(beas)).toMatchObject({ owner: BEA });
    w.sql.exec('UPDATE images SET created_at = 1');
    w.sql.exec('UPDATE team_gallery_backfill SET started_at = 0');
    const env = {
      ...w.env,
      ACCOUNTS: { fetch: async () => Response.json({ deleted: [SPACE] }) } as unknown as Fetcher,
      ACCOUNTS_KEY_MEDIA: 'key',
    };
    expect(await sweepDeletedTeams(env)).toMatchObject({ items: 1, pictures: 1 });
    expect(w.row(mine)).toBeUndefined();
    expect(w.row(beas)).toMatchObject({ owner: BEA });
    expect(shapes()).toEqual([]);
  });

  it('still counts a placed one as its person’s for the files it follows', () => {
    const image = { owner: OWN, private_to: NOBODY };
    expect(personOf(image)).toBe(ADA);
    expect(personOf({ owner: 'team:works', private_to: NOBODY })).toBeNull();
    expect(personOf({ owner: 'team:works', private_to: BEA })).toBe(BEA);
  });

  it('refuses a space it can’t read, and does nothing for a guest', async () => {
    const mine = w.picture(OWN, []);
    expect(await ends(7)).toBe(400);
    expect(await ends('works', 'guest_1')).toBe(200);
    expect(w.row(mine)).toMatchObject({ owner: OWN });
  });
});
