import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RouteContext } from './context';
import { makeTestRouteContext } from './test-route-context';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { mediaServiceFor } from '../test-media-service';
import { clearMediaOwnersForTests } from '../media';
import { clearImageGrantCachesForTests } from '../db/image-grants';

// A team's gallery (liveworkspace/docs/specs/006-media/media.md "Team galleries"), by role: every member (admin or
// member) sees, uploads to and reads the team's pictures; only its admins delete one; anyone outside the team gets
// 404, as missing. An upload for a team's document goes to the team.

const { resolveDocumentGrant } = vi.hoisted(() => ({ resolveDocumentGrant: vi.fn() }));
vi.mock('./document-grant', () => ({ resolveDocumentGrant }));

import { handleImages } from './images';

type TeamClaim = NonNullable<RouteContext['teams']>[number];

const PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 1, 2, 3, 4,
]);

const ADMIN: TeamClaim[] = [{ id: 't1', name: 'Design', role: 'admin' }];
const MEMBER: TeamClaim[] = [{ id: 't1', name: 'Design', role: 'member' }];
const OUTSIDER: TeamClaim[] = [{ id: 't2', name: 'Ops', role: 'admin' }];

let db: SqliteD1;
let media: ReturnType<typeof mediaServiceFor>;

beforeEach(() => {
  db = sqliteD1();
  media = mediaServiceFor(db.env);
  resolveDocumentGrant.mockReset();
  resolveDocumentGrant.mockResolvedValue(null);
  clearMediaOwnersForTests();
  clearImageGrantCachesForTests();
});

const call = (
  method: string,
  path: string,
  owner: string,
  teams: TeamClaim[],
  request?: RequestInit,
) => {
  const ctx = makeTestRouteContext(method, path, {
    owner,
    env: db.env,
    accountUserId: owner,
    teams,
  });
  return handleImages(
    request
      ? { ...ctx, request: new Request(`https://api.test${path}`, { method, ...request }) }
      : ctx,
  );
};

const upload = (path: string, owner: string, teams: TeamClaim[]) =>
  call('POST', path, owner, teams, {
    headers: {
      'Content-Type': 'image/png',
      'Content-Length': String(PNG.byteLength),
      'X-Image-Width': '4',
      'X-Image-Height': '3',
    },
    body: PNG,
  });

type Space = { id: string; name: string };
type Uploaded = { image: { id: string }; team?: Space; own?: Space };

describe("a team's gallery, by role", () => {
  it('a member uploads to it, and every member lists and reads it; an outsider gets 404', async () => {
    const res = await upload('/api/images?team=t1', 'user_bob', MEMBER);
    expect(res.status).toBe(200);
    const body = await res.json<Uploaded>();
    expect(body.team).toEqual({ id: 't1', name: 'Design' });
    const id = body.image.id;

    for (const [who, teams] of [
      ['user_ada', ADMIN],
      ['user_bob', MEMBER],
    ] as const) {
      const list = await call('GET', '/api/images?team=t1', who, teams);
      expect(list.status).toBe(200);
      expect((await list.json<{ images: { id: string }[] }>()).images.map((i) => i.id)).toEqual([
        id,
      ]);
      expect((await call('GET', `/api/images/${id}`, who, teams)).status).toBe(200);
      expect((await call('GET', '/api/images/usage?team=t1', who, teams)).status).toBe(200);
    }

    // Outside the team: none of it, as missing.
    expect((await call('GET', '/api/images?team=t1', 'user_cy', OUTSIDER)).status).toBe(404);
    expect((await call('GET', `/api/images/${id}`, 'user_cy', OUTSIDER)).status).toBe(404);
    expect((await call('GET', '/api/images/usage?team=t1', 'user_cy', OUTSIDER)).status).toBe(404);
    expect((await upload('/api/images?team=t1', 'user_cy', OUTSIDER)).status).toBe(404);
    // Not the uploader's own: their own gallery stays empty.
    const own = await call('GET', '/api/images', 'user_bob', MEMBER);
    expect((await own.json<{ images: unknown[] }>()).images).toEqual([]);
  });

  it('only an admin deletes a team picture', async () => {
    const id = (await (await upload('/api/images?team=t1', 'user_bob', MEMBER)).json<Uploaded>())
      .image.id;
    const del = (owner: string, teams: TeamClaim[]) =>
      call('DELETE', `/api/images/${id}?team=t1`, owner, teams);
    expect((await del('user_cy', OUTSIDER)).status).toBe(404);
    const member = await del('user_bob', MEMBER);
    expect(member.status).toBe(403);
    expect(await member.json()).toEqual({ error: 'admin_only' });
    // Without ?team= it is nobody's own picture to delete.
    expect((await call('DELETE', `/api/images/${id}`, 'user_bob', MEMBER)).status).toBe(403);
    expect((await del('user_ada', ADMIN)).status).toBe(200);
    expect((await call('GET', `/api/images/${id}`, 'user_ada', ADMIN)).status).toBe(404);
  });

  // media.md "A person's own space": one gallery under two names, whose pictures from before are theirs alone.
  it('finds a person’s own picture from before their space was an ordinary one, and names no team for it', async () => {
    const before = (await (await upload('/api/images', 'user_ada', [])).json<Uploaded>()).image.id;
    media.sql.exec(`INSERT INTO own_spaces VALUES ('user_ada', 'my_user_ada', 1);
      UPDATE images SET owner = 'team:my_user_ada', private_to = 'user_ada'`);
    const own: TeamClaim = { id: 'my_user_ada', name: 'Ada’s Space', role: 'admin', own: true };
    const item = { item: 'd1', level: 'edit', owner: 'user_ada', team: 'my_user_ada', tab: null };
    resolveDocumentGrant.mockResolvedValue(item);
    const again = await (await upload('/api/images?d=d1', 'user_ada', [own])).json<Uploaded>();
    expect(again.image.id).toBe(before);
    expect(again.team).toBeUndefined();
    // Named as theirs, for what an assistant or a CLI is told of where it went.
    expect(again.own).toEqual({ id: 'my_user_ada', name: 'Ada’s Space' });
    const mine = await (await call('GET', '/api/images', 'user_ada', [own])).json<Uploaded>();
    expect(mine.own).toEqual({ id: 'my_user_ada', name: 'Ada’s Space' });
    // Somebody else in it is told the space their upload went to.
    const { own: _own, ...theirs } = own;
    const bob = await (await upload('/api/images?d=d1', 'user_bob', [theirs])).json<Uploaded>();
    expect(bob.team?.id).toBe('my_user_ada');
    expect(bob.own).toBeUndefined();
  });

  it("an upload for a team's document goes to the team; a Viewer's or a personal one stays the uploader's", async () => {
    resolveDocumentGrant.mockResolvedValue({ item: 'd1', level: 'edit', team: 't1', tab: null });
    const team = await (await upload('/api/images?d=d1', 'user_bob', MEMBER)).json<Uploaded>();
    expect(team.team?.id).toBe('t1');

    resolveDocumentGrant.mockResolvedValue({ item: 'd1', level: 'view', team: 't1', tab: null });
    const viewer = await upload('/api/images?d=d1', 'user_bob', MEMBER);
    expect((await viewer.json<Uploaded>()).team).toBeUndefined();

    resolveDocumentGrant.mockResolvedValue({ item: 'd2', level: 'edit', team: null, tab: null });
    const own = await (await upload('/api/images?d=d2', 'user_bob', MEMBER)).json<Uploaded>();
    expect(own.team).toBeUndefined();
  });

  it("a picker on a team's document gets the team's pictures beside the caller's own", async () => {
    const id = (await (await upload('/api/images?team=t1', 'user_bob', MEMBER)).json<Uploaded>())
      .image.id;
    resolveDocumentGrant.mockResolvedValue({ item: 'd1', level: 'edit', team: 't1', tab: null });
    const res = await call('GET', '/api/images?d=d1', 'user_ada', ADMIN);
    const body = await res.json<{
      images: unknown[];
      team: { id: string; name: string; images: { id: string }[] };
    }>();
    expect(body.images).toEqual([]);
    expect(body.team).toMatchObject({ id: 't1', name: 'Design' });
    expect(body.team.images.map((i) => i.id)).toEqual([id]);
    // Someone outside the team, on a link to that document, gets their own alone.
    const outside = await call('GET', '/api/images?d=d1', 'user_cy', OUTSIDER);
    expect(await outside.json()).not.toHaveProperty('team');
  });

  it('a member reads a picture that followed its file to the team, remembered as its uploader’s or not', async () => {
    const own = await (await upload('/api/images', 'user_cy', OUTSIDER)).json<Uploaded>();
    const id = own.image.id;
    expect((await call('GET', `/api/images/${id}`, 'user_bob', MEMBER)).status).toBe(404);
    media.sql.prepare("UPDATE images SET owner = 'team:t1' WHERE id = ?").run(id);
    expect((await call('GET', `/api/images/${id}`, 'user_bob', MEMBER)).status).toBe(200);
    expect((await call('GET', `/api/images/${id}`, 'user_dee', OUTSIDER)).status).toBe(404);
  });

  it("reads an item's own copy where its content names the original, for the team alone", async () => {
    const id = (await (await upload('/api/images?team=t1', 'user_bob', MEMBER)).json<Uploaded>())
      .image.id;
    media.sql
      .prepare("INSERT INTO moved_refs (document, image_id, held_id) VALUES ('d1', 'gone', ?)")
      .run(id);
    expect((await call('GET', '/api/images/gone?d=d1', 'user_bob', MEMBER)).status).toBe(200);
    expect((await call('GET', '/api/images/gone', 'user_bob', MEMBER)).status).toBe(404);
    expect((await call('GET', '/api/images/gone?d=d1', 'user_cy', OUTSIDER)).status).toBe(404);
  });

  it("says when an upload went to the owner's gallery of a shared My Work, and nothing more of it", async () => {
    resolveDocumentGrant.mockResolvedValue({
      item: 'd1',
      level: 'edit',
      team: null,
      owner: 'user_ada',
      tab: null,
    });
    const res = await upload('/api/images?d=d1', 'user_bob', [
      { id: 'my_user_ada', name: 'Ada', role: 'member' },
    ]);
    expect(await res.json()).toMatchObject({ shared: true, deduped: false });
    const own = await upload('/api/images', 'user_bob', []);
    expect(await own.json()).not.toHaveProperty('shared');
  });
});
