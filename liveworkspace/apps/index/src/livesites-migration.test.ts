import { describe, expect, it } from 'vitest';
import { body, call, makeItem, person, useHarness } from './test-support';

// livesites's Sites in the index (0045_items_livesites.sql). What an items rebuild keeps is checked on the newest one
// (livepeople-migration.test.ts).

describe('a livesites Site through the index service', () => {
  useHarness();

  it('is made, listed and read back', async () => {
    const owner = await person('u_site');
    const item = await makeItem(owner.auth, { app: 'livesites', title: 'Studio Site' });
    expect(item).toMatchObject({ app: 'livesites', kind: 'site', title: 'Studio Site' });
    const listed = await body<{ items: { id: string }[] }>(
      await call('/items?app=livesites', { auth: owner.auth }),
    );
    expect(listed.items.map((i) => i.id)).toEqual([item.id]);
  });
});
