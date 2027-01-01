import { FLUSH_RETRY_MS, recordItemEditor, type OutboxTable } from '@liveworkspace/index-app';
import {
  CONTENT_RULE,
  IndexError,
  type IndexAppClient,
  type ItemSummary,
} from '@liveworkspace/index-client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Bound, ItemNoun, StoreBinding, TestElement, TestEnv, TestTab } from './bindings';
import { fakeIndex, outboxKit, T0 } from './outbox-kit';

// An item's outbox (liveworkspace/docs/specs/004-index/one-explorer-contracts.md): what its writes owe the index, the media
// service and accounts, keyed in the write's own transaction and pushed by the room's drain; and the summary a push
// carries.
export function describeOutbox(
  f: ItemNoun &
    StoreBinding & {
      OUTBOX: OutboxTable;
      DRAIN_TABS: number;
      drainOutbox: Bound<
        [env: TestEnv, itemId: string, index: IndexAppClient],
        Promise<{ more: boolean; pushes: number }>
      >;
      readContentSummary: Bound<
        [env: TestEnv, itemId: string],
        Promise<{ summary: { hasContent: boolean; firstTabCount: number | null } }>
      >;
      itemSummaryOf: Bound<[summary: BlankSummary], ItemSummary>;
      upsertTab: Bound<
        [env: TestEnv, itemId: string, tab: TestTab, order: number],
        Promise<unknown>
      >;
      deleteTabRow: Bound<[env: TestEnv, itemId: string, tabId: string], Promise<unknown>>;
      /** A shape the product draws. */
      shape: string;
      /** Whether its comments and actions reach the Inbox. livehuddle has none (docs/specs/002-project-scope/
       *  not-in-livehuddle.md "Comments, actions, links and notes"), and settles a tab's key without a push. */
      inbox: boolean;
      /** Whether a push says who closed an action or a thread. liveplanner's leaves the canvas's out: its comments sit on
       *  cards and Sheet cells, which it tests itself. */
      closers: boolean;
      /** Whether a push carries the tab's name and each action's note and names for the Inbox's rows (livedesign, livesites
       *  and liveplanner; the others' rows are named as they are read). */
      namesRows: boolean;
      /** Whether its summary names the rule its `hasContent` was counted by (livedesign and livesites). */
      contentRule: boolean;
      /** Whether its outbox tells the media service which images it places. */
      images: boolean;
      /** Stands accounts in for the env it answers, and notes each owner's save reported there. */
      reportedSaves: () => { env: object; activity: { userId: string; at?: number }[] };
      /** What the first tab counts when it holds an article and no elements, for a product with writing beside its
       *  elements. */
      articleCount: number | null;
    },
): void {
  const { box, actionOn, start, started, keys } = outboxKit(f);

  describe('the outbox', () => {
    afterEach(() => {
      vi.useRealTimers();
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    });

    it('keeps one edit key per person at their latest write, and reports them all in one batch', async () => {
      const db = started();
      await f.drainOutbox(db.env, 'P', fakeIndex().client);
      const exec = (q: string, ...b: (string | number)[]) => db.sql.prepare(q).run(...b);
      recordItemEditor(exec, f.OUTBOX, 'P', 'user_a', T0 + 1);
      recordItemEditor(exec, f.OUTBOX, 'P', 'user_b', T0 + 2);
      recordItemEditor(exec, f.OUTBOX, 'P', 'user_a', T0 + 3);
      // A person whose id starts like another's keeps their own key.
      recordItemEditor(exec, f.OUTBOX, 'P', 'user_ab', T0 + 4);
      expect(keys(db)).toEqual([
        `edit:user_b@${T0 + 2}`,
        `edit:user_a@${T0 + 3}`,
        `edit:user_ab@${T0 + 4}`,
      ]);

      const failing = fakeIndex((kind) => (kind === 'events' ? new Error('down') : null));
      // A failed push keeps its keys, each waiting a minute for its next try.
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      await f.drainOutbox(db.env, 'P', failing.client);
      vi.setSystemTime(Date.now() + FLUSH_RETRY_MS);
      expect(keys(db)).toHaveLength(3);

      const index = fakeIndex();
      await f.drainOutbox(db.env, 'P', index.client);
      expect(index.events).toEqual([
        [
          { type: 'edited', actorId: 'user_b', at: T0 + 2 },
          { type: 'edited', actorId: 'user_a', at: T0 + 3 },
          { type: 'edited', actorId: 'user_ab', at: T0 + 4 },
        ],
      ]);
      expect(keys(db)).toEqual([]);
    });

    // liveworkspace's onboarding emails read when someone last saved (liveworkspace/docs/specs/003-accounts/accounts.md
    // "Onboarding emails"): the item's owner, reported with its summary, never a guest.
    it("reports the owner's newest save to accounts with the summary", async () => {
      const accounts = f.reportedSaves();
      const db = f.sqliteD1(accounts.env);
      start(db, 'P', 'user_owner');
      start(db, 'G', 'guest_0f5ca4af-9a8a-4a60-be5e-1179e5555880');
      await f.upsertTab(db.env, 'P', { id: 't1', name: 'Board', elements: [actionOn('a')] }, 0);
      await f.upsertTab(db.env, 'G', { id: 't2', name: 'Board', elements: [actionOn('b')] }, 0);
      await f.drainOutbox(db.env, 'P', fakeIndex().client);
      await f.drainOutbox(db.env, 'G', fakeIndex().client);
      expect(accounts.activity).toHaveLength(1);
      expect(accounts.activity[0]!.userId).toBe('user_owner');
      expect(accounts.activity[0]!.at).toBeGreaterThan(0);
    });

    it('keeps the keys of a failed push for the next drain, and drops those the index does not hold', async () => {
      const db = started();
      await f.upsertTab(db.env, 'P', { id: 't1', name: 'Board', elements: [actionOn('a')] }, 0);
      // A failed push keeps its keys, each waiting a minute for its next try.
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      await f.drainOutbox(
        db.env,
        'P',
        fakeIndex((k) => (k === 'summary' ? new Error('down') : null)).client,
      );
      expect(keys(db)).toEqual(['summary:']);
      vi.setSystemTime(Date.now() + FLUSH_RETRY_MS);
      const gone = fakeIndex(() => new IndexError(404, 'not_found'));
      await f.drainOutbox(db.env, 'P', gone.client);
      expect(keys(db)).toEqual([]);
    });

    describe.runIf(f.inbox)('with an Inbox', () => {
      it('keys a tab write in the same transaction, and a drain pushes its Inbox rows and summary and empties it', async () => {
        const db = started();
        await f.upsertTab(db.env, 'P', { id: 't1', name: 'Board', elements: [actionOn('a')] }, 0);
        expect(keys(db)).toEqual(['tab:t1', ...(f.images ? ['images:'] : []), 'summary:']);
        const index = fakeIndex();

        const pushed = await f.drainOutbox(db.env, 'P', index.client);

        expect(pushed).toMatchObject({ more: false, pushes: 2 });
        expect(keys(db)).toEqual([]);
        expect(index.collab).toHaveLength(1);
        expect(index.collab[0]!.tab).toBe('t1');
        expect(index.collab[0]!.push.actions.map((a) => a.actionId)).toEqual(['act-a']);
        // The tab's name and each action's note and names ride along, for the Inbox's rows.
        if (f.namesRows) expect(index.collab[0]!.push.tabName).toBe('Board');
        if (f.namesRows)
          expect(Object.keys(index.collab[0]!.push.actions[0]!)).toEqual(
            expect.arrayContaining(['description', 'assigneeName', 'assignerName']),
          );
        expect(index.summaries[0]!.summary).toMatchObject({
          elements: 1,
          empty: false,
          hasContent: true,
        });
      });

      it.runIf(f.closers)(
        'names who closed an action and who wrote the latest comment, and nobody among several savers',
        async () => {
          const db = started();
          const exec = (q: string, ...b: (string | number)[]) => db.sql.prepare(q).run(...b);
          const done = box('a', {
            action: {
              ...(actionOn('a').action as Record<string, unknown>),
              status: 'done',
              updatedAt: T0 + 5,
            },
            commentThread: {
              resolved: true,
              comments: [
                {
                  id: 'c1',
                  text: 'Done?',
                  authorId: 'user_b',
                  authorName: 'Bea',
                  authorColor: '#000',
                  createdAt: T0,
                },
              ],
            },
          });
          await f.upsertTab(db.env, 'P', { id: 't1', name: 'Board', elements: [done] }, 0);
          recordItemEditor(exec, f.OUTBOX, 'P', 'user_a', T0 + 5);
          const one = fakeIndex();
          await f.drainOutbox(db.env, 'P', one.client);
          expect(one.collab[0]!.push.actions[0]).toMatchObject({
            status: 'done',
            doneById: 'user_a',
            assignerName: 'Owner',
          });
          expect(one.collab[0]!.push.threads[0]).toMatchObject({
            latestAuthorId: 'user_b',
            resolvedById: 'user_a',
          });

          await f.upsertTab(db.env, 'P', { id: 't1', name: 'Board 2', elements: [done] }, 0);
          recordItemEditor(exec, f.OUTBOX, 'P', 'user_a', T0 + 6);
          recordItemEditor(exec, f.OUTBOX, 'P', 'user_b', T0 + 7);
          const two = fakeIndex();
          await f.drainOutbox(db.env, 'P', two.client);
          expect(two.collab[0]!.push.actions[0]).toMatchObject({ doneById: null });
          expect(two.collab[0]!.push.threads[0]).toMatchObject({ resolvedById: null });
        },
      );

      it('pushes an empty collab for a tab that is gone', async () => {
        const db = started();
        await f.upsertTab(db.env, 'P', { id: 't1', name: 'Board', elements: [actionOn('a')] }, 0);
        await f.drainOutbox(db.env, 'P', fakeIndex().client);
        await f.deleteTabRow(db.env, 'P', 't1');
        const index = fakeIndex();
        await f.drainOutbox(db.env, 'P', index.client);
        expect(index.collab).toEqual([{ tab: 't1', push: { threads: [], actions: [] } }]);
      });

      it(`takes at most ${f.DRAIN_TABS} tabs a drain, saying there is more`, async () => {
        const db = started();
        for (let i = 0; i < f.DRAIN_TABS + 5; i++) {
          await f.upsertTab(db.env, 'P', { id: `t${i}`, name: `T${i}`, elements: [] }, i);
        }
        expect(keys(db).filter((k) => k.startsWith('tab:')).length).toBe(f.DRAIN_TABS + 5);
        const index = fakeIndex();
        const first = await f.drainOutbox(db.env, 'P', index.client);
        expect(first.more).toBe(true);
        expect(index.collab).toHaveLength(f.DRAIN_TABS);
        const second = await f.drainOutbox(db.env, 'P', index.client);
        expect(second.more).toBe(false);
        expect(keys(db)).toEqual([]);
      });
    });

    describe.runIf(!f.inbox)('with no Inbox', () => {
      // livehuddle has no Inbox (docs/specs/002-project-scope/not-in-livehuddle.md "Comments, actions, links and notes"):
      // a tab's collab key is settled without a push, so a stored action stays in the canvas and reaches no Inbox.
      it('keys a tab write in the same transaction, and a drain settles its collab key unpushed and pushes the summary', async () => {
        const db = started();
        await f.upsertTab(db.env, 'P', { id: 't1', name: 'Board', elements: [actionOn('a')] }, 0);
        // A new tab also owes the media service the document's images (none here, and no service to tell).
        expect(keys(db)).toEqual(['tab:t1', ...(f.images ? ['images:'] : []), 'summary:']);
        const index = fakeIndex();

        const pushed = await f.drainOutbox(db.env, 'P', index.client);

        expect(pushed).toMatchObject({ more: false, pushes: 1 });
        expect(keys(db)).toEqual([]);
        expect(index.collab).toEqual([]);
        expect(index.summaries[0]!.summary).toMatchObject({
          elements: 1,
          empty: false,
          hasContent: true,
        });
      });

      it('pushes nothing for a tab that is gone either', async () => {
        const db = started();
        await f.upsertTab(db.env, 'P', { id: 't1', name: 'Board', elements: [actionOn('a')] }, 0);
        await f.drainOutbox(db.env, 'P', fakeIndex().client);
        await f.deleteTabRow(db.env, 'P', 't1');
        const index = fakeIndex();
        await f.drainOutbox(db.env, 'P', index.client);
        expect(index.collab).toEqual([]);
        expect(keys(db)).toEqual([]);
      });

      it('settles any number of collab keys in one drain', async () => {
        const db = started();
        for (let i = 0; i < f.DRAIN_TABS + 5; i++) {
          await f.upsertTab(db.env, 'P', { id: `t${i}`, name: `T${i}`, elements: [] }, i);
        }
        expect(keys(db).filter((k) => k.startsWith('tab:')).length).toBe(f.DRAIN_TABS + 5);
        const index = fakeIndex();
        const first = await f.drainOutbox(db.env, 'P', index.client);
        expect(first.more).toBe(false);
        expect(index.collab).toEqual([]);
        expect(keys(db)).toEqual([]);
      });
    });

    describe.runIf(f.images)('with images to report', () => {
      it('tells the media service the images the item places, the whole set, when it changes', async () => {
        const db = f.sqliteD1({ MEDIA_KEY: 'k', MEDIA_URL: 'https://media.test' });
        start(db, 'P', 'owner');
        const synced: unknown[] = [];
        vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
          const req = new Request(input, init);
          if (new URL(req.url).pathname.endsWith('/refs')) synced.push(await req.json());
          return Response.json({ ok: true });
        });
        const picture = (id: string, imageId: string): TestElement => ({
          id,
          type: 'image',
          x: 0,
          y: 0,
          width: 10,
          height: 10,
          imageId,
        });
        await f.upsertTab(
          db.env,
          'P',
          { id: 't1', name: 'A', elements: [picture('p1', 'img-1')] },
          0,
        );
        await f.upsertTab(
          db.env,
          'P',
          { id: 't2', name: 'B', elements: [picture('p2', 'img-1')] },
          1,
        );
        await f.drainOutbox(db.env, 'P', fakeIndex().client);
        expect(synced).toEqual([
          { documents: [{ document: 'P', images: ['img-1'] }], complete: true },
        ]);

        // A save that keeps what the tabs place owes the service nothing.
        synced.length = 0;
        await f.upsertTab(
          db.env,
          'P',
          { id: 't2', name: 'Renamed', elements: [picture('p2', 'img-1')] },
          1,
        );
        expect(keys(db)).not.toContain('images:');
        // A tab that stops placing one sends the whole set again: still img-1 (t1 places it), then none.
        await f.upsertTab(db.env, 'P', { id: 't2', name: 'B', elements: [] }, 1);
        await f.drainOutbox(db.env, 'P', fakeIndex().client);
        await f.upsertTab(db.env, 'P', { id: 't1', name: 'A', elements: [] }, 0);
        await f.drainOutbox(db.env, 'P', fakeIndex().client);
        expect(synced).toEqual([
          { documents: [{ document: 'P', images: ['img-1'] }], complete: true },
          { documents: [{ document: 'P', images: [] }], complete: true },
        ]);
      });
    });
  });

  describe('readContentSummary', () => {
    it('is empty for an item of empty tabs', async () => {
      const db = started();
      await f.upsertTab(db.env, 'P', { id: 't', name: 'T', elements: [] }, 0);
      expect((await f.readContentSummary(db.env, 'P')).summary.hasContent).toBe(false);
    });

    it.runIf(f.articleCount !== null)(
      'counts an article tab with no elements as content',
      async () => {
        const db = started();
        const article = { blocks: [{ id: 'b1', type: 'title', runs: [{ text: 'Notes' }] }] };
        const tab = { id: 'a', name: 'Essay', elements: [], articles: { f1: article } };
        await f.upsertTab(db.env, 'P', tab, 0);
        // An article's writing lives beside the elements, and is still content.
        const { summary } = await f.readContentSummary(db.env, 'P');
        expect(summary).toMatchObject({ hasContent: true, firstTabCount: f.articleCount });
      },
    );

    it('counts a body that is not JSON as content, failing safe', async () => {
      const db = started();
      await f.upsertTab(db.env, 'P', { id: 't', name: 'T', elements: [] }, 0);
      db.sql.exec("UPDATE tabs SET data = '{not json', rev = rev + 1 WHERE id = 't'");
      expect((await f.readContentSummary(db.env, 'P')).summary.hasContent).toBe(true);
    });

    it('says the item is public while its Community post is listed, and pushes the change each way', async () => {
      const db = started();
      await f.upsertTab(db.env, 'P', { id: 't', name: 'T', elements: [box('a')] }, 0);
      const index = fakeIndex();
      await f.drainOutbox(db.env, 'P', index.client);
      expect(index.summaries.at(-1)!.summary).not.toHaveProperty('public');
      db.sql.exec(`INSERT INTO community_post (share_code, author_id, post_id, title)
                 VALUES ('CODE2345', 'owner', 'post1', 'P')`);
      expect(keys(db)).toEqual(['summary:']);
      await f.drainOutbox(db.env, 'P', index.client);
      expect(index.summaries.at(-1)!.summary).toMatchObject({ public: true });
      // The listing heard it is public: nothing changes, nothing is owed.
      db.sql.exec("UPDATE community_post SET sent_state = 'public', checked_at = 5");
      await f.drainOutbox(db.env, 'P', index.client);
      expect(index.summaries.at(-1)!.summary).toMatchObject({ public: true });
      db.sql.exec('UPDATE community_post SET checked_at = 6');
      expect(keys(db)).toEqual([]);
      // Hidden after reports, or taken down: no longer public.
      db.sql.exec('UPDATE community_post SET hidden_at = 7');
      await f.drainOutbox(db.env, 'P', index.client);
      expect(index.summaries.at(-1)!.summary).not.toHaveProperty('public');
      db.sql.exec('UPDATE community_post SET hidden_at = NULL');
      db.sql.exec('DELETE FROM community_post');
      await f.drainOutbox(db.env, 'P', index.client);
      expect(index.summaries.at(-1)!.summary).not.toHaveProperty('public');
    });
  });

  // The index's daily empty clean-up reads `hasContent` (liveworkspace/apps/index/src/purge.ts sweepEmpty).
  describe('itemSummaryOf', () => {
    it('tells the index whether any tab holds anything', () => {
      const blank = { firstTabCount: null, tabCounts: {}, stats: null, hasContent: false };
      expect(f.itemSummaryOf(blank)).toMatchObject({
        empty: true,
        hasContent: false,
        ...(f.contentRule ? { contentRule: CONTENT_RULE } : {}),
      });
      expect(f.itemSummaryOf({ ...blank, firstTabCount: 0, hasContent: true })).toMatchObject({
        empty: true,
        hasContent: true,
      });
    });
  });
}

type BlankSummary = {
  firstTabCount: number | null;
  tabCounts: Record<string, number>;
  stats: null;
  hasContent: boolean;
};
