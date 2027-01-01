import { describe, expect, it } from 'vitest';
import {
  imageRoutes,
  PNG,
  VIEW,
  type ImageBindings,
  type ImageCallOptions,
} from './image-routes-kit';

// docs/specs/009-elements/images.md "Placement grants": a Participant's placement goes through the room, which knows no
// person, so their editor claims the images it places, and the item grants the caller's own. For the products whose
// images route takes a claim (livediagram, livedesign and livesites).
export function describeImageClaims(f: ImageBindings): void {
  const { item } = f;
  describe("a Participant's placement claim", () => {
    const { uploaded, call, placedIn } = imageRoutes(f);
    const PARTICIPATE = { item: 'd1', level: 'participate', tab: null };
    const EDIT = { item: 'd1', level: 'edit', tab: null };
    const claim = (ids: unknown, opts: ImageCallOptions = {}, d = 'd1') =>
      call('POST', `/api/images/grants${d ? `?d=${d}` : ''}`, opts, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      });
    const read = (id: string, owner: string | null, d = 'd1') =>
      call('GET', `/api/images/${id}?d=${d}`, { owner });

    // Ada owns d1; Bob joined it as a Participant and placed his own picture.
    async function bobsPlacement(): Promise<string> {
      const id = await uploaded(PNG, { owner: 'user_bob' });
      await placedIn('d1', 'user_ada', 't1', id);
      return id;
    }

    it("shows a Participant's image to an Editor, a Viewer and a link guest once claimed", async () => {
      const id = await bobsPlacement();
      f.resolveItemGrant.mockResolvedValue(VIEW);
      expect((await read(id, 'user_cy')).status).toBe(404);
      f.resolveItemGrant.mockResolvedValue(PARTICIPATE);
      const res = await claim([id], { owner: 'user_bob' });
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ granted: 1 });
      f.resolveItemGrant.mockResolvedValue(EDIT);
      expect((await read(id, 'user_ada')).status).toBe(200);
      f.resolveItemGrant.mockResolvedValue(VIEW);
      expect((await read(id, 'user_cy')).status).toBe(200);
      expect((await read(id, null)).status).toBe(200);
    });

    it("claims a guest Participant's image, named as the service names guests", async () => {
      const id = await uploaded(PNG, { owner: 'guest-1' });
      await placedIn('d1', 'user_ada', 't1', id);
      f.resolveItemGrant.mockResolvedValue(PARTICIPATE);
      expect(await (await claim([id], { owner: 'guest-1' })).json()).toEqual({ granted: 1 });
      f.resolveItemGrant.mockResolvedValue(VIEW);
      expect((await read(id, null)).status).toBe(200);
    });

    it('refuses a Viewer, and grants nothing', async () => {
      const id = await bobsPlacement();
      f.resolveItemGrant.mockResolvedValue(VIEW);
      expect((await claim([id], { owner: 'user_bob' })).status).toBe(403);
      expect((await read(id, 'user_cy')).status).toBe(404);
    });

    it('refuses an item in the Trash, and a caller the index lets in to nothing', async () => {
      const id = await bobsPlacement();
      f.resolveItemGrant.mockResolvedValue({ ...PARTICIPATE, trashed: true });
      expect((await claim([id], { owner: 'user_bob' })).status).toBe(403);
      f.resolveItemGrant.mockResolvedValue(null);
      expect((await claim([id], { owner: 'user_bob' })).status).toBe(404);
      f.resolveItemGrant.mockResolvedValue(new Response(null, { status: 401 }));
      expect((await claim([id], { owner: 'user_bob' })).status).toBe(401);
      f.resolveItemGrant.mockResolvedValue(VIEW);
      expect((await read(id, 'user_cy')).status).toBe(404);
    });

    it("grants only the caller's own images: never another person's, nor an unknown id", async () => {
      const others = await uploaded(PNG, { owner: 'user_mallory' });
      await placedIn('d1', 'user_ada', 't1', others);
      f.resolveItemGrant.mockResolvedValue(PARTICIPATE);
      expect(await (await claim([others, 'nope'], { owner: 'user_bob' })).json()).toEqual({
        granted: 0,
      });
      f.resolveItemGrant.mockResolvedValue(VIEW);
      expect((await read(others, 'user_cy')).status).toBe(404);
    });

    // Each item's grants live in its own object (one SQLite per Durable Object, which this test's single database
    // stands in for), so a claim reaches only the item it names, judged by Bob's level there.
    it('claims on the item it names only, at the level Bob holds there', async () => {
      const id = await uploaded(PNG, { owner: 'user_bob' });
      await placedIn('d2', 'user_mallory', 't2', id);
      f.resolveItemGrant.mockImplementation(async (_ctx: unknown, d: string) =>
        d === 'd1' ? PARTICIPATE : { ...VIEW, item: d },
      );
      expect((await claim([id], { owner: 'user_bob' }, 'd2')).status).toBe(403);
      expect(f.resolveItemGrant).toHaveBeenLastCalledWith(expect.anything(), 'd2');
      expect((await read(id, 'user_cy', 'd2')).status).toBe(404);
    });

    it('refuses a bad claim before asking the index', async () => {
      expect((await claim(['a'], { owner: null })).status).toBe(400);
      expect((await claim(['a'], { owner: 'user_bob' }, '')).status).toBe(400);
      expect((await claim([], { owner: 'user_bob' })).status).toBe(400);
      expect((await claim('a', { owner: 'user_bob' })).status).toBe(400);
      const workbench = { scope: item, [`${item}Id`]: 'd1', ownerId: 'user_bob' };
      expect((await claim(['a'], { workbench })).status).toBe(404);
      expect(f.resolveItemGrant).not.toHaveBeenCalled();
    });
  });
}
