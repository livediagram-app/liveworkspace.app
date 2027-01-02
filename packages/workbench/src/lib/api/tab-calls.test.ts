import { describe, expect, it, vi } from 'vitest';
import { createTabCalls } from './tab-calls';
import { copiedRev, copyMark, tabsCopiedSince } from './tab-stamps';
import type { TabDraftRecord, TabDraftStore } from './tab-drafts';

// The unload flush (each product's docs/specs/006-*/per-tab-storage.md "Saving") and its drafts (delta-saves.md
// "Drafts of unsaved changes"), over a stand-in api core and an in-memory draft store.

type El = { id: string; type: string; label?: string };
type Tab = {
  id: string;
  name: string;
  folder?: string;
  elements: El[];
  writing?: string;
  knowledge?: { verifiedAt: number };
};

const STORED_AT_4 = { id: 't1', name: 'Board', elements: [{ id: 'a', type: 'box' }], rev: 4 };

function setup(opts: {
  headers: Record<string, string> | null;
  // The tab the api answers a GET with, and the draft store (one per browser, shared by its pages).
  stored?: Record<string, unknown>;
  drafts?: Map<string, TabDraftRecord>;
  // The page goes before any write is answered.
  unanswered?: boolean;
  // The item as this browser keeps it, for as long as it does.
  here?: { tab: Tab | null };
}) {
  const sent: { url: string; init: RequestInit }[] = [];
  const drafts = opts.drafts ?? new Map<string, TabDraftRecord>();
  const store: TabDraftStore = {
    read: async (key) => drafts.get(key),
    write: (key, record) => void drafts.set(key, record),
    remove: (key) => void drafts.delete(key),
  };
  const apiFetch = vi.fn(async (url: string, init: RequestInit = {}) => {
    sent.push({ url, init });
    if ((init.method ?? 'GET') === 'GET') {
      return Response.json({ tab: opts.stored ?? STORED_AT_4 });
    }
    if (opts.unanswered) return new Promise<Response>(() => {});
    return new Response(null, { status: 204 });
  });
  const calls = createTabCalls<Tab, null, unknown>({
    core: {
      API_BASE: '/api',
      apiFetch,
      apiHeaders: async () => ({}),
      expectOk: async (res) => (await res.json()) as never,
      expectOkOrNull: async (res) => (await res.json()) as never,
      expectOkVoid: async () => {},
      apiDelete: async () => {},
      tabForWire: (tab) => tab,
      saveTimeoutSignal: () => new AbortController().signal,
    },
    itemPath: 'documents',
    idKey: 'documentId',
    changesetSeenHeader: 'X-Changeset-Seen',
    offline: {
      isOfflineId: async () => !!opts.here?.tab,
      isOfflineIdSync: () => !!opts.here?.tab,
      loadTab: async () => opts.here?.tab ?? null,
      saveTab: async () => {},
      deleteTab: async () => {},
      flush: () => {},
      recordOpen: async () => {},
    },
    unloadHeaders: () => opts.headers,
    noGrantWait: null,
    delta: {
      diff: (before, after) =>
        after
          .filter((el) => JSON.stringify(el) !== JSON.stringify(before.find((b) => b.id === el.id)))
          .map((el) => ({ kind: 'upsert', element: el }) as never),
    },
    drafts: store,
  });
  return { calls, sent, drafts };
}

const edited: Tab = {
  id: 't1',
  name: 'Board',
  elements: [{ id: 'a', type: 'box', label: 'mine' }],
};
const flushArgs = {
  ownerId: 'user_1',
  itemId: 'd1',
  shareCode: null,
  changedTabs: [edited],
  deletedIds: ['gone'],
  loadedTabIds: new Set(['t1']),
  orderChanged: true,
  nameChanged: false,
  name: 'Doc',
  tabs: [edited],
};

describe('flushSavesBeacon', () => {
  it('keeps a draft of each changed tab even when nothing can be sent (a lapsed sign-in)', async () => {
    const { calls, sent, drafts } = setup({ headers: null });
    await calls.loadTabRevisioned('user_1', 'd1', 't1', null, { draft: true });
    sent.length = 0;
    calls.flushSavesBeacon(flushArgs);
    // Nothing goes: every request would only 401.
    expect(sent).toEqual([]);
    // The edit stays in this browser, over the revision it was made on, for the next load to put back.
    const draft = drafts.get('user_1␟d1␟t1');
    expect(draft?.baseRev).toBe(4);
    expect(JSON.parse(draft!.tab)).toEqual(edited);
  });

  it('keeps the draft and sends the edit when it can', async () => {
    const { calls, sent, drafts } = setup({ headers: { Authorization: 'Bearer x' } });
    await calls.loadTabRevisioned('user_1', 'd1', 't1', null, { draft: true });
    sent.length = 0;
    calls.flushSavesBeacon(flushArgs);
    expect(drafts.get('user_1␟d1␟t1')?.baseRev).toBe(4);
    // The tab (whole: too small for a delta), the deleted tab and the order.
    expect(sent.map((s) => `${s.init.method} ${s.url}`)).toEqual([
      'PUT /api/documents/d1/tabs/t1',
      'DELETE /api/documents/d1/tabs/gone',
      'PUT /api/documents/d1',
    ]);
  });
});

// The Title lost to a reload (liveknowledge e2e knowledge-home "Yours to Review"): renamed and saved, then a Verify moved
// the tab's revision on before the autosave went, and the page reloaded. The flush's PUT was refused for the newer copy
// and the page was gone to hear it; the next load judged the draft by its elements alone, found them stored, and
// dropped it as landed.
describe('a draft over a revision moved on by a change to other fields', () => {
  const baseline: Tab = { id: 't1', name: 'Board', elements: [{ id: 'a', type: 'box' }] };
  const renamed: Tab = { ...baseline, name: 'Runbook', writing: 'Runbook' };
  const verified = { ...STORED_AT_4, rev: 5, knowledge: { verifiedAt: 1 } };

  async function flushThenReload(stored: Record<string, unknown>) {
    const browser = new Map<string, TabDraftRecord>();
    const before = setup({
      headers: { Authorization: 'Bearer x' },
      drafts: browser,
      unanswered: true,
    });
    await before.calls.loadTabRevisioned('user_1', 'd1', 't1', null, { draft: true });
    before.calls.flushSavesBeacon({
      ...flushArgs,
      changedTabs: [renamed],
      deletedIds: [],
      tabs: [renamed],
      lastSavedTabs: [baseline],
    });
    const after = setup({ headers: { Authorization: 'Bearer x' }, drafts: browser, stored });
    await after.calls.loadTabRevisioned('user_1', 'd1', 't1', null, { draft: true });
    return { browser, replay: after.calls.takeDraftReplay('user_1', 'd1', 't1') };
  }

  it('keeps what the draft changed over the save baseline, fingerprinted', async () => {
    const { browser } = await flushThenReload(verified);
    expect(Object.keys(browser.get('user_1␟d1␟t1')?.over?.fields ?? {}).sort()).toEqual([
      'name',
      'writing',
    ]);
  });

  it('puts the Title back on the next load, over the copy the Verify stored', async () => {
    const { replay } = await flushThenReload(verified);
    expect(replay).toEqual({
      id: 't1',
      name: 'Runbook',
      writing: 'Runbook',
      elements: [{ id: 'a', type: 'box' }],
      knowledge: { verifiedAt: 1 },
    });
  });

  it('removes it, silently, when the stored copy holds the Title after all', async () => {
    const { browser, replay } = await flushThenReload({
      ...verified,
      rev: 6,
      name: 'Runbook',
      writing: 'Runbook',
    });
    expect(replay).toBeNull();
    expect(browser.has('user_1␟d1␟t1')).toBe(false);
  });

  it('drops it when somebody saved a different Title since', async () => {
    const { browser, replay } = await flushThenReload({
      ...verified,
      name: 'Theirs',
      writing: 'Theirs',
    });
    expect(replay).toBeNull();
    expect(browser.has('user_1␟d1␟t1')).toBe(false);
  });
});

// liveworkspace/docs/specs/011-workbench/two-people-one-element.md "When only the live connection is down".
describe('the revision the copy here is known to hold', () => {
  it('is that of the copy read, or of a save the api could have refused', async () => {
    const { calls } = setup({ headers: null });
    expect(copiedRev('held', 't1')).toBe(0);
    await calls.loadTabRevisioned('user_1', 'held', 't1', null);
    expect(copiedRev('held', 't1')).toBe(4);
    const mark = copyMark();
    // Nothing says what a save that goes over whatever is stored went over.
    await calls.saveTab('user_1', 'held', edited, null, {});
    expect([...tabsCopiedSince('held', mark)]).toEqual(['t1']);
    expect(copiedRev('held', 't1')).toBe(4);
  });

  it('is forgotten with the tab, whose revisions start again when it comes back', async () => {
    const { calls } = setup({ headers: null });
    await calls.loadTabRevisioned('user_1', 'gone', 't1', null);
    await calls.deleteTab('user_1', 'gone', 't1');
    expect(copiedRev('gone', 't1')).toBe(0);
  });

  it('is not moved by a copy that is not on screen yet', async () => {
    const { calls } = setup({ headers: null });
    const read = await calls.loadTabRevisioned('user_1', 'later', 't1', null, { hold: false });
    expect(copiedRev('later', 't1')).toBe(0);
    read!.hold!();
    expect(copiedRev('later', 't1')).toBe(4);
  });
});

// offline-mode.md "Edits made while it moves": a tab closing just after another one moved the item to the server. What it
// read came from this browser, so it has no revision of the server's copy, and it never goes whole over that.
describe('a tab that closes after the item it read here went to the server', () => {
  const base: Tab = { id: 't1', name: 'Board', elements: [{ id: 'a', type: 'box' }] };
  const added: Tab = { ...base, elements: [...base.elements, { id: 'c', type: 'box' }] };
  const onServer = {
    ...base,
    name: 'Renamed there',
    elements: [...base.elements, { id: 'b', type: 'box' }],
    rev: 7,
  };
  const closing = async (stored: Record<string, unknown>, lastSavedTabs?: Tab[]) => {
    const here: { tab: Tab | null } = { tab: base };
    const page = setup({ headers: { Authorization: 'Bearer x' }, stored, here });
    await page.calls.loadTabRevisioned('user_1', 'd1', 't1', null, { draft: true });
    here.tab = null;
    page.sent.length = 0;
    page.calls.flushSavesBeacon({
      ...flushArgs,
      changedTabs: [added],
      deletedIds: [],
      orderChanged: false,
      lastSavedTabs,
    });
    const atOnce = page.drafts.has('user_1␟d1␟t1');
    await new Promise((resolve) => setTimeout(resolve, 0));
    return { ...page, atOnce, kept: () => page.drafts.has('user_1␟d1␟t1') };
  };

  it('puts what it changed on the copy there, and leaves the rest of it alone', async () => {
    const { sent, atOnce, kept } = await closing(onServer, [base]);
    expect(atOnce).toBe(true);
    expect(sent.map((s) => s.init.method ?? 'GET')).toEqual(['GET', 'PUT']);
    const put = sent[1]!.init;
    expect(new Headers(put.headers).get('X-Tab-Base-Rev')).toBe('7');
    const body = JSON.parse(put.body as string) as Tab;
    expect(body.name).toBe('Renamed there');
    expect(body.elements.map((el) => el.id).sort()).toEqual(['a', 'b', 'c']);
    // Stored: nothing is left for the next load to put back.
    expect(kept()).toBe(false);
  });

  it.each([
    ['the copy there can not be read', { error: 'no' }, [base]],
    ['it does not know what it last saved', onServer, undefined],
  ])('keeps the edit for the next load and sends nothing where %s', async (_when, stored, last) => {
    const { sent, kept } = await closing(stored, last);
    expect(sent.map((s) => s.init.method ?? 'GET')).toEqual(['GET']);
    expect(kept()).toBe(true);
  });
});
