import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nounCapitalised, type Bound, type TestTab } from './bindings';

/** The api's own two checks of a save (@liveworkspace/api-schema tab-delta), for the stand-in api. */
type Checks = {
  saveIsStale: (header: string | null, storedRev: number | undefined) => boolean;
  baseIsAnotherSave: (headers: Headers, stored: { rev: number } | null) => Promise<boolean>;
};

export type ClosingSaveBindings = Checks & {
  noun: string;
  apiLoadTabRevisioned: Bound<
    [ownerId: string, id: string, tabId: string, share: null],
    Promise<{ tab: object } | null>
  >;
  apiSaveTab: Bound<
    [ownerId: string, id: string, tab: TestTab, share: null, opts: { refuseStale: boolean }],
    Promise<number | null>
  >;
  flushItemSavesBeacon: Bound<[save: object], void>;
  apiTakeDraftReplay: Bound<[ownerId: string, id: string, tabId: string], object | null>;
  onTabDraft: Bound<[listener: (event: { kind: string }) => void], () => void>;
  /** Clears the keepalive budget the product counts across flushes, where it does. */
  resetKeepaliveBudget?: () => void;
};

/** A product's editor closing with its own save still out (delta-saves.md "A save nobody answered"): its own calls,
 *  wire and draft store, over an api that keeps one tab. The api's side runs in @liveworkspace/api-core's
 *  closing-save-suite, over each product's real route. */
export function describeClosingSave(f: ClosingSaveBindings): void {
  const box = (id: string, label: string) => ({
    ...{ id, type: 'shape', shape: 'square', x: 0, y: 0, width: 10, height: 10 },
    label,
  });
  const ID = `${f.noun}Id`;
  const OWNER = 'guest_1';
  // Each test has its own item, and so its own drafts.
  let item = 0;
  const store = { rev: 1, tab: {} as TestTab };
  // The writes on their way, each reaching the api when the test says.
  let out: (() => Promise<number>)[] = [];

  async function api(init: RequestInit): Promise<Response> {
    const headers = new Headers(init.headers);
    const stored = { ...store.tab, rev: store.rev };
    if (
      f.saveIsStale(headers.get('X-Tab-Base-Rev'), store.rev) ||
      (await f.baseIsAnotherSave(headers, stored))
    )
      return Response.json({ error: 'stale_base' }, { status: 409 });
    store.tab = JSON.parse(init.body as string) as TestTab;
    store.rev++;
    return Response.json({ tab: { ...store.tab, rev: store.rev } });
  }

  const open = async () => {
    const read = await f.apiLoadTabRevisioned(OWNER, `d${item}`, 't1', null);
    const back = f.apiTakeDraftReplay(OWNER, `d${item}`, 't1') as TestTab | null;
    return { tab: read!.tab as TestTab, back };
  };
  const labels = (tab: TestTab | null) => tab?.elements.map((e) => e.label);

  /** The page open, its autosave of `a: one` on its way, then closed on `a: two`. */
  async function closing(before: () => void = () => {}) {
    const { tab } = await open();
    before();
    const edited = (label: string): TestTab => ({
      ...tab,
      elements: [box('a', label), box('b', 'b')],
    });
    void f
      .apiSaveTab(OWNER, `d${item}`, edited('one'), null, { refuseStale: true })
      .catch(() => {});
    await vi.waitFor(() => expect(out).toHaveLength(1));
    f.flushItemSavesBeacon({
      ownerId: OWNER,
      [ID]: `d${item}`,
      shareCode: null,
      changedTabs: [edited('two')],
      deletedIds: [],
      loadedTabIds: new Set(['t1']),
      orderChanged: false,
      nameChanged: false,
      [`${f.noun}Name`]: 'D',
      name: 'D',
      tabs: [edited('two')],
      lastSavedTabs: [tab],
    });
    await vi.waitFor(() => expect(out).toHaveLength(2));
    return { autosave: out[0]!, close: out[1]! };
  }

  describe(`a ${nounCapitalised(f.noun)} editor closing with its own save still out`, () => {
    beforeEach(() => {
      item++;
      out = [];
      f.resetKeepaliveBudget?.();
      store.rev = 1;
      store.tab = { id: 't1', name: 'Board', elements: [box('a', 'a'), box('b', 'b')] };
      vi.stubGlobal('fetch', (url: string, init: RequestInit = {}) => {
        if (!url.includes('/tabs/t1')) return Promise.resolve(new Response(null, { status: 204 }));
        if ((init.method ?? 'GET') === 'GET')
          return Promise.resolve(Response.json({ tab: { ...store.tab, rev: store.rev } }));
        // The page is gone before anything is answered.
        out.push(async () => (await api(init)).status);
        return new Promise(() => {});
      });
      return () => vi.unstubAllGlobals();
    });

    it("keeps someone else's save, and brings its own edits back on the next visit", async () => {
      const told: string[] = [];
      const stop = f.onTabDraft((event) => told.push(event.kind));
      const { autosave, close } = await closing(() => {
        store.rev++;
        store.tab = { ...store.tab, elements: [box('a', 'a'), box('b', 'theirs')] };
      });
      expect([await autosave(), await close()]).toEqual([409, 409]);
      expect(labels(store.tab)).toEqual(['a', 'theirs']);
      expect(labels((await open()).back)).toEqual(['two', 'theirs']);
      expect(told).toEqual(['replay']);
      stop();
    });

    it('is stored over its own save, whichever lands first', async () => {
      const { autosave, close } = await closing();
      expect([await autosave(), await close()]).toEqual([200, 200]);
      expect(labels(store.tab)).toEqual(['two', 'b']);
      expect((await open()).back).toBeNull();
      item++;
      out = [];
      store.rev = 1;
      const other = await closing();
      expect([await other.close(), await other.autosave()]).toEqual([200, 409]);
      expect(labels(store.tab)).toEqual(['two', 'b']);
    });
  });
}
