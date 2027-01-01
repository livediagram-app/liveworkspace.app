import { noteTabStamp } from '@liveworkspace/workbench/lib/api/tab-stamps';
import { noteRoomCaughtUp, onEditLeft, watchRoom } from '@liveworkspace/workbench/lib/away-edits';
import { useTabRevisions } from '@liveworkspace/workbench/hooks/editor/useTabRevisions';
import { TabStaleError } from '@liveworkspace/workbench/lib/api/tab-stale';
import { act, renderHook } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nounCapitalised, type Bound, type TestTab } from './bindings';

// docs/specs/006-document/delta-saves.md "A save over a newer copy": an editor that was away (offline, asleep, or between its load
// and its room) saves over what someone else saved meanwhile. The autosave and the resync together, over a stand-in
// store that refuses a guarded save as the api does.
const store = {
  tab: null as unknown,
  rev: 0,
  held: 0,
  failReads: 0,
  saves: 0,
  // The next save lands and its answer is lost.
  dropAnswer: false,
  unanswered: [] as unknown[],
  // Someone saves again after every read here.
  racing: false,
  // The item's own answer, its tabs listed with the time each was stored, and how often it and a tab were read.
  item: null as unknown,
  itemReads: 0,
  reads: 0,
};

export const apiClientMock = (noun: string): object => ({
  apiSaveTab: async (
    _self: string,
    _id: string,
    tab: unknown,
    _share: string | null,
    opts: { refuseStale?: boolean },
  ) => {
    store.saves++;
    if (opts.refuseStale && store.rev > store.held) throw new TabStaleError('t1');
    store.tab = tab;
    if (store.dropAnswer) {
      store.dropAnswer = false;
      store.rev++;
      store.unanswered = [tab];
      throw new Error('the connection dropped');
    }
    store.held = ++store.rev;
    return store.rev;
  },
  apiLoadTabRevisioned: async () => {
    store.reads++;
    if (store.failReads > 0) {
      store.failReads--;
      throw new Error('offline');
    }
    const rev = store.rev;
    return {
      tab: store.tab,
      rev,
      hold: () => (store.held = store.racing ? rev - 1 : rev),
      unanswered: store.unanswered,
    };
  },
  [`apiLoad${nounCapitalised(noun)}`]: async () => {
    store.itemReads++;
    return store.item;
  },
  apiLoadShared: async () => null,
  apiDeleteTab: async () => {},
  [`apiSave${nounCapitalised(noun)}Meta`]: async () => {},
  apiSavedTabDigest: async () => null,
  [`flush${nounCapitalised(noun)}SavesBeacon`]: () => {},
  reportSaveFailure: () => {},
  connectRoom: () => null,
  ApiError: class ApiError extends Error {},
  SessionTokenUnavailableError: class SessionTokenUnavailableError extends Error {},
});
export const timingMock = (): object => ({
  sampleSaveTiming: () => false,
  startEditorTiming: () => ({ end: () => {}, cancel: () => {}, endAfterPaint: () => {} }),
});

type Tabs = TestTab[];

export type SaveOverNewerBindings = {
  noun: string;
  useAutosave: Bound<[options: object], unknown>;
  useRoomResync: Bound<
    [options: object],
    (scope?: { tabIds?: string[]; joined?: boolean }) => Promise<void>
  >;
  createRemoteOpJournal: () => { next: number };
  foldRemoteOpIntoBaseline: Bound<[baseline: object, op: object], void>;
  applyRoomOpToTabs: Bound<[tabs: Tabs, op: object], Tabs>;
  keepUnsavedEdits: Bound<
    [screen: Tabs, applied: Tabs, saved: readonly TestTab[], tabId: string],
    Tabs
  >;
  /** The product's undo history (`useDocumentHistory`). */
  useItemHistory: Bound<
    [initial: Tabs],
    {
      tabs: Tabs;
      applyRemoteOp: Bound<[update: Bound<[tabs: Tabs], Tabs>], void>;
      commit: Bound<[update: Bound<[tabs: Tabs], Tabs>], void>;
      undo: () => void;
      redo: () => void;
    }
  >;
};

/** A product's save over what someone else saved meanwhile. */
export function describeSaveOverNewer({
  noun,
  useAutosave,
  useRoomResync,
  createRemoteOpJournal,
  foldRemoteOpIntoBaseline,
  applyRoomOpToTabs,
  keepUnsavedEdits,
  useItemHistory,
}: SaveOverNewerBindings): void {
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
  const tabOf = (a: string, b: string): TestTab => ({
    id: 't1',
    name: 'A',
    elements: [box('a', a), box('b', b)],
  });
  const labels = (tab: unknown) =>
    (tab as { elements: { label: string }[] }).elements.map((el) => el.label);

  const NONE: ReadonlyMap<string, number> = new Map();

  function editor() {
    const first = tabOf('a', 'b');
    const refs = {
      lastSavedTabsRef: { current: [first] },
      lastSavedNameRef: { current: 'D' },
      loadedTabIdsRef: { current: new Set(['t1']) },
      remoteOpJournalRef: { current: createRemoteOpJournal() },
    };
    const setters = { setSaveStatus: vi.fn(), setSavedAt: vi.fn() };
    const send = vi.fn();
    const tabsRef = { current: [first] };
    const noop = () => {};
    const view = renderHook(() => {
      const [tabs, setTabs] = useState<TestTab[]>([first]);
      tabsRef.current = tabs;
      const revisions = useTabRevisions(NONE);
      useAutosave({
        hydrated: true,
        [`${noun}Id`]: 'd1',
        isReadOnly: false,
        tabs,
        [`${noun}Name`]: 'D',
        selfId: 'me',
        sessionShareCode: null,
        opsApplied: refs.remoteOpJournalRef.current.next,
        ...refs,
        previewingRef: { current: false },
        roomRef: { current: null },
        ...setters,
        [`on${nounCapitalised(noun)}Trashed`]: noop,
        changesetSeen: NONE,
        noteTabRevision: revisions.noteSaved,
        catchUpRef: revisions.catchUpRef,
      });
      const resync = useRoomResync({
        [`${noun}Id`]: 'd1',
        selfId: 'me',
        sessionShareCode: null,
        tabsRef,
        applyRemoteOp: setTabs,
        setTabLoadErrors: noop,
        noteChangesetSeen: noop,
        savedRevOf: revisions.savedRevOf,
        catchUpRef: revisions.catchUpRef,
        [`set${nounCapitalised(noun)}Name`]: noop,
        ...refs,
        roomRef: { current: { send } },
      });
      return { tabs, setTabs, resync };
    });
    return { view, refs, setters, send };
  }

  // In steps, as time passes in a browser: a step's state is rendered before the next one's timers fire.
  const pass = async (ms: number) => {
    for (let at = 0; at < ms; at += 100) await act(async () => vi.advanceTimersByTimeAsync(100));
  };

  beforeEach(() => {
    vi.useFakeTimers();
    Object.assign(store, {
      tab: tabOf('a', 'b'),
      rev: 1,
      held: 1,
      failReads: 0,
      saves: 0,
      racing: false,
      dropAnswer: false,
      unanswered: [],
      item: null,
      itemReads: 0,
      reads: 0,
    });
  });
  afterEach(() => vi.useRealTimers());

  describe('an editor that missed what someone else saved', () => {
    it('keeps both edits, in the store and on screen', async () => {
      const { view, setters } = editor();
      // Someone else changes b and saves; this editor hears nothing of it, and changes a.
      Object.assign(store, { tab: tabOf('a', 'theirs'), rev: 2 });
      act(() => view.result.current.setTabs([tabOf('mine', 'b')]));
      await pass(900);
      expect(labels(store.tab)).toEqual(['mine', 'theirs']);
      expect(labels(view.result.current.tabs[0])).toEqual(['mine', 'theirs']);
      expect(setters.setSaveStatus).toHaveBeenLastCalledWith('saved');
    });

    it('never saves over a copy it could not read, and says the save is failing until it lands', async () => {
      const { view, setters } = editor();
      Object.assign(store, { tab: tabOf('a', 'theirs'), rev: 2, failReads: 1 });
      act(() => view.result.current.setTabs([tabOf('mine', 'b')]));
      await pass(900);
      expect(labels(store.tab)).toEqual(['a', 'theirs']);
      expect(setters.setSaveStatus).toHaveBeenLastCalledWith('error');
      await pass(10_000);
      expect(labels(store.tab)).toEqual(['mine', 'theirs']);
      expect(setters.setSaveStatus).toHaveBeenLastCalledWith('saved');
    });

    it('saves in the end when someone else saves again after every read', async () => {
      const { view, setters } = editor();
      Object.assign(store, { tab: tabOf('a', 'theirs'), rev: 2, racing: true });
      act(() => view.result.current.setTabs([tabOf('mine', 'b')]));
      await pass(2_000);
      expect(labels(store.tab)).toEqual(['mine', 'theirs']);
      expect(store.saves).toBe(5);
      expect(setters.setSaveStatus).toHaveBeenLastCalledWith('saved');
    });

    it('reads a tab again when the resync after a gap could not', async () => {
      const { view } = editor();
      Object.assign(store, { tab: tabOf('a', 'theirs'), rev: 2, failReads: 1 });
      await act(async () => view.result.current.resync());
      expect(labels(view.result.current.tabs[0])).toEqual(['a', 'b']);
      await pass(3_000);
      expect(labels(view.result.current.tabs[0])).toEqual(['a', 'theirs']);
      expect(store.saves).toBe(0);
    });

    it("keeps a peer's change that arrives while the tab is being read", async () => {
      const { view, refs } = editor();
      await act(async () => {
        const read = view.result.current.resync({ tabIds: ['t1'] });
        const op = {
          kind: 'el',
          tabId: 't1',
          op: { kind: 'update', element: box('b', 'live') },
        };
        foldRemoteOpIntoBaseline(
          {
            tabs: refs.lastSavedTabsRef,
            name: refs.lastSavedNameRef,
            journal: refs.remoteOpJournalRef,
          },
          op,
        );
        view.result.current.setTabs((prev) => applyRoomOpToTabs(prev, op));
        await read;
      });
      expect(labels(view.result.current.tabs[0])).toEqual(['a', 'live']);
      expect(labels(refs.lastSavedTabsRef.current[0])).toEqual(['a', 'live']);
    });

    it("keeps a peer's whole tab, and their name for it, that arrive while the tab is being read", async () => {
      const { view, refs } = editor();
      await act(async () => {
        const read = view.result.current.resync({ tabIds: ['t1'] });
        const baseline = {
          tabs: refs.lastSavedTabsRef,
          name: refs.lastSavedNameRef,
          journal: refs.remoteOpJournalRef,
        };
        for (const op of [
          { kind: 'tab', tabId: 't1', tab: tabOf('pasted', 'live') },
          { kind: 'tab-meta', tabId: 't1', patch: { name: 'Theirs' } },
          { kind: 'el-delta', tabId: 't1', elementId: 'a', delta: { kind: 'none' } },
        ]) {
          foldRemoteOpIntoBaseline(baseline, op);
          view.result.current.setTabs((prev) => applyRoomOpToTabs(prev, op));
        }
        await read;
      });
      expect(labels(view.result.current.tabs[0])).toEqual(['pasted', 'live']);
      expect(view.result.current.tabs[0]!.name).toBe('Theirs');
    });
  });

  // docs/specs/012-collaboration/resync-without-reload.md "Joining": what someone saved between this page's read and its
  // join of the room was relayed to nobody here.
  describe('joining the room', () => {
    const item = (updatedAt: number, ...more: string[]) => ({
      id: 'd1',
      name: 'D',
      tabs: ['t1', ...more].map((id, orderIndex) => ({ id, name: 'A', orderIndex, updatedAt })),
    });
    const join = (view: ReturnType<typeof editor>['view']) =>
      act(async () => view.result.current.resync({ joined: true }));

    it('reads only the list when nothing was stored since, and changes nothing', async () => {
      const { view, refs } = editor();
      noteTabStamp('d1', 't1', 5);
      store.item = item(5);
      const [tabs, saved] = [view.result.current.tabs, refs.lastSavedTabsRef.current];
      await join(view);
      expect([store.itemReads, store.reads]).toEqual([1, 0]);
      expect(view.result.current.tabs).toBe(tabs);
      expect(refs.lastSavedTabsRef.current).toBe(saved);
    });

    it('takes in what was stored since, and keeps what was typed here before it', async () => {
      const { view } = editor();
      noteTabStamp('d1', 't1', 5);
      Object.assign(store, { tab: tabOf('a', 'theirs'), rev: 2, item: item(6) });
      act(() => view.result.current.setTabs([tabOf('mine', 'b')]));
      await join(view);
      expect([store.itemReads, store.reads]).toEqual([1, 1]);
      expect(labels(view.result.current.tabs[0])).toEqual(['mine', 'theirs']);
      await pass(900);
      expect(labels(store.tab)).toEqual(['mine', 'theirs']);
    });

    it('takes in a tab added since without reading the ones here again', async () => {
      const { view } = editor();
      noteTabStamp('d1', 't1', 5);
      store.item = item(5, 't2');
      await join(view);
      expect(view.result.current.tabs.map((t) => t.id)).toEqual(['t1', 't2']);
      expect(store.reads).toBe(0);
    });

    it('reads everything a little later when the list could not be read', async () => {
      const { view } = editor();
      Object.assign(store, { tab: tabOf('a', 'theirs'), rev: 2 });
      await join(view);
      expect(labels(view.result.current.tabs[0])).toEqual(['a', 'b']);
      store.item = item(6);
      await pass(3_000);
      expect(labels(view.result.current.tabs[0])).toEqual(['a', 'theirs']);
    });
  });

  describe('a resync after the room was gone', () => {
    it("leaves someone else's change to the same thing, and says so", async () => {
      const told = vi.fn();
      const stop = onEditLeft(told);
      const room = watchRoom();
      room.joined();
      const { view } = editor();
      room.dropped();
      act(() => view.result.current.setTabs([tabOf('mine', 'mine too')]));
      Object.assign(store, { tab: tabOf('a', 'theirs'), rev: 2 });
      await act(async () => view.result.current.resync());
      expect(labels(view.result.current.tabs[0])).toEqual(['mine', 'theirs']);
      await pass(900);
      expect(told).toHaveBeenCalledOnce();
      expect(labels(store.tab)).toEqual(['mine', 'theirs']);
      // Caught up: from here on the later change stands.
      Object.assign(store, { tab: tabOf('theirs', 'theirs'), rev: 9 });
      act(() => view.result.current.setTabs([tabOf('later', 'theirs')]));
      await act(async () => view.result.current.resync());
      expect(labels(view.result.current.tabs[0])).toEqual(['later', 'theirs']);
      noteRoomCaughtUp();
      room.leave();
      stop();
    });
  });

  describe('a save nobody answered', () => {
    it('is never taken for the work of someone else, and the room hears of it', async () => {
      const { view, setters, send } = editor();
      const added = (label: string) => ({
        ...tabOf('a', 'b'),
        elements: [...tabOf('a', 'b').elements, box('n', label)],
      });
      store.dropAnswer = true;
      act(() => view.result.current.setTabs([added('new')]));
      await pass(900);
      expect(labels(store.tab)).toEqual(['a', 'b', 'new']);
      // Changed again before the retry, which is refused for the save that landed.
      act(() => view.result.current.setTabs([added('newer')]));
      await pass(12_000);
      expect(labels(view.result.current.tabs[0])).toEqual(['a', 'b', 'newer']);
      expect(labels(store.tab)).toEqual(['a', 'b', 'newer']);
      expect(setters.setSaveStatus).toHaveBeenLastCalledWith('saved');
      expect(send).toHaveBeenCalledExactlyOnceWith({
        kind: 'op',
        op: expect.objectContaining({
          kind: 'tab-saved',
          tabId: 't1',
          rev: 2,
          refetch: true,
        }) as object,
      });
    });

    it('is undone by an undo made before the retry', async () => {
      const { view } = editor();
      store.dropAnswer = true;
      act(() =>
        view.result.current.setTabs([
          { ...tabOf('a', 'b'), elements: [...tabOf('a', 'b').elements, box('n', 'new')] },
        ]),
      );
      await pass(900);
      act(() => view.result.current.setTabs([tabOf('a', 'b')]));
      await pass(12_000);
      expect(labels(view.result.current.tabs[0])).toEqual(['a', 'b']);
      expect(labels(store.tab)).toEqual(['a', 'b']);
    });
  });

  describe("a peer's whole-tab op", () => {
    it('keeps what was edited here and not saved, on screen and to be saved', () => {
      const saved = [tabOf('a', 'b')];
      const screen = [
        { ...tabOf('mine', 'b'), elements: [...tabOf('mine', 'b').elements, box('n', 'new')] },
      ];
      const op = { kind: 'tab', tabId: 't1', tab: tabOf('a', 'theirs') };
      const shown = keepUnsavedEdits(screen, applyRoomOpToTabs(screen, op), saved, 't1');
      expect(labels(shown[0])).toEqual(['mine', 'theirs', 'new']);
      // Nothing unsaved: their tab as it is.
      expect(labels(keepUnsavedEdits(saved, applyRoomOpToTabs(saved, op), saved, 't1')[0])).toEqual(
        ['a', 'theirs'],
      );
    });
  });

  describe('Undo after a resync', () => {
    // An editor on `first`, its history and its resync.
    function resynced(first: TestTab) {
      const tabsRef = { current: [first] };
      const lastSavedTabsRef = { current: [first] };
      const noop = () => {};
      const view = renderHook(() => {
        const history = useItemHistory([first]);
        tabsRef.current = history.tabs;
        const resync = useRoomResync({
          [`${noun}Id`]: 'd1',
          selfId: 'me',
          sessionShareCode: null,
          tabsRef,
          applyRemoteOp: history.applyRemoteOp,
          setTabLoadErrors: noop,
          noteChangesetSeen: noop,
          savedRevOf: () => undefined,
          [`set${nounCapitalised(noun)}Name`]: noop,
          lastSavedTabsRef,
          lastSavedNameRef: { current: 'D' },
          loadedTabIdsRef: { current: new Set(['t1']) },
        });
        return { history, resync };
      });
      return { view, lastSavedTabsRef };
    }

    it("takes back only what was done here, never what the resync brought of others' work", async () => {
      const first = tabOf('a', 'b');
      const mine = tabOf('mine', 'b');
      const { view, lastSavedTabsRef } = resynced(first);
      const shown = () => labels(view.result.current.history.tabs[0]);
      // Changed here and saved; then someone else changes b while this editor hears nothing.
      act(() => view.result.current.history.commit(() => [mine]));
      lastSavedTabsRef.current = [mine];
      Object.assign(store, { tab: tabOf('mine', 'theirs'), rev: 3 });
      await act(async () => view.result.current.resync());
      expect(shown()).toEqual(['mine', 'theirs']);
      act(() => view.result.current.history.undo());
      expect(shown()).toEqual(['a', 'theirs']);
      act(() => view.result.current.history.redo());
      expect(shown()).toEqual(['mine', 'theirs']);
    });

    it("keeps another's cell of a table I typed in too", async () => {
      const table = (...cells: string[]): TestTab => ({
        id: 't1',
        name: 'T',
        elements: [{ id: 'a', type: 'table', x: 0, y: 0, width: 9, height: 9, cells: [cells] }],
      });
      const { view, lastSavedTabsRef } = resynced(table('', ''));
      const cells = () => view.result.current.history.tabs[0]!.elements[0]!.cells;
      act(() => view.result.current.history.commit(() => [table('mine', '')]));
      lastSavedTabsRef.current = [table('mine', '')];
      Object.assign(store, { tab: table('mine', 'theirs'), rev: 3 });
      await act(async () => view.result.current.resync());
      act(() => view.result.current.history.undo());
      expect(cells()).toEqual([['', 'theirs']]);
      act(() => view.result.current.history.redo());
      expect(cells()).toEqual([['mine', 'theirs']]);
    });
  });
}
