// A public link (a Community post's) when its item changes hands.
import { describe, expect, it } from 'vitest';
import { call, h, makeItem, person, useHarness } from './test-support';

useHarness();

describe('a public link and its file', () => {
  it('goes with the file to whoever’s space it is in, as every other link does', async () => {
    const ada = await person('user_a', { teams: [{ id: 'team1' }] });
    const bob = await person('user_b', { teams: [{ id: 'team1' }] });
    const item = await makeItem(ada.auth);
    const links = () =>
      h.db.sql
        .prepare('SELECT public FROM share_links WHERE item_id = ? ORDER BY public')
        .all(item.id)
        .map((l) => (l as { public: number }).public);
    for (const isPublic of [true, false]) {
      const made = await call(`/items/${item.id}/share`, {
        method: 'POST',
        auth: ada.auth,
        body: { level: 'view', public: isPublic },
      });
      expect(made.status).toBe(201);
    }
    const move = (auth: typeof ada.auth, teamId: string | null) =>
      call(`/items/${item.id}`, { method: 'PATCH', auth, body: { teamId } });
    // Into a team and back out by its author.
    expect((await move(ada.auth, 'team1')).status).toBe(200);
    expect((await move(ada.auth, null)).status).toBe(200);
    expect(links()).toEqual([0, 1]);
    expect((await move(ada.auth, 'team1')).status).toBe(200);
    expect((await move(bob.auth, null)).status).toBe(200);
    // Out of it into somebody else's My Work: the post follows its file (007-community/community.md).
    expect(links()).toEqual([0, 1]);
  });
});
