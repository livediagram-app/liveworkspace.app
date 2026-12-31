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
  type Teams = { id: string; name: string; role: string; own?: true }[];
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
    const send = (method: string, path: string, tab: string | null, body: unknown, teams?: Teams) =>
      f.handleItems(
        f.makeTestRouteContext(method, `/api/${f.item}s/D/${path}`, {
          env: db.env,
          owner: 'user_v',
          verifiedUserId: 'user_v',
          ...(teams ? { teams } : {}),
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
    const place = (imageId: string, tab: string | null, query = '', teams?: Teams) =>
      send(
        'POST',
        `tabs/t1/changesets${query}`,
        tab,
        { operations: [{ op: 'set', target: 'f', fields: { imageId } }] },
        teams,
      );
    const revert = (id: string, tab: string | null, teams?: Teams) =>
      send('POST', `changesets/${id}/revert`, tab, {}, teams);
    const save = (imageId: string, teams?: Teams) =>
      send(
        'PUT',
        'tabs/t1',
        't1',
        { id: 't1', name: 'Board', elements: [image('k', ON_TAB), image('f', imageId)] },
        teams,
      );
    const owned = (imageId: string, owner: string) =>
      db.sql.prepare('UPDATE image_owners SET owner_id = ? WHERE image_id = ?').run(owner, imageId);
    const shown = () =>
      (
        JSON.parse(
          db.sql.prepare("SELECT data FROM tabs WHERE id = 't1'").get()!.data as string,
        ) as {
          elements: { id: string; imageId?: string }[];
        }
      ).elements.find((e) => e.id === 'f')?.imageId;
    return { place, revert, save, owned, shown };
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

    // The writer's own space (liveworkspace/docs/specs/006-media/media.md "A person's own space") is what their token
    // says is theirs: the one made for them no longer is, once they were taken out of it.
    it("places what is in the writer's own space, and nothing of one they were taken out of", async () => {
      const made = [{ id: 'my_user_v', name: 'V', role: 'admin', own: true as const }];
      const moved = [{ ...made[0]!, id: 'new' }];
      for (const [owner, teams, theirs] of [
        ['team:my_user_v', undefined, true],
        ['team:my_user_v', made, true],
        ['team:my_user_v', moved, false],
        ['team:new', moved, true],
        ['user_v', moved, true],
      ] as const) {
        const { place, revert, owned } = await setUp();
        owned(THEIRS, owner);
        const said = `${owner} ${teams?.[0]?.id}`;
        const claim = teams && [...teams];
        expect((await place(THEIRS, 't1', '?dryRun=1', claim)).status, said).toBe(
          theirs ? 200 : 403,
        );
        expect((await place(THEIRS, null)).status).toBe(200);
        const { changeset } = await (await place(MINE, null)).json<{ changeset: { id: string } }>();
        expect((await revert(changeset.id, 't1', claim)).status, said).toBe(theirs ? 200 : 403);
        // A save, on a copy no changeset has changed since.
        const fresh = await setUp();
        fresh.owned(THEIRS, owner);
        expect((await fresh.save(THEIRS, claim)).status, said).toBe(200);
        expect(fresh.shown() === THEIRS, said).toBe(theirs);
      }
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
