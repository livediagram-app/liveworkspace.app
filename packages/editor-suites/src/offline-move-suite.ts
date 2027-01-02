import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Bound, TestTab } from './bindings';
import type { StoredRecord, SuiteBackend } from './offline-kit';

// docs/specs/006-document/offline-mode.md "Edits made while it moves" and "Two tabs of one browser": an edit made while an
// item moves between this browser and the server is in the item afterwards, from whichever tab it came. Each test opens
// the editor's own save, load and move code once per browser tab, over one offline store and one stand-in server.

// What this browser keeps of a page that closed on an unsaved edit (each product's `<app>-drafts` database), which every
// tab here shares: on the window, since each tab loads this module again.
const browser = globalThis as { offlineMoveDrafts?: Map<string, unknown> };
const drafts = (browser.offlineMoveDrafts ??= new Map<string, unknown>());
export const tabDraftStoreMock = (): object => ({
  createTabDraftStore: () => ({
    read: async (key: string) => drafts.get(key),
    write: (key: string, draft: unknown) => void drafts.set(key, draft),
    remove: (key: string) => void drafts.delete(key),
  }),
});

const ID = 'item-1';
const ME = 'guest_me';
const TAB = 't1';

type Saved = { tab: TestTab; rev: number };
type Stored = { name: string; savedAt: number; tabs: Map<string, Saved> };
type SaveOptions = { refuseStale?: boolean; base?: TestTab; roomCursor?: null };

/** One browser tab's own copy of the editor's modules. */
export type MoveTab<Rec extends StoredRecord> = {
  store: {
    __setOfflineBackend: Bound<[backend: SuiteBackend<Rec>], void>;
    offlinePutRecord: Bound<[rec: Rec], Promise<void>>;
    isOfflineId: (id: string) => Promise<boolean>;
    isOfflineIdSync: (id: string) => boolean;
  };
  convert: {
    takeCloudOffline: (
      id: string,
      owner: string,
      share?: string | null,
      saving?: () => boolean,
    ) => Promise<unknown>;
    saveOfflineToCloud: (id: string, owner: string, saving?: () => boolean) => Promise<unknown>;
  };
  tabs: {
    apiSaveTab: Bound<
      [owner: string, id: string, tab: TestTab, share: null, opts: SaveOptions],
      Promise<number | null>
    >;
    apiLoadTabRevisioned: (
      owner: string,
      id: string,
      tabId: string,
      share: null,
    ) => Promise<{ tab: unknown } | null>;
    apiTakeDraftReplay: (owner: string, id: string, tabId: string) => unknown;
  };
  /** The page closing with `tabs` unsaved over `saved` (the product's `flush…SavesBeacon`). */
  close: Bound<[args: object], void>;
  registerTokenProvider: (token: () => Promise<string | null>) => unknown;
  tellEditRule: (rule: never) => void;
  rebaseLocalEdits: unknown;
};

export type OfflineMoveBindings<Rec extends StoredRecord> = {
  /** The item's path and name in the api's answers (`documents`, `document`) and its id's in a flush (`documentId`). */
  items: string;
  noun: string;
  /** Loads the editor's modules afresh: called after the last ones were let go. */
  open: () => Promise<MoveTab<Rec>>;
  memBackend: () => SuiteBackend<Rec>;
  testRecord: Bound<[over?: object], Rec>;
};

// Web Locks as a browser shares them between its tabs: the page's own locks, one copy for all of them here.
async function browserLocks(): Promise<object> {
  const { withPageLock } = await import('@liveworkspace/workbench/lib/offline/page-locks');
  return {
    request: async (
      name: string,
      o: { mode: 'shared' | 'exclusive'; ifAvailable?: boolean },
      run: (lock: object | null) => Promise<unknown>,
    ) => {
      let ran = false;
      const answer = await withPageLock(name, { mode: o.mode, ifFree: o.ifAvailable }, () => {
        ran = true;
        return run({});
      });
      return ran ? answer : run(null);
    },
  };
}

/** An editor's moves between this browser and the server, with edits made meanwhile. */
export function describeOfflineMove<Rec extends StoredRecord>(b: OfflineMoveBindings<Rec>): void {
  const box = (id: string, label: string) => ({
    id,
    type: 'shape',
    shape: 'square',
    x: 0,
    y: 0,
    width: 10,
    height: 10,
    label,
  });
  const drawn = (...labels: string[]): TestTab => ({
    id: TAB,
    name: 'Board',
    elements: labels.map((label) => box(label.split(' ')[0]!, label)),
  });
  const labelsOf = (tab: unknown) =>
    ((tab as { elements: { label: string }[] } | undefined)?.elements ?? []).map((el) => el.label);

  const server = new Map<string, Stored>();
  let clock = 1_000;
  let disk: SuiteBackend<Rec>;
  // Told of each request before it is answered, by method and path; a promise holds the answer, a Response replaces it.
  let onRequest: (method: string, path: string) => unknown;

  const ok = (body: unknown, status = 200) =>
    new Response(status === 204 ? null : JSON.stringify(body), { status });
  const itemOf = (id: string, item: Stored) => ({
    id,
    ownerId: ME,
    name: item.name,
    savedAt: item.savedAt,
    createdAt: 1,
    folderId: null,
    teamId: null,
    presentation: null,
    tabs: [...item.tabs].map(([tabId, { tab }], orderIndex) => ({
      id: tabId,
      name: tab.name,
      orderIndex,
      updatedAt: item.savedAt,
    })),
  });

  function put(item: Stored, tab: TestTab): Saved {
    const saved = { tab, rev: (item.tabs.get(tab.id)?.rev ?? 0) + 1 };
    item.tabs.set(tab.id, saved);
    item.savedAt = ++clock;
    return saved;
  }

  function answer(method: string, path: string, body: string | null): Response {
    const sent = () => JSON.parse(body ?? '{}') as Record<string, unknown>;
    if (path.startsWith('index/')) {
      const id = path.split('/')[2] ?? ID;
      const item = { id, app: 'x', title: 'Board', access: 'edit', trashedAt: null, teamId: null };
      return ok({ item, grant: { grant: 'g', expiresAt: Date.now() + 9e6 } });
    }
    const [of, id, part, tabId, more] = path.split('/');
    if (of !== b.items) return ok({});
    if (!id) {
      const made = sent() as { id: string; name: string; tabs: TestTab[] };
      const item: Stored = { name: made.name, savedAt: ++clock, tabs: new Map() };
      for (const tab of made.tabs) put(item, tab);
      server.set(made.id, item);
      return ok({ [b.noun]: itemOf(made.id, item) }, 201);
    }
    const item = server.get(id);
    if (!item) return ok({ error: 'not_found' }, 404);
    if (!part) {
      if (method === 'DELETE') server.delete(id);
      return method === 'DELETE' ? ok(null, 204) : ok({ [b.noun]: itemOf(id, item) });
    }
    if (part === 'tabs' && tabId) {
      // No delta saves here: the editor sends the whole tab instead.
      if (more) return ok({ error: 'not_found' }, 404);
      const saved =
        method === 'PUT' ? put(item, sent() as unknown as TestTab) : item.tabs.get(tabId);
      if (!saved) return ok({ error: 'not_found' }, 404);
      return ok({
        tab: {
          ...saved.tab,
          [`${b.noun}Id`]: id,
          orderIndex: 0,
          updatedAt: item.savedAt,
          rev: saved.rev,
        },
      });
    }
    return ok({ items: [], sheets: [], threads: [], components: [], rev: 0, nextKey: 1 });
  }

  const request = async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = new URL(
      typeof input === 'object' && 'url' in input ? input.url : input,
      'http://x',
    );
    const method = init.method ?? 'GET';
    const path = decodeURIComponent(url.pathname.replace(/^.*\/api\//, ''));
    const body = typeof init.body === 'string' ? init.body : null;
    const before = onRequest(method, path);
    if (before instanceof Response) return before;
    // What is stored is read now; only the answer is late.
    const answered = answer(method, path, body);
    const late = await before;
    return late instanceof Response ? late : answered;
  };

  async function openTab() {
    vi.resetModules();
    const tab = await b.open();
    tab.registerTokenProvider(async () => 'token');
    tab.store.__setOfflineBackend(disk);
    tab.tellEditRule(tab.rebaseLocalEdits as never);
    await tab.store.isOfflineId(ID);
    const load = () => tab.tabs.apiLoadTabRevisioned(ME, ID, TAB, null);
    return {
      ...tab,
      load,
      // The autosave's save of `tab`, made over `base`; one refused for a newer copy reads it and puts the edit on top.
      save: async (now: TestTab, base: TestTab): Promise<unknown> => {
        const opts = { refuseStale: true, base };
        return tab.tabs.apiSaveTab(ME, ID, now, null, opts).catch(async (err: Error) => {
          if (err.name !== 'TabStaleError') throw err;
          const stored = (await load())!.tab;
          const onto = tab.rebaseLocalEdits as (...tabs: unknown[]) => TestTab;
          return tab.tabs.apiSaveTab(ME, ID, onto(stored, now, base), null, { refuseStale: true });
        });
      },
      close: (now: TestTab, base: TestTab) =>
        tab.close({
          ownerId: ME,
          [`${b.noun}Id`]: ID,
          shareCode: null,
          changedTabs: [now],
          deletedIds: [],
          loadedTabIds: new Set([TAB]),
          orderChanged: false,
          nameChanged: false,
          name: 'Board',
          tabs: [now],
          lastSavedTabs: [base],
        }),
    };
  }

  const onServer = (tab: TestTab) => {
    const item: Stored = { name: 'Board', savedAt: ++clock, tabs: new Map() };
    put(item, tab);
    server.set(ID, item);
  };
  const inBrowser = async (tab: TestTab) =>
    disk.put(b.testRecord({ id: ID, name: 'Board', tabs: [tab], savedAt: 100 }));
  const stored = () => labelsOf(server.get(ID)?.tabs.get(TAB)?.tab);
  const kept = async () => labelsOf((await disk.get(ID))?.tabs[0]);
  // Long enough for a message between the tabs, or for a save that waits for nothing.
  const moment = () => new Promise((resolve) => setTimeout(resolve, 30));
  const held = () => {
    let free!: () => void;
    const until = new Promise<void>((resolve) => (free = resolve));
    return { until, free };
  };

  beforeEach(async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'info').mockImplementation(() => {});
    localStorage.clear();
    server.clear();
    drafts.clear();
    disk = b.memBackend();
    onRequest = () => undefined;
    vi.stubGlobal('fetch', request);
    const locks = await browserLocks();
    Object.defineProperty(globalThis.navigator, 'locks', { value: locks, configurable: true });
  });
  afterEach(() => {
    Reflect.deleteProperty(globalThis.navigator, 'locks');
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  // Each test loads the editor's modules once per tab, which a busy machine takes seconds over.
  const LOADS = { timeout: 60_000 };

  describe('Take Offline with an edit made meanwhile', LOADS, () => {
    it.each([
      // The last question before the server's copy goes, and the delete itself.
      ['after the server last said nothing was saved', 'GET', `${b.items}/${ID}`, 2],
      ['while the server copy is deleted', 'DELETE', `${b.items}/${ID}`, 1],
    ])('has the edit made %s', async (_when, method, path, nth) => {
      const base = drawn('a');
      onServer(base);
      const page = await openTab();
      const other = await openTab();
      const answerLate = held();
      const asked = held();
      let seen = 0;
      onRequest = (m, p) => {
        if (m !== method || p !== path || ++seen !== nth) return undefined;
        asked.free();
        return answerLate.until;
      };
      const move = page.convert.takeCloudOffline(ID, ME);
      await asked.until;
      const saves = [
        page.save(drawn('a', 'b typed here'), base),
        other.save(drawn('a', 'c typed in the other tab'), base),
      ];
      await moment();
      answerLate.free();
      await move;
      await Promise.all(saves);
      expect(server.size).toBe(0);
      expect((await kept()).sort()).toEqual(['a', 'b typed here', 'c typed in the other tab']);
    });

    it('goes on in the browser from the tab that was not told of the move', async () => {
      const base = drawn('a');
      onServer(base);
      const page = await openTab();
      vi.stubGlobal('BroadcastChannel', undefined);
      const asleep = await openTab();
      await page.convert.takeCloudOffline(ID, ME);
      await asleep.save(drawn('a', 'b'), base);
      expect(await kept()).toEqual(['a', 'b']);
      expect(server.size).toBe(0);
    });

    it('keeps the last edit of a tab that closes while the copy is made', async () => {
      const base = drawn('a');
      onServer(base);
      const page = await openTab();
      const closing = await openTab();
      await closing.load();
      const last = held();
      const asked = held();
      let seen = 0;
      onRequest = (m, p) => {
        if (m !== 'GET' || p !== `${b.items}/${ID}` || ++seen !== 2) return undefined;
        asked.free();
        return last.until;
      };
      const move = page.convert.takeCloudOffline(ID, ME);
      await asked.until;
      closing.close(drawn('a', 'b'), base);
      await moment();
      last.free();
      await move;
      // The next page to open it finds the edit, and puts it back on screen to be saved.
      const next = await openTab();
      expect(labelsOf((await next.load())?.tab)).toContain('a');
      expect(labelsOf(next.tabs.apiTakeDraftReplay(ME, ID, TAB))).toEqual(['a', 'b']);
    });

    it('leaves the item whole on the server when the server keeps it, and the edit goes there', async () => {
      const base = drawn('a');
      onServer(base);
      const page = await openTab();
      const asked = held();
      const refused = held();
      onRequest = (m) => {
        if (m !== 'DELETE') return undefined;
        asked.free();
        // Nothing of it is done.
        const item = server.get(ID)!;
        return refused.until.then(() => {
          server.set(ID, item);
          return ok({ error: 'down' }, 500);
        });
      };
      const move = page.convert.takeCloudOffline(ID, ME);
      await asked.until;
      const save = page.save(drawn('a', 'b'), base);
      await moment();
      refused.free();
      await expect(move).rejects.toThrow();
      await save;
      expect(stored()).toEqual(['a', 'b']);
      expect(await disk.get(ID)).toBeUndefined();
      expect(page.store.isOfflineIdSync(ID)).toBe(false);
    });
  });

  describe('Save to Server with an edit made in another tab', LOADS, () => {
    it('has what each tab changed: before it, during it and after it', async () => {
      const base = drawn('a', 'b');
      await inBrowser(base);
      const page = await openTab();
      const other = await openTab();
      await page.load();
      await other.load();
      const theirs = drawn('a', 'b', 'c before');
      await other.save(theirs, base);
      // This tab never saw that one's edit, and saves its own.
      await page.save(drawn('a mine', 'b'), base);
      expect(await kept()).toEqual(['a mine', 'b', 'c before']);

      const asked = held();
      const created = held();
      onRequest = (m, p) => {
        if (m !== 'POST' || p !== b.items) return undefined;
        asked.free();
        return created.until;
      };
      const move = page.convert.saveOfflineToCloud(ID, ME);
      await asked.until;
      const during = drawn('a', 'b', 'c before', 'd during');
      const save = other.save(during, theirs);
      await moment();
      created.free();
      await move;
      await save;
      expect(await disk.get(ID)).toBeUndefined();
      expect(stored()).toEqual(['a mine', 'b', 'c before', 'd during']);

      // And the tab that moved it has not read them yet either.
      await page.save(drawn('a mine', 'b after'), drawn('a mine', 'b'));
      expect(stored()).toEqual(['a mine', 'b after', 'c before', 'd during']);
    });

    it('takes the later change where both changed the same thing', async () => {
      const base = drawn('a');
      await inBrowser(base);
      const page = await openTab();
      const other = await openTab();
      await page.load();
      await other.load();
      await other.save(drawn('a theirs'), base);
      await page.save(drawn('a mine'), base);
      await page.convert.saveOfflineToCloud(ID, ME);
      expect(stored()).toEqual(['a mine']);
    });

    it('follows it from a tab that was not told of the move', async () => {
      const base = drawn('a');
      await inBrowser(base);
      const page = await openTab();
      vi.stubGlobal('BroadcastChannel', undefined);
      const asleep = await openTab();
      await asleep.load();
      await page.convert.saveOfflineToCloud(ID, ME);
      await asleep.save(drawn('a', 'b'), base);
      expect(stored()).toEqual(['a', 'b']);
      expect(await disk.get(ID)).toBeUndefined();
    });

    it('sends the last edit of a tab that closes meanwhile', async () => {
      const base = drawn('a');
      await inBrowser(base);
      const page = await openTab();
      const closing = await openTab();
      await closing.load();
      const asked = held();
      const created = held();
      onRequest = (m, p) => {
        if (m !== 'POST' || p !== b.items) return undefined;
        asked.free();
        return created.until;
      };
      const move = page.convert.saveOfflineToCloud(ID, ME);
      await asked.until;
      closing.close(drawn('a', 'b'), base);
      created.free();
      await move;
      expect(stored()).toEqual(['a', 'b']);
      expect(await disk.get(ID)).toBeUndefined();
    });

    it('goes from one tab only when both start it, and the other stays quiet', async () => {
      await inBrowser(drawn('a'));
      const page = await openTab();
      const other = await openTab();
      const creates: string[] = [];
      onRequest = (m, p) => void (m === 'POST' && p === b.items && creates.push(p));
      const moves = await Promise.allSettled([
        page.convert.saveOfflineToCloud(ID, ME),
        other.convert.saveOfflineToCloud(ID, ME),
      ]);
      expect(moves.filter((m) => m.status === 'fulfilled')).toHaveLength(1);
      const refused = moves.flatMap((m) =>
        m.status === 'rejected' ? [(m.reason as Error).name] : [],
      );
      expect(refused).toEqual(['ConversionInProgressError']);
      expect(creates).toHaveLength(1);
      expect(stored()).toEqual(['a']);
    });

    it('leaves the item whole in this browser when the upload fails, and the edit goes there', async () => {
      const base = drawn('a');
      await inBrowser(base);
      const page = await openTab();
      await page.load();
      const asked = held();
      const failed = held();
      onRequest = (m, p) => {
        if (m !== 'POST' || p !== b.items) return undefined;
        asked.free();
        return failed.until.then(() => {
          server.clear();
          return ok({ error: 'down' }, 500);
        });
      };
      const move = page.convert.saveOfflineToCloud(ID, ME);
      await asked.until;
      const save = page.save(drawn('a', 'b'), base);
      failed.free();
      await expect(move).rejects.toThrow();
      await save;
      expect(await kept()).toEqual(['a', 'b']);
      expect(page.store.isOfflineIdSync(ID)).toBe(true);
    });

    it('sees what a tab still on the version before wrote in the same moment', async () => {
      await inBrowser(drawn('a'));
      const page = await openTab();
      onRequest = (m, p) => {
        if (m !== 'POST' || p !== b.items) return undefined;
        onRequest = () => undefined;
        // It takes no lock: it reads and writes the record itself.
        return disk.update(ID, (rec) => ({ ...rec!, tabs: [drawn('a', 'old')], savedAt: 101 }));
      };
      await page.convert.saveOfflineToCloud(ID, ME);
      expect(stored()).toEqual(['a', 'old']);
    });
  });
}
