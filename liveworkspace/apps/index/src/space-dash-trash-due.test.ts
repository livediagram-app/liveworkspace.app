// How many of a space's Trash go at the next clean-up (`trash.due`, one-explorer-contracts.md "A space's dashboard",
// Work Tracker 2090): counted over the whole Trash by the rule its own "Removed at the next clean-up" follows, never
// from the few items the card shows, and "more" past what the index walks.
import { isTrashExpired } from '@liveworkspace/api-schema/trash';
import {
  SPACE_DASH_TRASH_MAX,
  SPACE_DASH_TRASH_SCAN,
  type Item,
  type SpaceDash,
} from '@liveworkspace/index-client';
import { forgetEntitlementsForTests } from '@liveworkspace/subscription';
import { fakeSubscription } from '@liveworkspace/subscription/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { body, call, h, person, useHarness } from './test-support';

const DAY = 24 * 60 * 60 * 1000;
const fake = fakeSubscription({}, forgetEntitlementsForTests);
useHarness({ PRO_ENABLED: 'true', SUBSCRIPTION_KEY: 'platform-key', SUBSCRIPTION: fake.fetcher });

beforeEach(() => {
  forgetEntitlementsForTests();
  fake.tiers.clear();
  fake.calls.length = 0;
});

let n = 0;
/** `count` items in `scope`'s Trash, trashed `ago` days ago with a stored stay of `days` (null: none stored). */
function bin(scope: string, count: number, ago: number, days: number | null, app = 'liveplanner') {
  const id = scope.slice(2);
  const at = Date.now() - ago * DAY;
  const add = h.db.sql.prepare(
    `INSERT INTO items (id, app, kind, owner_id, team_id, scope, title, summary, created_at, updated_at, trashed_at, trash_reason, purge_at)
     VALUES (?, ?, 'plan', ?, ?, ?, ?, '{}', 1, ?, ?, 'deleted', ?)`,
  );
  for (let i = 0; i < count; i++) {
    const key = `b-${String(n++).padStart(5, '0')}`;
    const team = scope.startsWith('t:') ? id : null;
    add.run(
      key,
      app,
      team ? 'user_maker' : id,
      team,
      scope,
      key,
      at,
      at,
      days === null ? null : at + days * DAY,
    );
  }
}
const trash = async (auth: string, query = '') =>
  (await body<SpaceDash>(await call(`/space-dash${query}`, { auth }))).trash!;
/** How many the Trash itself marks as removed at the next clean-up, over every page. */
async function marked(auth: string, team: string): Promise<number> {
  let count = 0;
  let cursor: string | null = null;
  do {
    const at: string = cursor ? `&cursor=${encodeURIComponent(cursor)}` : '';
    const got: { items: Item[]; nextCursor: string | null } = await body(
      await call(`/trash?team=${team}&limit=100${at}`, { auth }),
    );
    count += got.items.filter((i) => isTrashExpired(i.trashedAt!, Date.now(), i.purgeAt)).length;
    cursor = got.nextCursor;
  } while (cursor);
  return count;
}

describe('GET /space-dash: how many go at the next clean-up', () => {
  it('counts every one due, not the four the card shows, as the Trash marks them', async () => {
    const ada = await person('user_due');
    bin('p:user_due', 13, 8, 7);
    bin('p:user_due', 81, 2, 7);
    bin('a:user_due', 7, 31, null);
    const got = await trash(ada.auth);
    expect(got.count).toEqual({ count: 101, more: false });
    expect(got.due).toEqual({ count: 20, more: false });
    expect(got.items).toHaveLength(SPACE_DASH_TRASH_MAX);
    expect(await marked(ada.auth, 'personal')).toBe(20);
  });

  it('counts a space gone from Pro to Free by each item’s own date: 30 days for the old, 7 for the new', async () => {
    const ada = await person('user_due', { teams: [{ id: 'team_due' }] });
    // Trashed on Pro: 10 days in, not due. Trashed on Pro 31 days ago: due. On Free since: 8 days due, 6 not.
    bin('t:team_due', 9, 10, 30);
    bin('t:team_due', 2, 31, 30);
    bin('t:team_due', 5, 8, 7);
    bin('t:team_due', 3, 6, 7);
    expect((await trash(ada.auth, '?team=team_due')).due).toEqual({ count: 7, more: false });
    expect(await marked(ada.auth, 'team_due')).toBe(7);
  });

  it('counts by the later dates the Trash shows after an upgrade, storing none', async () => {
    const ada = await person('user_due');
    bin('p:user_due', 6, 8, 7);
    bin('p:user_due', 1, 29, 30);
    fake.tiers.set('t:my_user_due', 'pro');
    const got = await trash(ada.auth);
    expect(got.due).toEqual({ count: 0, more: false });
    // The card's order and dates are the Trash's too: the one trashed on Pro goes first now.
    expect(got.items.map((i) => Math.round((i.purgeAt! - i.trashedAt!) / DAY))).toEqual(
      Array(4).fill(30),
    );
    expect(got.items[0]!.trashedAt).toBeLessThan(got.items[1]!.trashedAt!);
    expect(got.nextAt).toBe(got.items[0]!.purgeAt);
    expect(got.soon).toBe(1);
    const stored = h.db.sql
      .prepare('SELECT COUNT(*) AS n FROM items WHERE purge_at - trashed_at = ?')
      .get(7 * DAY) as { n: number };
    expect(stored.n).toBe(6);
    expect(await marked(ada.auth, 'personal')).toBe(0);
  });

  it('says more past the most it walks, and exactly at it does not', async () => {
    const ada = await person('user_due');
    bin('p:user_due', SPACE_DASH_TRASH_SCAN, 8, 7);
    expect((await trash(ada.auth)).due).toEqual({ count: SPACE_DASH_TRASH_SCAN, more: false });
    bin('p:user_due', 1, 8, 7);
    expect((await trash(ada.auth)).due).toEqual({ count: SPACE_DASH_TRASH_SCAN, more: true });
  });

  it('counts one app’s when asked, and drops as items are restored or deleted', async () => {
    const ada = await person('user_due');
    bin('p:user_due', 5, 8, 7);
    bin('p:user_due', 2, 8, 7, 'livediagram');
    expect((await trash(ada.auth, '?app=livediagram')).due).toEqual({ count: 2, more: false });
    const [a, b] = (await trash(ada.auth)).items;
    await call(`/items/${a!.id}/restore`, { method: 'POST', auth: ada.auth });
    await call(`/items/${b!.id}?permanent=true`, { method: 'DELETE', auth: ada.auth });
    expect((await trash(ada.auth)).due).toEqual({ count: 5, more: false });
  });
});
