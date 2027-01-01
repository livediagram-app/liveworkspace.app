import { describe, expect, it, vi } from 'vitest';
import type { Bound, TestEnv } from './bindings';
import { imageRoutes, type ImageBindings, type ImageCallOptions } from './image-routes-kit';

// What a gallery says about where its pictures are used (docs/specs/009-elements/images.md): each picture's items in
// every app, and which ones an item's editor may offer to delete.
export function describeImageUsage(
  f: ImageBindings & {
    /** Whether the usage read is the item apps' own (it leaves out an item someone else owns, and answers `unknown` when
     *  there is no index to ask) or livedesign's and livesites' (whoever's items, each image `unchecked`). */
    ownItemsOnly: boolean;
    /** Pushes what a store's own tabs place to the media service, as the item's room drains it: given by a product with
     *  pages of writing, which are tested for every place a page can hold a picture. */
    drainOutbox: Bound<[env: TestEnv, itemId: string, index: null], Promise<unknown>> | null;
  },
): void {
  const { app, otherApp, ownItemsOnly } = f;
  const here = `${app}.app`;
  // A third product, neither this one nor the other.
  const thirdApp = ['livediagram', 'livedesign', 'liveplanner'].find(
    (name) => name !== app && name !== otherApp,
  )!;
  describe('usage', () => {
    const { db, call, mediaImages, references, index } = imageRoutes(f);

    // Whoever's items the index answers are named; a product that names only the owner's own says so.
    it('maps each image to the items that place it, once each, by name', async () => {
      mediaImages('user_ada', ['a', 'b']);
      references(
        [here, 'Z', 'a'],
        [here, 'A', 'a'],
        [here, 'A', 'b'],
        [here, 'theirs', 'a'],
        [here, 'trashed', 'b'],
      );
      index({
        Z: { title: 'Zebra', app },
        A: { title: 'Apple', app },
        theirs: { title: 'Theirs', app, ownerId: 'user_bob' },
        trashed: { title: 'Gone', app, trashedAt: 1 },
      });
      expect(await (await call('GET', '/api/images/usage')).json()).toEqual({
        usage: {
          a: [
            { id: 'A', name: 'Apple', app },
            ...(ownItemsOnly ? [] : [{ id: 'theirs', name: 'Theirs', app }]),
            { id: 'Z', name: 'Zebra', app },
          ],
          // In the Trash: still a use, marked, since a restore would bring the picture back.
          b: [
            { id: 'A', name: 'Apple', app },
            { id: 'trashed', name: 'Gone', app, trashed: true },
          ],
        },
        unchecked: [],
        library: [],
      });
    });

    // An image placed only in a livedocuments document read "Not used" elsewhere: the gallery lists every app's images
    // but counted only its own items.
    it("counts another app's items: the gallery lists every app's images", async () => {
      mediaImages('user_ada', ['a', 'b']);
      references(
        [here, 'P', 'a'],
        [`${otherApp}.app`, 'D', 'a'],
        [`${otherApp}.app`, 'gone', 'b'],
        [`${thirdApp}.app`, 'T', 'b'],
      );
      index({
        P: { title: 'Poster', app },
        D: { title: 'Brief', app: otherApp },
        T: { title: 'Board', app: thirdApp, trashedAt: 1 },
      });
      expect(await (await call('GET', '/api/images/usage')).json()).toEqual({
        usage: {
          a: [
            { id: 'D', name: 'Brief', app: otherApp },
            { id: 'P', name: 'Poster', app },
          ],
          b: [{ id: 'T', name: 'Board', app: thirdApp, trashed: true }],
        },
        unchecked: [],
        library: [],
      });
    });

    // Work Tracker 1128: a picture only a Library item holds read "Not used", inviting its deletion.
    it('lists a picture only a Library item holds as held, apart from the items', async () => {
      mediaImages('user_ada', ['a', 'b']);
      references(['library', 'item1', 'a'], [here, 'C', 'b']);
      index({ C: { title: 'Board', app } });
      expect(await (await call('GET', '/api/images/usage')).json()).toEqual({
        usage: { b: [{ id: 'C', name: 'Board', app }] },
        unchecked: [],
        library: ['a'],
      });
    });

    it('marks an image unchecked, never unused, when the index lookup fails', async () => {
      mediaImages('user_ada', ['a']);
      references([here, 'X', 'a']);
      f.indexFor.mockReturnValue({ lookupItems: vi.fn().mockRejectedValue(new Error('down')) });
      expect(await (await call('GET', '/api/images/usage')).json()).toEqual({
        usage: {},
        unchecked: ['a'],
        library: [],
      });
    });

    it('says it could not check when the index cannot be reached at all', async () => {
      mediaImages('user_ada', ['a']);
      references([here, 'X', 'a']);
      f.indexFor.mockReturnValue(null);
      expect(await (await call('GET', '/api/images/usage')).json()).toEqual({
        usage: {},
        library: [],
        ...(ownItemsOnly ? { unchecked: [], unknown: true } : { unchecked: ['a'] }),
      });
    });

    it('answers an empty map, without the index, when nothing places them', async () => {
      const lookupItems = vi.fn();
      f.indexFor.mockReturnValue({ lookupItems });
      expect(await (await call('GET', '/api/images/usage')).json()).toEqual({
        usage: {},
        unchecked: [],
        library: [],
      });
      expect(lookupItems).not.toHaveBeenCalled();
    });

    describe.runIf(f.drainOutbox)('pages of writing', () => {
      // The owner's report: an image placed in a livedocuments document read "Not used". Each place an item can
      // hold a picture, saved through the item's own write path and pushed from its outbox as the room's drain
      // does, reads as used: an image element on an infographic page, in an article's zone and on a slide, and each
      // kind of page's background picture. livedocuments has no groups or containers, and a table cell holds text
      // only (docs/specs/009-elements/web-components-and-no-groups.md), so these are every place.
      it('reads an image as used from every place an item can hold one', async () => {
        const placed = ['info-el', 'info-bg', 'art-el', 'art-bg', 'slide-el', 'slide-bg'];
        mediaImages('user_ada', placed);
        f.startItem(db().sql, 'doc', 'user_ada');
        const image = (id: string, imageId: string) => ({
          id,
          type: 'image',
          imageId,
          x: 0,
          y: 0,
          width: 100,
          height: 80,
        });
        const background = (imageId: string) => ({
          fill: { kind: 'image', imageId, tone: '#808080' },
        });
        const tabs = [
          {
            id: 'infographic',
            name: 'Infographic',
            pages: [
              {
                id: 'p1',
                orientation: 'portrait',
                kind: 'infographic',
                background: background('info-bg'),
              },
            ],
            elements: [image('e1', 'info-el')],
          },
          {
            id: 'article',
            name: 'Article',
            pages: [
              {
                id: 'p1',
                orientation: 'portrait',
                kind: 'article',
                flow: 'f1',
                background: background('art-bg'),
              },
            ],
            articles: {
              f1: {
                blocks: [
                  { id: 'b1', type: 'paragraph', runs: [{ text: 'Hello' }] },
                  {
                    id: 'z1',
                    type: 'zone',
                    zone: 'object',
                    width: 200,
                    height: 120,
                    at: { page: 'p1', x: 0, y: 40 },
                  },
                ],
              },
            },
            elements: [image('e1', 'art-el')],
          },
          {
            id: 'slides',
            name: 'Slides',
            pages: [
              {
                id: 'p1',
                orientation: 'landscape',
                kind: 'slide',
                background: background('slide-bg'),
              },
            ],
            elements: [image('e1', 'slide-el')],
          },
        ];
        for (const [i, tab] of tabs.entries()) await f.upsertTab(db().env, 'doc', tab, i);
        await f.drainOutbox!(db().env, 'doc', null);
        index({ doc: { title: 'Brief', app } });
        const { usage } = await (
          await call('GET', '/api/images/usage')
        ).json<{
          usage: Record<string, unknown>;
        }>();
        expect(Object.keys(usage).sort()).toEqual([...placed].sort());
        for (const id of placed) expect(usage[id]).toEqual([{ id: 'doc', name: 'Brief', app }]);
      });
    });
  });
}

// docs/specs/009-elements/images.md "Deleting an unused picture": for the products whose editor offers it.
export function describeUnusedImages(
  f: ImageBindings & {
    /** Whether the product opens in a workbench, whose session never gets the offer. */
    workbench: boolean;
  },
): void {
  const { app } = f;
  describe('GET /api/images/unused', () => {
    const { db, call, mediaImages, references } = imageRoutes(f);
    const signedIn = { accountUserId: 'user_ada' };
    const unused = (query: string, opts: ImageCallOptions = signedIn) =>
      call('GET', `/api/images/unused?${query}`, opts);

    // A picture only a kept snapshot names is used: the item's own report counts it, which the service leaves out,
    // and the editor reads only the live tabs, so a revert would bring it back broken (media.md "Unused after a
    // delete").
    it('keeps a picture only a kept snapshot of the item names', async () => {
      mediaImages('user_ada', ['free', 'kept']);
      db()
        .sql.prepare(
          `INSERT INTO snapshots (id, item_id, kind, bytes, chunks, created_at)
           VALUES ('s1', 'd1', 'manual', 1, 1, 1)`,
        )
        .run();
      db()
        .sql.prepare(`INSERT INTO snapshot_chunks (snapshot_id, seq, data) VALUES ('s1', 0, ?)`)
        .run(JSON.stringify({ tabs: [{ elements: [{ type: 'image', imageId: 'kept' }] }] }));
      const res = await unused('d=d1&ids=free,kept');
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ unused: ['free'] });
    });

    it('makes no offer when the item cannot say what it keeps', async () => {
      mediaImages('user_ada', ['free']);
      const room = { retainedImages: () => Promise.reject(new Error('room down')) };
      const env = {
        ...db().env,
        [f.room]: { idFromName: (id: string) => id, get: () => room },
      };
      expect((await unused('d=d1&ids=free', { ...signedIn, env })).status).toBe(503);
    });

    it("answers the caller's own pictures nothing but the asking item uses, in any app", async () => {
      mediaImages('user_ada', ['own', 'free', 'elsewhere', 'held']);
      mediaImages('user_bob', ['theirs']);
      references([`${app}.app`, 'd1', 'own']);
      references(['livedesign.app', 'p1', 'elsewhere']);
      references(['library', 'item-1', 'held']);
      const res = await unused('d=d1&ids=own,free,elsewhere,held,theirs,missing');
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ unused: ['free', 'own'] });
    });

    it('refuses a guest, an API token, a workbench session and no caller', async () => {
      mediaImages('user_ada', ['a']);
      expect((await unused('d=d1&ids=a', { accountUserId: null })).status).toBe(403);
      expect((await unused('d=d1&ids=a', { ...signedIn, token: { id: 't1' } })).status).toBe(403);
      if (f.workbench) {
        const workbench = { scope: 'workspace', ownerId: 'user_ada' };
        expect((await unused('d=d1&ids=a', { ...signedIn, workbench })).status).toBe(403);
      }
      expect((await unused('d=d1&ids=a', { owner: null, accountUserId: null })).status).toBe(400);
    });

    it('refuses a missing item or a malformed list', async () => {
      expect((await unused('ids=a')).status).toBe(400);
      expect((await unused(`d=${'d'.repeat(201)}&ids=a`)).status).toBe(400);
      expect((await unused('d=d1')).status).toBe(400);
      expect((await unused('d=d1&ids=a,,b')).status).toBe(400);
    });

    it('passes on a service that cannot answer', async () => {
      const env = { ...db().env, MEDIA_KEY: 'wrong' };
      expect((await unused('d=d1&ids=a', { ...signedIn, env })).status).toBe(503);
    });
  });
}
