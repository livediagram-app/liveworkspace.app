import { beforeEach, describe, expect, it } from 'vitest';
import type { Bound, SqliteD1 } from './bindings';
import { itemRoute, type ItemRouteBindings } from './item-route-suite';

// What livediagram's and livehuddle's item routes do beyond the others': the slide deck an item carries, the cap on a
// tab's bytes by its declared length, a tab's links going with it, a Community visit and the caller's own list.
export function describeItemDeckRoute(
  f: ItemRouteBindings & {
    /** The product, as its packages and origin name it. */
    app: string;
    testTrash: Bound<[db: SqliteD1, itemId: string], unknown>;
    handleItemList: Bound<[ctx: unknown], Promise<Response>>;
    /** What the product's mocked index answers and was told. */
    index: {
      links: { code: string; tabId: string | null }[];
      revoked: string[];
      items: Record<string, unknown>[];
    };
  },
): void {
  const { item } = f;
  const store = f.store ?? item;
  describe('the item route, with a deck', () => {
    const { box, call, seeded, read } = itemRoute(f);
    beforeEach(() => {
      f.index.links = [];
      f.index.revoked = [];
      f.index.items = [];
    });

    describe('an item in the Trash', () => {
      it('answers its owner and team 410, and a link visitor as missing', async () => {
        const db = await seeded(f.sqliteD1(), 'team1');
        f.shareLink(db, 'P', 'CODE2345', 'edit');
        f.testTrash(db, 'P');
        const owner = await call(db, 'GET', `/api/${item}s/P`);
        expect(owner.status).toBe(410);
        expect(await owner.json()).toEqual({ error: `${item}_trashed` });
        const member = await call(db, 'PUT', `/api/${item}s/P`, {
          owner: 'user_bob',
          teams: [{ id: 'team1', name: 'T', role: 'member' }],
          body: { name: 'Renamed' },
        });
        expect(member.status).toBe(410);
        const visitor = await call(db, 'GET', `/api/${item}s/P`, {
          owner: 'guest_v',
          headers: { 'X-Share-Code': 'CODE2345' },
        });
        expect(visitor.status).toBe(404);
      });
    });

    describe('a visitor', () => {
      const visitor = { owner: 'visitor-1', headers: { 'X-Share-Code': 'SCOPED23' } };

      it('gets the item with every other tab locked and no deck', async () => {
        const db = await seeded();
        await call(db, 'PUT', `/api/${item}s/P`, { body: { presentation: '{"slides":[]}' } });
        f.shareLink(db, 'P', 'SCOPED23', 'edit', 't2');
        const found = await read(await call(db, 'GET', `/api/${item}s/P`, visitor));
        expect(found.tabs.map((t) => t.name)).toEqual(['', 'Roadmap']);
        expect(found.presentation).toBeNull();
      });

      // docs/specs/025-community/community.md "Viewing a post's item": through the post's link (as its room marks
      // it), the board without its conversation or its people.
      it('reads a Community visit without its conversation', async () => {
        const db = await seeded();
        f.shareLink(db, 'P', 'COMMUNITY1', 'view');
        const thread = { comments: [{ id: 'c1', text: 'secret', authorId: 'user_jane' }] };
        await call(db, 'PUT', `/api/${item}s/P/tabs/t2`, {
          body: { id: 't2', name: 'Roadmap', elements: [{ ...box('e1'), commentThread: thread }] },
        });
        const res = await call(db, 'GET', `/api/${item}s/P/tabs/t2`, {
          owner: 'visitor-1',
          headers: { 'X-Share-Code': 'COMMUNITY1' },
          community: { code: 'COMMUNITY1', open: true },
        });
        expect(res.status).toBe(200);
        const text = await res.text();
        expect(text).toContain('"e1"');
        expect(text).not.toContain('secret');
        expect(text).not.toContain('user_jane');
      });
    });

    describe('the tab save byte cap', () => {
      const tab = (label = 'a') => ({
        id: 't2',
        name: 'Roadmap',
        elements: [{ ...box('e1'), label }],
      });
      const stored = (db: SqliteD1) =>
        db.sql.prepare("SELECT data FROM tabs WHERE id = 't2'").get() as { data: string };

      it('413s an oversized tab that arrives without a Content-Length header', async () => {
        const db = await seeded();
        const before = stored(db);
        const res = await call(db, 'PUT', `/api/${item}s/P/tabs/t2`, {
          body: tab('a'.repeat(5 * 1024 * 1024)),
        });
        expect(res.status).toBe(413);
        expect(await res.json()).toEqual({ error: 'payload_too_large' });
        expect(stored(db)).toEqual(before);
      });

      it('413s using the declared Content-Length without re-stringifying', async () => {
        const db = await seeded();
        const before = stored(db);
        const res = await call(db, 'PUT', `/api/${item}s/P/tabs/t2`, {
          body: tab(),
          headers: { 'Content-Length': String(5 * 1024 * 1024) },
        });
        expect(res.status).toBe(413);
        expect(stored(db)).toEqual(before);
      });

      it('writes an ordinary tab that declares no Content-Length', async () => {
        const db = await seeded();
        expect((await call(db, 'PUT', `/api/${item}s/P/tabs/t2`, { body: tab() })).status).toBe(
          200,
        );
        expect(stored(db).data).toContain('"e1"');
      });
    });

    describe('the metadata PUT', () => {
      const deck = JSON.stringify({ decks: [{ slides: [] }] });
      const presentation = async (db: SqliteD1) =>
        (await read(await call(db, 'GET', `/api/${item}s/P`))).presentation;

      it('writes the deck sent, leaves it alone when absent, and clears it on null', async () => {
        const db = await seeded();
        expect(
          (await call(db, 'PUT', `/api/${item}s/P`, { body: { presentation: deck } })).status,
        ).toBe(200);
        expect(await presentation(db)).toBe(deck);
        await call(db, 'PUT', `/api/${item}s/P`, { body: { name: 'Renamed' } });
        expect(await presentation(db)).toBe(deck);
        await call(db, 'PUT', `/api/${item}s/P`, { body: { presentation: null } });
        expect(await presentation(db)).toBeNull();
      });

      it('400s a deck past the size cap, without writing', async () => {
        const db = await seeded();
        const res = await call(db, 'PUT', `/api/${item}s/P`, {
          body: { presentation: 'x'.repeat(256 * 1024 + 1) },
        });
        expect(res.status).toBe(400);
        expect(await presentation(db)).toBeNull();
      });

      it('blanks ownerId in the reply for an edit-role link visitor, and gives the owner theirs', async () => {
        const db = await seeded();
        f.shareLink(db, 'P', 'EDIT2345', 'edit');
        const visitor = await call(db, 'PUT', `/api/${item}s/P`, {
          owner: 'visitor-1',
          body: { name: 'Roadmap' },
          headers: { 'X-Share-Code': 'EDIT2345' },
        });
        expect(visitor.status).toBe(200);
        expect((await read(visitor)).ownerId).toBe('');
        expect(
          (await read(await call(db, 'PUT', `/api/${item}s/P`, { body: { name: 'Roadmap' } })))
            .ownerId,
        ).toBe('owner');
      });

      it('404s an unknown id instead of create-on-first-write (ghost-row guard)', async () => {
        const db = f.sqliteD1();
        const res = await call(db, 'PUT', `/api/${item}s/ghost`, { body: { name: 'Ghost' } });
        expect(res.status).toBe(404);
        expect(db.sql.prepare(`SELECT id FROM ${store} WHERE id = 'ghost'`).get()).toBeUndefined();
      });
    });

    describe('a create carrying an Offline Mode sync', () => {
      it('stores the deck it was sent, in the item itself', async () => {
        const db = f.sqliteD1();
        const res = await call(db, 'POST', `/api/${item}s`, {
          body: { id: 'P', name: 'Doc', presentation: '{"decks":[]}', tabs: [] },
        });
        expect(res.status).toBe(201);
        expect((await read(await call(db, 'GET', `/api/${item}s/P`))).presentation).toBe(
          '{"decks":[]}',
        );
      });
    });

    describe('deleting a tab (docs/specs/013-workspace/tab-scoped-share-links.md)', () => {
      it('refuses a tab the item does not have, and the last tab for a token', async () => {
        const db = await seeded();
        expect((await call(db, 'DELETE', `/api/${item}s/P/tabs/nope`)).status).toBe(404);
        expect((await call(db, 'DELETE', `/api/${item}s/P/tabs/t2`)).status).toBe(204);
        const agent = await call(db, 'DELETE', `/api/${item}s/P/tabs/t1`, { token: { id: 'tok' } });
        expect(agent.status).toBe(409);
        expect(await agent.json()).toEqual({ error: 'last_tab' });
        // The editor's own delete races its save of the new tab: let through.
        expect((await call(db, 'DELETE', `/api/${item}s/P/tabs/t1`)).status).toBe(204);
      });

      it('takes the links scoped to it along, at the index', async () => {
        const db = await seeded();
        f.index.links = [
          { code: 'WHOLE234', tabId: null },
          { code: 'AAAA2222', tabId: 't2' },
        ];
        const pending: Promise<unknown>[] = [];
        const res = await call(db, 'DELETE', `/api/${item}s/P/tabs/t2`, {
          waitUntil: (p) => void pending.push(p),
        });
        expect(res.status).toBe(204);
        await Promise.all(pending);
        expect(f.index.revoked).toEqual(['AAAA2222']);
        expect(db.sql.prepare("SELECT id FROM tabs WHERE id = 't2'").get()).toBeUndefined();
      });
    });

    describe('the item list', () => {
      it("is a 400 without a caller, and the caller's items as summaries", async () => {
        const db = f.sqliteD1();
        const list = (owner: string | null) =>
          f.handleItemList(f.makeTestRouteContext('GET', `/api/${item}s`, { env: db.env, owner }));
        expect((await list(null)).status).toBe(400);
        f.index.items = [
          {
            id: 'A',
            app: f.app,
            ownerId: 'owner',
            teamId: null,
            folderId: null,
            title: 'Roadmap',
            source: null,
            intent: null,
            summary: { elements: 3, comments: 1, bytes: 10, empty: false },
            sharedVia: null,
            createdAt: 1,
            updatedAt: 2,
            trashedAt: null,
          },
        ];
        const res = await list('owner');
        expect(res.status).toBe(200);
        expect(await res.json()).toMatchObject({
          [`${item}s`]: [{ id: 'A', name: 'Roadmap', ownerId: 'owner', savedAt: 2, createdAt: 1 }],
        });
      });
    });
  });
}
