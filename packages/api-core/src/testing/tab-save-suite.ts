import { tabSaveDigest } from '@liveworkspace/api-schema/tab-delta';
import { TAB_SAVE_CHANGES_HEADER } from '@liveworkspace/api-schema/tab-save-changes';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Bound, SqliteD1, TestElement, TestTab } from './bindings';
import { describeClosingSave } from './closing-save-suite';
import { OWNER, type TabSaveKit } from './tab-save-kit';

type Page = { id: string };

// The editor's whole-tab save, over `tabSaveKit` (each product's docs/specs/024-agents/blueprints/agent-changesets.md
// "The tab PUT"): refused to tokens, merged with the changesets the saver had not seen, written at the revision it
// read.
export function describeTabSave<Db extends SqliteD1, El extends { id: string }>(
  product: TabSaveKit<Db, El>,
  f: {
    /** How long a changeset is merged for an editor that doesn't say what it has seen. */
    mergeWindowMs: number;
    /** The store's D1 of a test database. */
    storeOf: Bound<[db: SqliteD1], D1Database>;
    /** What an element holds that the schema gate refuses. */
    malformed: object;
    /** What a token is told to do instead of saving a whole tab. */
    tokenRefusal: string;
    /** Who a tab-scoped link is held by here: a guest, or somebody signed in. */
    visitor: { owner: string; accountUserId?: string; verifiedUserId?: string };
    /** Whether a workbench opens the item. */
    workbenches: boolean;
    /** Whether a tab's elements place uploaded images. */
    images: boolean;
    /** Whether the item keeps a component library. */
    components: boolean;
    /** Whether a new comment on an element is kept. */
    elementComments: boolean;
    /** How a tab's pages merge by id, where it has them: the header a save says its changes in, and a page. */
    pages: {
      changes: Bound<[before: TestTab, after: TestTab], string | null>;
      page: (id: string) => Page;
      /** Whether a page may be an article, merged a paragraph at a time. */
      articles: boolean;
    } | null;
  },
): void {
  // The suite makes its own elements, whatever the product's own element type is.
  const kit = product as unknown as TabSaveKit;
  const { item, box, call, grantAt, itemWith, storedTab, stored, revOf, recordAdd, save } = kit;
  const { handleItems, makeTestRouteContext, sqliteD1 } = kit;
  const { mergeWindowMs, storeOf, malformed, tokenRefusal, workbenches } = f;
  const { images, components, elementComments, pages } = f;

  /** A tab-scoped link's save of tab t1; an image it uploaded is `user_v`'s. */
  const scopedSave = (db: SqliteD1, body: object, visitor = f.visitor) =>
    handleItems(
      makeTestRouteContext('PUT', `/api/${item}s/D/tabs/t1`, {
        env: db.env,
        ...visitor,
        grant: { ...grantAt('edit', 't1'), sub: visitor.accountUserId ?? 'link:abc' },
        body,
      }),
    );

  afterEach(() => vi.restoreAllMocks());

  describe('the tab PUT', () => {
    // A malformed element is refused by the schema gate like any other, never thrown on by the migrations that run
    // before it.
    it('refuses a malformed element as an invalid tab, not a server error', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const db = await itemWith([box('a')]);
      const bad = { ...box('s'), ...malformed };
      const res = await save(db, [box('a'), bad]);
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: 'bad_request', message: 'invalid tab' });
      expect(stored(db).map((e) => e.id)).toEqual(['a']);
    });

    it('refuses an API token with use_changesets, naming the route, before reading anything', async () => {
      const info = vi.spyOn(console, 'info').mockImplementation(() => {});
      const db = await itemWith([box('a')]);
      const res = await call(db, 'PUT', `/api/${item}s/D/tabs/t1`, {
        body: { id: 't1', name: 'Board', elements: [] },
        token: true,
      });
      expect(res.status).toBe(405);
      expect(await res.json()).toEqual({
        error: 'use_changesets',
        message: tokenRefusal,
      });
      expect(stored(db).map((e) => e.id)).toEqual(['a']);
      expect(info).toHaveBeenCalledWith('[changeset] whole-tab-refused', {
        [`${item}Id`]: 'D',
        tabId: 't1',
        tokenId: 'tok_1',
      });
    });

    if (workbenches) {
      // docs/specs/024-agents/agent-changesets.md: a workbench session is a person's editor, not a token, so its
      // whole-tab save goes through as the owner's own.
      it('saves a workbench session tab as a person editor would', async () => {
        const db = await itemWith([box('a')]);
        const res = await handleItems(
          makeTestRouteContext('PUT', `/api/${item}s/D/tabs/t1`, {
            env: db.env,
            owner: OWNER,
            accountUserId: null,
            verifiedUserId: OWNER,
            token: null,
            workbench: { sessionId: 's', ownerId: OWNER, [`${item}Id`]: 'D' },
            body: { id: 't1', name: 'Board', elements: [box('a'), box('b')] },
          }),
        );
        expect(res.status).toBe(200);
        expect(stored(db).map((e) => e.id)).toEqual(['a', 'b']);
      });
    }

    it('answers the new revision and strips record fields from the body', async () => {
      vi.spyOn(console, 'info').mockImplementation(() => {});
      const db = await itemWith([box('a')]);
      const res = await save(
        db,
        [box('a', 'b')],
        {},
        { rev: 99, [`${item}Id`]: 'X', orderIndex: 7, updatedAt: 1 },
      );
      expect(res.status).toBe(200);
      const { tab } = await res.json<{
        tab: Record<string, unknown>;
      }>();
      expect(tab).toMatchObject({ rev: 2, [`${item}Id`]: 'D', orderIndex: 0 });
      const data = storedTab(db);
      expect(data).not.toHaveProperty('rev');
      expect(data).not.toHaveProperty(`${item}Id`);
    });

    it('merges a changeset the saver had not seen, and logs it', async () => {
      const info = vi.spyOn(console, 'info').mockImplementation(() => {});
      const db = await itemWith([box('a')]);
      const seen = revOf(db);
      recordAdd(db, box('n'));
      const res = await save(db, [box('a', 'edited')], { 'X-Changeset-Seen': String(seen) });
      expect(res.status).toBe(200);
      expect(stored(db).map((e) => [e.id, e.label])).toEqual([
        ['a', 'edited'],
        ['n', 'n'],
      ]);
      expect(info).toHaveBeenCalledWith(
        '[changeset] merged-on-save',
        expect.objectContaining({ [`${item}Id`]: 'D', tabId: 't1', elements: 1 }),
      );
    });

    it('merges nothing the saver has already seen', async () => {
      vi.spyOn(console, 'info').mockImplementation(() => {});
      const db = await itemWith([box('a')]);
      const rev = recordAdd(db, box('n'));
      await save(db, [box('a')], { 'X-Changeset-Seen': String(rev) });
      expect(stored(db).map((e) => e.id)).toEqual(['a']);
    });

    it('without the header (an older editor), merges the last 10 minutes only', async () => {
      vi.spyOn(console, 'info').mockImplementation(() => {});
      const db = await itemWith([box('a')]);
      recordAdd(db, box('old'), Date.now() - mergeWindowMs - 1000);
      recordAdd(db, box('recent'));
      await save(db, [box('a')]);
      expect(stored(db).map((e) => e.id)).toEqual(['a', 'recent']);
    });

    it('reads an unparsable header as absent, and logs it', async () => {
      vi.spyOn(console, 'info').mockImplementation(() => {});
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const db = await itemWith([box('a')]);
      recordAdd(db, box('recent'));
      await save(db, [box('a')], { 'X-Changeset-Seen': 'soon' });
      expect(stored(db).map((e) => e.id)).toEqual(['a', 'recent']);
      expect(warn).toHaveBeenCalledWith(
        '[changeset] seen-invalid',
        expect.objectContaining({ length: 4 }),
      );
    });

    it('repeats a lost race once, merging what won, then answers tab_busy', async () => {
      vi.spyOn(console, 'info').mockImplementation(() => {});
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const db = await itemWith([box('a')]);
      const seen = String(revOf(db));
      // A changeset lands between the save's read and its write, once.
      const d1 = storeOf(db);
      const batch = d1.batch.bind(d1);
      let interleave = 1;
      d1.batch = async (statements: D1PreparedStatement[]) => {
        // Only a tab write meets the race: the item's reads (its outline, the outbox drain) batch too.
        const writesTab = statements.some((st) =>
          /INSERT INTO tabs\b/.test((st as unknown as { query: string }).query),
        );
        if (writesTab && interleave > 0) {
          interleave -= 1;
          recordAdd(db, box(`raced${interleave}`));
        }
        return batch(statements) as never;
      };
      expect((await save(db, [box('a', 'mine')], { 'X-Changeset-Seen': seen })).status).toBe(200);
      expect(stored(db).map((e) => e.id)).toEqual(['a', 'raced0']);

      interleave = 5;
      expect((await save(db, [box('a')], { 'X-Changeset-Seen': seen })).status).toBe(409);
    });
  });

  describe('the tab read', () => {
    it('carries the revision in the body and as a weak ETag', async () => {
      vi.spyOn(console, 'info').mockImplementation(() => {});
      const db = await itemWith([box('a')]);
      await save(db, [box('a', 'b')]);
      const res = await call(db, 'GET', `/api/${item}s/D/tabs/t1`);
      expect(res.headers.get('ETag')).toBe('W/"2"');
      expect((await res.json<{ tab: { rev: number } }>()).tab.rev).toBe(2);
    });
  });

  // Each item stores its own tabs (its Durable Object), so a tab id is the item's own: a save makes a new tab or
  // revises one of this item's.
  describe('a tab id', () => {
    it('still saves a brand new tab, and the owner keeps saving their own', async () => {
      const db = await itemWith([box('a')]);
      const fresh = await call(db, 'PUT', `/api/${item}s/D/tabs/t2`, {
        body: { id: 't2', name: 'Second', elements: [box('b')] },
      });
      expect(fresh.status).toBeLessThan(300);
      const again = await call(db, 'PUT', `/api/${item}s/D/tabs/t1`, {
        body: { id: 't1', name: 'Board', elements: [box('a', 'Edited')] },
      });
      expect(again.status).toBeLessThan(300);
    });
  });

  // docs/specs/013-workspace/tab-scoped-share-links.md "A tab's name is structure": a tab-scoped editor's
  // whole-tab save keeps the stored name, whatever name it carries.
  describe('a tab-scoped whole-tab save', () => {
    it('saves the content and keeps the stored name', async () => {
      const db = await itemWith([]);
      const res = await scopedSave(db, { id: 't1', name: 'Renamed', elements: [box('a')] });
      expect(res.status).toBe(200);
      expect((await res.json<{ tab: { name: string } }>()).tab.name).toBe('Board');
      expect(db.sql.prepare("SELECT name FROM tabs WHERE id = 't1'").get()).toEqual({
        name: 'Board',
      });
      expect(stored(db).map((e) => e.id)).toEqual(['a']);
    });

    // A connected tab's own name (liveworkspace/docs/specs/004-index/connected-tabs.md "A tab's own name"): the file's name
    // kept beside it is structure too, so a tab-scoped save neither writes nor drops it.
    it("keeps the stored file name beside a connected tab's own, writing none it lacks", async () => {
      const saved = async (storedTargetName: string | null) => {
        const db = await itemWith([]);
        if (storedTargetName !== null)
          db.sql
            .prepare("UPDATE tabs SET data = ?, rev = rev + 1 WHERE id = 't1'")
            .run(JSON.stringify({ ...storedTab(db), targetName: storedTargetName }));
        const res = await scopedSave(db, {
          id: 't1',
          name: 'Board',
          elements: [],
          targetName: 'Forged',
        });
        expect(res.status).toBe(200);
        return storedTab(db);
      };
      expect(await saved(null)).not.toHaveProperty('targetName');
      expect((await saved('Launch plan')).targetName).toBe('Launch plan');
    });

    // Only the one-tab link is held to it: an Editor's own rename of a connected tab is a whole-tab save too.
    it("stores and drops the file name on an owner's save and a full editor's", async () => {
      const editor = {
        ...f.visitor,
        grant: { ...grantAt('edit'), sub: f.visitor.accountUserId ?? 'link:abc' },
      };
      for (const as of ['owner', 'editor']) {
        const db = await itemWith([]);
        const put = (extra: object) =>
          as === 'owner'
            ? save(db, [], {}, extra)
            : handleItems(
                makeTestRouteContext('PUT', `/api/${item}s/D/tabs/t1`, {
                  env: db.env,
                  ...editor,
                  body: { id: 't1', name: 'Board', elements: [], ...extra },
                }),
              );
        expect((await put({ targetName: 'Launch plan' })).status, as).toBe(200);
        expect(storedTab(db).targetName, as).toBe('Launch plan');
        expect((await put({})).status, as).toBe(200);
        expect(storedTab(db), as).not.toHaveProperty('targetName');
      }
    });

    // A tab-scoped editor's save never makes a tab: its tab deleted while its editor was open reads as
    // missing (docs/specs/013-workspace/tab-scoped-share-links.md) rather than coming back.
    it('answers 404 when its tab was deleted, and never recreates it', async () => {
      vi.spyOn(console, 'info').mockImplementation(() => {});
      const db = await itemWith([box('a')]);
      db.sql.prepare("DELETE FROM tabs WHERE id = 't1'").run();
      const res = await scopedSave(db, { id: 't1', name: 'Back again', elements: [box('a')] });
      expect(res.status).toBe(404);
      expect(db.sql.prepare("SELECT id FROM tabs WHERE id = 't1'").get()).toBeUndefined();
    });

    if (images) {
      // docs/specs/009-elements/images.md "A tab-scoped writer places only its own pictures": an image id only another
      // tab places, written into a scoped save, is dropped, so the tab never references it and the byte read never
      // serves it to the link. Its tab's own images and the writer's own uploads stay.
      it('drops an image id its tab did not place and the writer did not upload', async () => {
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
        const db = await itemWith([image('k', ON_TAB)]);
        db.sql
          .prepare('INSERT INTO image_owners (image_id, owner_id) VALUES (?, ?), (?, ?), (?, ?)')
          .run(MINE, 'user_v', THEIRS, OWNER, ON_TAB, OWNER);
        const res = await scopedSave(
          db,
          {
            id: 't1',
            name: 'Board',
            elements: [image('k', ON_TAB), image('m', MINE), image('x', THEIRS)],
          },
          { ...f.visitor, owner: 'user_v' },
        );
        expect(res.status).toBe(200);
        expect(stored(db).map((e) => e.id)).toEqual(['k', 'm']);
        const refs = db.sql
          .prepare("SELECT image_id FROM image_refs WHERE tab_id = 't1' ORDER BY image_id")
          .all()
          .map((r) => r.image_id);
        expect(refs).toEqual([MINE, ON_TAB]);
        // The owner's own save places any image.
        const own = await call(db, 'PUT', `/api/${item}s/D/tabs/t1`, {
          body: { id: 't1', name: 'Board', elements: [image('k', ON_TAB), image('x', THEIRS)] },
        });
        expect(own.status).toBe(200);
        expect(stored(db).map((e) => e.id)).toEqual(['k', 'x']);
      });
    }

    if (components) {
      // A tab-scoped Editor's save places only mains its tab already uses (docs/specs/009-elements/components.md
      // "Reads"): an instance naming another tab's main (or one another item holds) is dropped, so the main never
      // becomes its tab's and is never served to it.
      it("drops a tab-scoped editor's instance of a main its tab did not use", async () => {
        const instance = (id: string, componentId: string): TestElement => ({
          id,
          type: 'shape',
          shape: 'instance',
          componentId,
          x: 0,
          y: 0,
          width: 10,
          height: 10,
        });
        const db = sqliteD1();
        const made = await call(db, 'POST', `/api/${item}s`, {
          body: {
            id: 'D',
            name: 'Board',
            tabs: [
              { id: 't1', name: 'Board', elements: [instance('i1', 'c1')] },
              { id: 't2', name: 'Secret', elements: [instance('i2', 'c2')] },
            ],
          },
        });
        expect(made.status).toBe(201);
        const scopedWith = (elements: TestElement[]) =>
          scopedSave(db, { id: 't1', name: 'Board', elements });
        const res = await scopedWith([
          instance('i1', 'c1'),
          box('a'),
          instance('i3', 'c2'),
          instance('i4', 'c_other_item'),
        ]);
        expect(res.status).toBe(200);
        expect(stored(db).map((e) => e.id)).toEqual(['i1', 'a']);
        const refs = db.sql
          .prepare(
            "SELECT component_id FROM component_refs WHERE tab_id = 't1' ORDER BY component_id",
          )
          .all();
        expect(refs).toEqual([{ component_id: 'c1' }]);
        // A main its own tab made (its ref recorded at the make) is placed.
        db.sql
          .prepare("INSERT INTO component_refs (tab_id, component_id) VALUES ('t1', 'c7')")
          .run();
        expect((await scopedWith([instance('i1', 'c1'), instance('i5', 'c7')])).status).toBe(200);
        expect(stored(db).map((e) => e.id)).toEqual(['i1', 'i5']);
        // The owner's save places any main.
        const own = await call(db, 'PUT', `/api/${item}s/D/tabs/t1`, {
          body: { id: 't1', name: 'Board', elements: [instance('i1', 'c1'), instance('i6', 'c2')] },
        });
        expect(own.status).toBe(200);
        expect(stored(db).map((e) => e.id)).toEqual(['i1', 'i6']);
      });
    }
  });

  if (elementComments) {
    describe('comments in a tab PUT', () => {
      // docs/specs/014-identity/auth-and-guest-access.md: a comment's author is the server's word, whether or not its
      // writer has a profile (here there is no accounts Worker).
      const thread = (comments: object[]) => ({
        ...box('a'),
        commentThread: { comments, resolved: false },
      });
      const bobs = {
        id: 'c1',
        text: 'Ship it',
        createdAt: 1,
        authorName: 'Bob',
        authorColor: '#111111',
        authorId: 'user_bob',
      };

      it("keeps someone else's comment and credits a new one to the writer, with no profile", async () => {
        vi.spyOn(console, 'info').mockImplementation(() => {});
        const db = await itemWith([thread([bobs])]);
        const forged = {
          id: 'c2',
          text: 'Delete it all',
          createdAt: 2,
          authorName: 'Alice',
          authorColor: '#222222',
          authorId: 'user_alice',
          tokenId: 'tok_x',
        };
        const res = await save(db, [
          thread([{ ...bobs, text: 'Never ship', authorName: 'Eve' }, forged]),
        ]);
        expect(res.status).toBe(200);
        const comments = (
          stored(db)[0] as unknown as { commentThread: { comments: Record<string, unknown>[] } }
        ).commentThread.comments;
        expect(comments[0]).toMatchObject({
          text: 'Ship it',
          authorName: 'Bob',
          authorId: 'user_bob',
        });
        expect(comments[1]).toMatchObject({
          text: 'Delete it all',
          authorId: OWNER,
          authorName: 'Alice',
        });
        expect(comments[1]).not.toHaveProperty('tokenId');
      });
    });
  }

  if (pages) {
    // Two Editors' saves from one baseline (docs/specs/012-collaboration/collab-race-hardening.md "A save is merged with
    // the stored tab"): each says how it changed the pages, and the second never erases the first (Work Tracker #669).
    describe('a save merged over the stored tab by id', () => {
      const { changes, page, articles } = pages;
      const tabWith = (pages: Page[], extra: object = {}): TestTab => ({
        id: 't1',
        name: 'Board',
        elements: [box('a')],
        pages,
        ...extra,
      });
      const pagesOf = (db: SqliteD1) => storedTab<{ pages: Page[] }>(db).pages.map((p) => p.id);
      const saveOver = (db: SqliteD1, before: TestTab, after: TestTab) =>
        save(db, after.elements, { [TAB_SAVE_CHANGES_HEADER]: changes(before, after)! }, after);

      it('keeps both pages two Editors added at once (#669)', async () => {
        const db = await itemWith([box('a')]);
        const base = tabWith([page('p1')]);
        await save(db, base.elements, {}, base);
        expect((await saveOver(db, base, tabWith([page('p1'), page('pA')]))).status).toBe(200);
        expect((await saveOver(db, base, tabWith([page('p1'), page('pB')]))).status).toBe(200);
        expect(pagesOf(db)).toEqual(['p1', 'pA', 'pB']);
      });

      // delta-saves.md "A save nobody answered": what is stored is still the page's own save, merged as it was.
      it('takes a closing save behind its own save, whose pages it merged', async () => {
        const db = await itemWith([box('a')]);
        const flow = { kind: 'article', flow: 'f1' };
        const words = (text: string) =>
          articles
            ? { articles: { f1: { blocks: [{ id: 'b1', type: 'paragraph', runs: [{ text }] }] } } }
            : {};
        const made = tabWith([{ ...page('p1'), ...(articles ? flow : {}) }], words('one'));
        await save(db, made.elements, {}, made);
        // As a page reads it: some products store a page in a newer shape than an older editor sent.
        const base: TestTab = { ...made, ...storedTab<{ pages: Page[] }>(db) };
        const pagesNow = [...(base.pages as Page[]), page('p2')];
        const own = { ...base, pages: pagesNow, ...words('two') };
        const last = { ...base, pages: pagesNow, ...words('three'), theme: 'last' };
        expect((await saveOver(db, base, own)).status).toBe(200);
        const closing = {
          'X-Tab-Base-Rev': String(revOf(db)),
          'X-Tab-Base-Digest': tabSaveDigest(own),
          ...(changes(base, last) ? { [TAB_SAVE_CHANGES_HEADER]: changes(base, last)! } : {}),
        };
        expect((await save(db, last.elements, closing, last)).status).toBe(200);
        expect(pagesOf(db)).toEqual(['p1', 'p2']);
      });

      it('stores an unreadable header as sent, and says so', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const db = await itemWith([box('a')]);
        await save(db, [box('a')], {}, { pages: [page('p1')] });
        await save(
          db,
          [box('a')],
          { [TAB_SAVE_CHANGES_HEADER]: 'nonsense' },
          { pages: [page('p2')] },
        );
        expect(pagesOf(db)).toEqual(['p2']);
        expect(warn).toHaveBeenCalledWith('[tab-save] changes-invalid', {
          [`${item}Id`]: 'D',
          tabId: 't1',
          length: 8,
        });
      });

      if (articles) {
        it("keeps both people's words in different paragraphs of one article (#670)", async () => {
          const db = await itemWith([box('a')]);
          const para = (id: string, text: string) => ({ id, type: 'paragraph', runs: [{ text }] });
          const page = { id: 'p1', orientation: 'portrait', kind: 'article', flow: 'f1' };
          const base = tabWith([page], {
            articles: { f1: { blocks: [para('b1', 'Intro'), para('b2', 'Body')] } },
          });
          await save(db, base.elements, {}, base);
          const gwen = tabWith([page], {
            articles: { f1: { blocks: [para('b1', 'AAA from Gwen'), para('b2', 'Body')] } },
          });
          const hugo = tabWith([page], {
            articles: {
              f1: { blocks: [para('b1', 'Intro'), para('b2', 'Body'), para('b3', 'New line A')] },
            },
          });
          await saveOver(db, base, gwen);
          await saveOver(db, base, hugo);
          const { blocks } = storedTab<{ articles: { f1: { blocks: ReturnType<typeof para>[] } } }>(
            db,
          ).articles.f1;
          expect(blocks.map((b) => b.runs[0]!.text)).toEqual([
            'AAA from Gwen',
            'Body',
            'New line A',
          ]);
        });
      }
    });
  }

  describeClosingSave(product);

  // docs/specs/006-document/delta-saves.md "A save over a newer copy".
  describe('a save that names the copy it was made over', () => {
    it('is refused once someone else has saved since, and nothing is written', async () => {
      vi.spyOn(console, 'info').mockImplementation(() => {});
      const db = await itemWith([box('a')]);
      const read = String(revOf(db));
      expect((await save(db, [box('a'), box('theirs')])).status).toBe(200);
      const res = await save(db, [box('mine')], { 'X-Tab-Base-Rev': read });
      expect(res.status).toBe(409);
      expect(await res.json()).toEqual({ error: 'stale_base' });
      expect(stored(db).map((e) => e.id)).toEqual(['a', 'theirs']);
    });

    it('is stored over the copy it names, and with no or an unreadable revision as before', async () => {
      const db = await itemWith([box('a')]);
      const now = { 'X-Tab-Base-Rev': String(revOf(db)) };
      expect((await save(db, [box('b')], now)).status).toBe(200);
      expect((await save(db, [box('c')], { 'X-Tab-Base-Rev': 'x' })).status).toBe(200);
      expect((await save(db, [box('d')])).status).toBe(200);
      expect(stored(db).map((e) => e.id)).toEqual(['d']);
    });
  });
}
