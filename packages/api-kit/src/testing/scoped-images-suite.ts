// A tab-scoped Editor's changeset and the pictures it may place (each product's docs/specs/009-elements/images.md "A tab-scoped writer
// places only its own pictures"), on real SQLite: the same line a scoped save holds, answered 403
// `foreign_image`, since a changeset lands whole or not at all.
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

export function describeChangesetScopedImages<Ctx>(f: {
  /** What the api calls an item: `document`, `design`. */
  item: string;
  /** The product's test database (`test-sqlite-d1`). */
  sqliteD1: () => { env: unknown; sql: Pick<DatabaseSync, 'prepare'> };
  handleItems: (ctx: Ctx) => Promise<Response>;
  makeTestRouteContext(method: string, path: string, opts: Record<string, unknown>): Ctx;
}): void {
  const OWNER = 'user_owner';
  const MINE = 'a1b2c3d4-0000-4000-8000-00000000000a';
  const THEIRS = 'a1b2c3d4-0000-4000-8000-00000000000b';
  const ON_TAB = 'a1b2c3d4-0000-4000-8000-00000000000c';

  const image = (id: string, imageId: string) => ({
    id,
    type: 'image',
    x: 0,
    y: 0,
    width: 10,
    height: 10,
    imageId,
  });

  beforeEach(() => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  async function setUp() {
    const db = f.sqliteD1();
    const made = await f.handleItems(
      f.makeTestRouteContext('POST', `/api/${f.item}s`, {
        env: db.env,
        owner: OWNER,
        verifiedUserId: OWNER,
        body: {
          id: 'D',
          name: 'Board',
          tabs: [{ id: 't1', name: 'Board', elements: [image('k', ON_TAB), image('f', ON_TAB)] }],
        },
      }),
    );
    expect(made.status).toBe(201);
    db.sql
      .prepare('INSERT INTO image_owners (image_id, owner_id) VALUES (?, ?), (?, ?), (?, ?)')
      .run(MINE, 'user_v', THEIRS, OWNER, ON_TAB, OWNER);
    const post = (path: string, tab: string | null, body: unknown) =>
      f.handleItems(
        f.makeTestRouteContext('POST', `/api/${f.item}s/D/${path}`, {
          env: db.env,
          owner: 'user_v',
          verifiedUserId: 'user_v',
          body,
          grant: {
            item: 'D',
            level: 'edit',
            tab,
            sub: 'link:abc',
            team: null,
            exp: 2_000_000_000,
            shareCode: 'abc',
            token: 'g',
          },
        }),
      );
    const place = (imageId: string, tab: string | null, query = '') =>
      post(`tabs/t1/changesets${query}`, tab, {
        operations: [{ op: 'set', target: 'f', fields: { imageId } }],
      });
    const revert = (id: string, tab: string | null) => post(`changesets/${id}/revert`, tab, {});
    const shown = () =>
      (
        JSON.parse(
          db.sql.prepare("SELECT data FROM tabs WHERE id = 't1'").get()!.data as string,
        ) as {
          elements: { id: string; imageId?: string }[];
        }
      ).elements.find((e) => e.id === 'f')?.imageId;
    return { place, revert, shown };
  }

  describe("a tab-scoped Editor's changeset placing a picture", () => {
    it("refuses another tab's picture, a dry run too, and writes nothing", async () => {
      const { place, shown } = await setUp();
      for (const query of ['', '?dryRun=1']) {
        const res = await place(THEIRS, 't1', query);
        expect(res.status, query).toBe(403);
        expect(await res.json()).toMatchObject({ error: 'foreign_image' });
      }
      expect(shown()).toBe(ON_TAB);
    });

    it("places the writer's own upload, and any picture through a grant on the whole item", async () => {
      const { place, shown } = await setUp();
      expect((await place(MINE, 't1')).status).toBe(200);
      expect(shown()).toBe(MINE);
      expect((await place(THEIRS, null)).status).toBe(200);
      expect(shown()).toBe(THEIRS);
    });

    it('refuses a revert that would bring one back', async () => {
      const { place, revert, shown } = await setUp();
      expect((await place(THEIRS, null)).status).toBe(200);
      const taken = await place(MINE, null);
      const { changeset } = await taken.json<{ changeset: { id: string } }>();
      const refused = await revert(changeset.id, 't1');
      expect(refused.status).toBe(403);
      expect(await refused.json()).toMatchObject({ error: 'foreign_image' });
      expect(shown()).toBe(MINE);
      expect((await revert(changeset.id, null)).status).toBe(200);
      expect(shown()).toBe(THEIRS);
    });
  });
}
