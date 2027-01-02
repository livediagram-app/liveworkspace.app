import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { SqliteD1, TestElement, TestTab } from './bindings';
import type { TabSaveKit } from './tab-save-kit';

/** A write on its way: when it reaches the api and when its answer reaches the page are the test's to say. `body` is
 *  what arrives. */
type Write = {
  method: string;
  body: TestTab;
  arrive: () => Promise<number>;
  answer: () => void;
  fail: (status?: number) => void;
};

/** The calls of the editors' own client that a page makes of its tab (@liveworkspace/workbench lib/api/tab-calls). */
type TabCalls = {
  loadTabRevisioned: (
    ownerId: string,
    itemId: string,
    tabId: string,
    share: null,
    opts: { draft: boolean },
  ) => Promise<{ tab: TestTab; rev: number } | null>;
  saveTab: (
    ownerId: string,
    itemId: string,
    tab: TestTab,
    share: null,
    opts: object,
  ) => Promise<number | null>;
  flushSavesBeacon: (save: object) => void;
  takeDraftReplay: (ownerId: string, itemId: string, tabId: string) => TestTab | null;
  onDraft: (listener: (event: { kind: string }) => void) => () => void;
};
type Client = { createTabCalls: (config: object) => TabCalls };

// Read by path: it is the browser's, so its types are not an api's and no api depends on it.
const CLIENT = new URL('../../../workbench/src/lib/api/tab-calls.ts', import.meta.url).pathname;

/** Times the repeat of the fault runs. */
const REPEATS = 20;

/** A page that closes with its own save still out, as its requests and the product's real tab route meet (each
 *  product's docs/specs/006-*\/delta-saves.md "A save nobody answered"). */
export function describeClosingSave<Db extends SqliteD1, El extends { id: string }>(
  product: TabSaveKit<Db, El>,
): void {
  const kit = product as unknown as TabSaveKit;
  const { item, box, call, itemWith, stored, revOf, recordAdd, save } = kit;
  const tab = (elements: TestElement[], more: object = {}): TestTab => ({
    id: 't1',
    name: 'Board',
    elements,
    ...more,
  });
  const labels = (db: SqliteD1) => stored(db).map((e) => `${e.id}:${String(e.label)}`);

  let client: Client;
  beforeAll(async () => {
    client = (await import(/* @vite-ignore */ CLIENT)) as Client;
  });

  /** One browser on item D. A page's writes wait in `out`; its reads are answered at once. */
  function browser(db: SqliteD1) {
    const drafts = new Map<string, unknown>();
    return () => {
      const out: Write[] = [];
      const told: string[] = [];
      const fetched = (url: string, init: RequestInit = {}): Promise<Response> => {
        const method = init.method ?? 'GET';
        const headers = Object.fromEntries(new Headers(init.headers));
        if (method === 'GET') return call(db, method, url, { headers });
        return new Promise((resolve, reject) => {
          let res: Response | null = null;
          const write: Write = {
            method,
            body: JSON.parse(init.body as string) as TestTab,
            arrive: async () =>
              (res = await call(db, method, url, { headers, body: write.body })).status,
            answer: () => resolve(res!),
            fail: (status) =>
              status ? resolve(new Response(null, { status })) : reject(new TypeError('network')),
          };
          out.push(write);
        });
      };
      const ok = async (res: Response) => {
        if (!res.ok) throw new Error(`failed ${res.status}`);
      };
      const calls = client.createTabCalls({
        core: {
          API_BASE: '/api',
          apiFetch: fetched,
          apiHeaders: async () => ({}),
          expectOk: async (res: Response) => res.json(),
          expectOkOrNull: async (res: Response) => res.json(),
          expectOkVoid: ok,
          apiDelete: async () => {},
          tabForWire: ({ folder: _folder, folderColor: _color, ...rest }: TestTab) => rest,
          saveTimeoutSignal: () => new AbortController().signal,
        },
        itemPath: `${item}s`,
        idKey: `${item}Id`,
        changesetSeenHeader: 'X-Changeset-Seen',
        offline: {
          isOfflineId: async () => false,
          isOfflineIdSync: () => false,
          loadTab: async () => null,
          saveTab: async () => {},
          deleteTab: async () => {},
          flush: () => {},
          recordOpen: async () => {},
        },
        unloadHeaders: () => ({}),
        noGrantWait: null,
        delta: {
          diff: (before: TestElement[], after: TestElement[]) =>
            after
              .filter(
                (e) => JSON.stringify(e) !== JSON.stringify(before.find((b) => b.id === e.id)),
              )
              .map((element) => ({ kind: 'update', element })),
        },
        drafts: {
          read: async (key: string) => drafts.get(key),
          write: (key: string, record: unknown) => void drafts.set(key, record),
          remove: (key: string) => void drafts.delete(key),
        },
      });
      calls.onDraft((event) => told.push(event.kind));
      let saved: TestTab;
      let seen = 0;
      const sent = async (n: number) => {
        await vi.waitFor(() => expect(out.length).toBeGreaterThanOrEqual(n));
        return out[n - 1]!;
      };
      return {
        out,
        told,
        /** Opens the tab: what is stored, or this browser's draft over it. */
        open: async () => {
          const read = (await calls.loadTabRevisioned('me', 'D', 't1', null, { draft: true }))!;
          saved = read.tab;
          seen = read.rev;
          return calls.takeDraftReplay('me', 'D', 't1');
        },
        /** The autosave of the tab with `edited` on it, on its way. */
        autosave: async (edited: TestTab, n = out.length + 1) => {
          void calls
            .saveTab('me', 'D', { ...saved, ...edited }, null, {
              refuseStale: true,
              changesetSeen: seen,
            })
            .catch(() => {});
          return sent(n);
        },
        /** The page closes on the tab with `edited` on it: its last request. */
        close: (edited: TestTab): Write => {
          const next = { ...saved, ...edited };
          calls.flushSavesBeacon({
            ownerId: 'me',
            itemId: 'D',
            shareCode: null,
            changedTabs: [next],
            deletedIds: [],
            loadedTabIds: new Set(['t1']),
            orderChanged: false,
            nameChanged: false,
            name: 'Doc',
            tabs: [next],
            lastSavedTabs: [saved],
            changesetSeen: new Map([['t1', seen]]),
          });
          return out.at(-1)!;
        },
        sent,
      };
    };
  }

  const quiet = () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  };
  /** A page open on `a` and `b`, in its browser. */
  async function opened(elements = [box('a'), box('b')]) {
    quiet();
    const db = await itemWith(elements);
    const visit = browser(db);
    const page = visit();
    await page.open();
    return { db, visit, page };
  }

  describe('a page closing with its own save still out', () => {
    it(`never writes over what someone else saved, and its own edits come back, ${REPEATS} times in a row`, async () => {
      for (let i = 0; i < REPEATS; i++) {
        const { db, visit, page } = await opened();
        // Someone else saves the whole tab, unheard here.
        expect((await save(db, [box('a'), box('b', 'theirs'), box('t')])).status).toBe(200);
        const autosave = await page.autosave(tab([box('a', 'mine'), box('b')]));
        const closing = page.close(tab([box('a', 'mine, last'), box('b')]));
        expect(await autosave.arrive()).toBe(409);
        expect(await closing.arrive()).toBe(409);
        expect(labels(db)).toEqual(['a:a', 'b:theirs', 't:t']);
        const next = visit();
        const back = (await next.open())!;
        expect(back.elements.map((e) => e.label)).toEqual(['mine, last', 'theirs', 't']);
        expect(next.told).toEqual(['replay']);
        const resaved = await next.autosave(back);
        expect(await resaved.arrive()).toBe(200);
        expect(labels(db)).toEqual(['a:mine, last', 'b:theirs', 't:t']);
      }
    });

    it('puts its edits onto what someone else saved, where the page lives on', async () => {
      const { db, page } = await opened([box('a'), box('b'), box('c')]);
      await save(db, [box('a'), box('b', 'theirs'), box('c')], {}, { name: 'Theirs' });
      const autosave = await page.autosave(tab([box('a', 'mine'), box('b'), box('c')]));
      const closing = page.close(tab([box('a', 'mine, last'), box('b')]));
      expect([await autosave.arrive(), await closing.arrive()]).toEqual([409, 409]);
      autosave.answer();
      closing.answer();
      expect(await (await page.sent(3)).arrive()).toBe(200);
      expect(labels(db)).toEqual(['a:mine, last', 'b:theirs']);
      expect(db.sql.prepare("SELECT name FROM tabs WHERE id = 't1'").get()).toEqual({
        name: 'Theirs',
      });
    });

    it("never writes over someone else's name for the tab, though its elements are the same", async () => {
      const { db, visit, page } = await opened();
      const mine = (note: string) => tab([box('a'), box('b')], { note });
      await save(db, [box('a'), box('b')], {}, { name: 'Theirs' });
      const autosave = await page.autosave(mine('one'));
      const closing = page.close(mine('two'));
      expect([await autosave.arrive(), await closing.arrive()]).toEqual([409, 409]);
      const back = await visit().open();
      expect(back).toMatchObject({ name: 'Theirs', note: 'two' });
    });

    it('is stored over its own save, whichever of the two lands first', async () => {
      for (const ownFirst of [true, false]) {
        const { db, visit, page } = await opened();
        const autosave = await page.autosave(tab([box('a', 'one'), box('b')]));
        const closing = page.close(tab([box('a', 'two'), box('b')]));
        if (ownFirst) expect([await autosave.arrive(), await closing.arrive()]).toEqual([200, 200]);
        else expect([await closing.arrive(), await autosave.arrive()]).toEqual([200, 409]);
        expect(labels(db)).toEqual(['a:two', 'b:b']);
        // The draft, kept before either was answered, is in what is stored.
        const next = visit();
        expect(await next.open()).toBeNull();
        expect(next.told).toEqual([]);
      }
    });

    it('is stored over its own save though the api kept the name shorter and a new comment its own way', async () => {
      const { db, page } = await opened();
      const thread = {
        commentThread: {
          resolved: false,
          comments: [
            { authorName: ' Me ', authorColor: 'nope', text: 'hi', id: 'c1', createdAt: 1 },
          ],
        },
      };
      const mine = (label: string) =>
        tab([{ ...box('a', label), ...thread }, box('b')], { name: `${'long '.repeat(60)}end` });
      const autosave = await page.autosave(mine('one'));
      const closing = page.close(mine('two'));
      const [first, last] = [await autosave.arrive(), await closing.arrive()];
      // liveplanner takes no new comment on an element, so what it stored is another tab: refused, and never lost.
      expect(first).toBe(200);
      const kept = 'commentThread' in stored(db)[0]!;
      expect(last).toBe(kept ? 200 : 409);
      expect(stored(db)[0]!.label).toBe(kept ? 'two' : 'one');
    });

    it('loses nothing when its own save fails on the way, stored or not', async () => {
      for (const landed of [true, false])
        for (const status of [undefined, 502]) {
          const { db, visit, page } = await opened();
          const autosave = await page.autosave(tab([box('a', 'one'), box('b'), box('n')]));
          const closing = page.close(tab([box('a', 'two'), box('b')]));
          if (landed) expect(await autosave.arrive()).toBe(200);
          autosave.fail(status);
          expect(await closing.arrive()).toBe(200);
          expect(labels(db)).toEqual(['a:two', 'b:b']);
          expect(await visit().open()).toBeNull();
        }
    });

    it('closing after a save that failed keeps both people’s work', async () => {
      for (const theirs of [true, false]) {
        const { db, visit, page } = await opened();
        const autosave = await page.autosave(tab([box('a', 'one'), box('b')]));
        expect(await autosave.arrive()).toBe(200);
        autosave.fail();
        await new Promise((done) => setTimeout(done, 0));
        if (theirs) await save(db, [box('a', 'one'), box('b', 'theirs')]);
        const closing = page.close(tab([box('a', 'two'), box('b')]));
        expect(await closing.arrive()).toBe(409);
        const next = visit();
        const back = await next.open();
        expect(back!.elements.map((e) => e.label)).toEqual(['two', theirs ? 'theirs' : 'b']);
        expect(next.told).toEqual(['replay']);
      }
    });

    it('comes back over its own save when the api stored something of someone else’s with it', async () => {
      const { visit, page } = await opened([box('a'), box('b'), box('c')]);
      const autosave = await page.autosave(tab([box('a', 'one'), box('b', 'one'), box('n')]));
      const closing = page.close(tab([box('a', 'two'), box('b')]));
      // As a changeset or the room's ledger merged in leaves it: one revision, both people's.
      autosave.body.elements.push(box('t'));
      expect(await autosave.arrive()).toBe(200);
      expect(await closing.arrive()).toBe(409);
      const next = visit();
      const back = (await next.open())!;
      // `a` changed again, `b` and `n` taken back, `c` still deleted, theirs kept: and no warning.
      expect(back.elements.map((e) => `${e.id}:${String(e.label)}`)).toEqual([
        'a:two',
        'b:b',
        't:t',
      ]);
      expect(next.told).toEqual(['replay']);
    });

    it('keeps both of two saves out at once', async () => {
      const { db, visit, page } = await opened();
      const first = await page.autosave(tab([box('a', 'one'), box('b')]));
      const second = await page.autosave(tab([box('a', 'two'), box('b', 'two')]));
      const closing = page.close(tab([box('a', 'three'), box('b', 'two')]));
      expect([await first.arrive(), await second.arrive()]).toEqual([200, 409]);
      expect(await closing.arrive()).toBe(409);
      const next = visit();
      expect((await next.open())!.elements.map((e) => e.label)).toEqual(['three', 'two']);
      expect(next.told).toEqual(['replay']);
      expect(labels(db)).toEqual(['a:one', 'b:b']);
    });

    it('keeps what an AI assistant changed in between, and its own edits', async () => {
      const { db, visit, page } = await opened();
      recordAdd(db, box('ai'));
      const autosave = await page.autosave(tab([box('a', 'one'), box('b')]));
      const closing = page.close(tab([box('a', 'two'), box('b')]));
      expect([await autosave.arrive(), await closing.arrive()]).toEqual([409, 409]);
      expect(labels(db)).toEqual(['a:a', 'b:b', 'ai:ai']);
      const next = visit();
      expect((await next.open())!.elements.map((e) => e.label)).toEqual(['two', 'b', 'ai']);
      expect(next.told).toEqual(['replay']);
    });

    it('never writes over them with a tab too big for a closing page’s request', async () => {
      const filler = Array.from({ length: 120 }, (_, i) => box(`f${i}`, 'x'.repeat(600)));
      const { db, visit, page } = await opened([box('a'), box('b'), ...filler]);
      await save(db, [box('a'), box('b', 'theirs'), ...filler]);
      const autosave = await page.autosave(tab([box('a', 'one'), box('b'), ...filler]));
      const closing = page.close(tab([box('a', 'two'), box('b'), ...filler]));
      expect(closing.method).toBe('POST');
      expect([await autosave.arrive(), await closing.arrive()]).toEqual([409, 409]);
      // Where the page lives on, the whole tab follows, and is refused the same way.
      autosave.answer();
      closing.answer();
      const whole = await page.sent(3);
      expect(await whole.arrive()).toBe(409);
      expect(labels(db).slice(0, 2)).toEqual(['a:a', 'b:theirs']);
      const back = await visit().open();
      expect(back!.elements.slice(0, 2).map((e) => e.label)).toEqual(['two', 'theirs']);
    });

    it('never empties a tab someone else saved', async () => {
      const { db, visit, page } = await opened([box('a')]);
      await save(db, [box('a'), box('t')]);
      const autosave = await page.autosave(tab([]));
      const closing = page.close(tab([], { name: 'Empty' }));
      expect([await autosave.arrive(), await closing.arrive()]).toEqual([409, 409]);
      expect(labels(db)).toEqual(['a:a', 't:t']);
      const back = await visit().open();
      expect(back).toMatchObject({ name: 'Empty' });
      expect(back!.elements.map((e) => e.id)).toEqual(['t']);
    });

    it('is stored as before from a page that sends no digest, or one that cannot be read', async () => {
      for (const digest of [undefined, 'nonsense']) {
        const { db } = await opened();
        await save(db, [box('a'), box('b', 'theirs')]);
        const res = await save(db, [box('a', 'old page'), box('b')], {
          'X-Tab-Base-Rev': String(revOf(db)),
          ...(digest ? { 'X-Tab-Base-Digest': digest } : {}),
        });
        expect(res.status).toBe(200);
        expect(labels(db)).toEqual(['a:old page', 'b:b']);
      }
    });
  });
}
