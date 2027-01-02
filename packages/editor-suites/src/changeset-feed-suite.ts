import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { Bound, TestTab } from './bindings';

// What an editor does with a relayed changeset (docs/specs/024-agents/blueprints/agent-changesets.md
// "The editor"): apply, refetch, reveal, toast, Show and Undo.

const apiRevertChangeset: Mock = vi.fn();
const apiListChangesets: Mock = vi.fn();
const track: Mock = vi.fn();
export const apiClientMock = (): object => ({ apiRevertChangeset, apiListChangesets });
export const telemetryMock = (): object => ({ track });

type ActionToast = {
  key: string;
  message: string;
  actions: { label: string; disabled?: boolean; onSelect: () => unknown }[];
};

export type ChangesetFeedBindings = {
  noun: string;
  useChangesetFeed: Bound<
    [options: object],
    {
      receiveChangeset: Bound<[op: object], void>;
      checkSinceLoad: () => Promise<void>;
      reveals?: { getSnapshot: () => unknown };
    }
  >;
  createRemoteOpJournal: () => object;
  /** Whether the editor outlines what a changeset touched. */
  reveals: boolean;
  /** The versions an editor restores itself, where it keeps a Version History. */
  ownVersionWrites?: {
    beginOwnVersionWrite: Bound<
      [matches: Bound<[op: { tabId: string; summary?: string | null }], boolean>],
      () => void
    >;
    resetOwnVersionWrites: () => void;
  };
};

/** A product's changeset feed over its own room, its api mocked by the caller from the mocks above. */
export function describeChangesetFeed({
  noun,
  useChangesetFeed,
  createRemoteOpJournal,
  reveals,
  ownVersionWrites,
}: ChangesetFeedBindings): void {
  const op = (over: object = {}) => ({
    kind: 'changeset',
    tabId: 't1',
    id: 'cs_0000000001',
    rev: 2,
    prevRev: null,
    author: { name: 'Webber', color: '#0ea5e9' },
    agentKey: 'abcabcabcabc',
    summary: 'add payment service',
    counts: { added: 1, changed: 0, removed: 0 },
    elementOps: [
      {
        kind: 'add',
        element: { id: 'n', type: 'shape', shape: 'square', x: 0, y: 0, width: 1, height: 1 },
        at: 0,
      },
    ],
    ...over,
  });

  // `activeTabId` null: the person is on another tab, so every changeset raises its toast.
  function setup(
    seen = new Map([['t1', 1]]),
    canUndo = true,
    activeTabId: string | null = null,
    loaded = ['t1'],
    itemId: string | null = 'd1',
  ) {
    let tabs: TestTab[] = [{ id: 't1', name: 'T', elements: [] }];
    const toast = {
      error: vi.fn(),
      success: vi.fn(),
      warning: vi.fn(),
      info: vi.fn(),
      offer: vi.fn(),
      action: vi.fn<(toast: ActionToast) => void>(),
      dismissAction: vi.fn(),
    };
    const deps = {
      noteSeen: vi.fn((tabId: string, rev: number) => seen.set(tabId, rev)),
      refetchTabs: vi.fn(async () => {}),
      revealInView: vi.fn(),
      readBox: vi.fn(() => null),
      countAppliedOp: vi.fn(),
      markTabLoaded: vi.fn(),
    };
    const { result } = renderHook(() =>
      useChangesetFeed({
        [`${noun}Id`]: itemId,
        selfId: 'me',
        sessionShareCodeRef: { current: null },
        seenRef: { current: seen },
        loadedTabIdsRef: { current: new Set(loaded) },
        applyRemoteOp: (updater: (tabs: TestTab[]) => TestTab[]) => {
          tabs = updater(tabs);
        },
        saveBaseline: {
          tabs: { current: [] },
          name: { current: '' },
          journal: { current: createRemoteOpJournal() },
        },
        toast,
        canUndo,
        activeTabId,
        ...deps,
      }),
    );
    const lastToast = () => toast.action.mock.calls.at(-1)![0];
    const press = async (label: string) => {
      await act(async () =>
        lastToast()
          .actions.find((a) => a.label === label)!
          .onSelect(),
      );
    };
    return { result, toast, deps, lastToast, press, tabs: () => tabs };
  }

  beforeEach(() => {
    apiRevertChangeset.mockReset();
    apiListChangesets.mockReset();
    track.mockReset();
  });

  describe('useChangesetFeed', () => {
    it('applies the next changeset, raises the seen revision, reveals it where the editor does, and toasts the burst', async () => {
      const { result, deps, lastToast, tabs } = setup();
      act(() => result.current.receiveChangeset(op()));
      expect(tabs()[0]!.elements.map((e) => e.id)).toEqual(['n']);
      expect(deps.noteSeen).toHaveBeenCalledWith('t1', 2);
      expect(deps.countAppliedOp).toHaveBeenCalledTimes(1);
      // Revealed as a person's add is, in the author's name and colour (peer-activity.md "Whose changes").
      if (reveals)
        await vi.waitFor(() =>
          expect(result.current.reveals?.getSnapshot()).toMatchObject([
            {
              source: 'peer',
              name: "Webber's Agent",
              color: '#0ea5e9',
              items: [{ id: 'n', kind: 'added' }],
            },
          ]),
        );
      expect(lastToast()).toMatchObject({
        key: 'abcabcabcabc',
        message: "Webber's Agent changed 1 element: add payment service",
        actions: [
          { label: 'Show', ariaLabel: "Show Webber's Agent's changes" },
          { label: 'Undo', ariaLabel: "Undo Webber's Agent's changes" },
        ],
      });
    });

    it('gives a changeset seen landing on the tab in view no toast', async () => {
      const { result, toast, tabs } = setup(new Map([['t1', 1]]), true, 't1');
      act(() => result.current.receiveChangeset(op()));
      expect(tabs()[0]!.elements.map((e) => e.id)).toEqual(['n']);
      if (reveals)
        await vi.waitFor(() =>
          expect(result.current.reveals?.getSnapshot()).toMatchObject([
            { items: [{ id: 'n', kind: 'added' }] },
          ]),
        );
      expect(toast.action).not.toHaveBeenCalled();
    });

    // The api refuses a revert to a session that can't edit, so a Viewer's or Participant's Undo could only fail.
    it('offers a session that cannot edit Show alone', () => {
      const { result, lastToast } = setup(new Map([['t1', 1]]), false);
      act(() => result.current.receiveChangeset(op()));
      expect(lastToast().actions.map((a) => a.label)).toEqual(['Show']);
    });

    // docs/specs/006-document/version-history.md "Restore": this editor's own restore has the panel's toast.
    if (ownVersionWrites)
      it('applies its own restore without a changeset toast', () => {
        const { result, deps, toast } = setup();
        const done = ownVersionWrites.beginOwnVersionWrite(
          (o) => o.tabId === 't1' && o.summary === 'Restored a version',
        );
        act(() => result.current.receiveChangeset(op({ summary: 'Restored a version' })));
        done();
        ownVersionWrites.resetOwnVersionWrites();
        expect(deps.countAppliedOp).toHaveBeenCalledTimes(1);
        expect(toast.action).not.toHaveBeenCalled();
      });

    it('skips what this editor already holds', () => {
      const { result, deps, toast } = setup(new Map([['t1', 2]]));
      act(() => result.current.receiveChangeset(op()));
      expect(deps.countAppliedOp).not.toHaveBeenCalled();
      expect(toast.action).not.toHaveBeenCalled();
    });

    it('re-reads the tab when a changeset before this one never arrived, leaving the seen revision to it', () => {
      const { result, deps } = setup(new Map([['t1', 1]]));
      act(() => result.current.receiveChangeset(op({ prevRev: 3, rev: 4 })));
      expect(deps.refetchTabs).toHaveBeenCalledWith({ tabIds: ['t1'] });
      expect(deps.noteSeen).not.toHaveBeenCalled();
    });

    it('marks a tab it brought whole as loaded', () => {
      const { result, deps } = setup(new Map(), true, null, []);
      const tab = { id: 't1', name: 'T', elements: [] };
      act(() => result.current.receiveChangeset(op({ elementOps: undefined, tab })));
      expect(deps.markTabLoaded).toHaveBeenCalledWith('t1');
      expect(deps.noteSeen).toHaveBeenCalledWith('t1', 2);
    });

    it('Show frames what the burst touched and is counted', async () => {
      const { result, deps, press } = setup();
      act(() => result.current.receiveChangeset(op()));
      await press('Show');
      expect(track).toHaveBeenCalledWith('Agent', 'Opened', 'Toast');
      expect(deps.revealInView).toHaveBeenCalledWith('t1', ['n']);
    });

    it('Undo reverts each changeset of the burst newest first, then says what it kept', async () => {
      apiRevertChangeset.mockResolvedValue({ changeset: null, reverted: 1, kept: [], lint: null });
      const { result, press, lastToast } = setup();
      act(() => result.current.receiveChangeset(op()));
      act(() => result.current.receiveChangeset(op({ id: 'cs_0000000002', rev: 3, prevRev: 2 })));
      expect(lastToast().message).toBe("Webber's Agent changed 2 elements: add payment service");
      await press('Undo');
      expect(apiRevertChangeset.mock.calls.map((c): unknown => c[2])).toEqual([
        'cs_0000000002',
        'cs_0000000001',
      ]);
      expect(lastToast()).toEqual({
        key: 'abcabcabcabc',
        message: "Undid Webber's Agent's change",
        actions: [],
      });
    });

    it('raises no toast for the revert its own Undo relays back', async () => {
      apiRevertChangeset.mockResolvedValue({ changeset: null, reverted: 1, kept: [], lint: null });
      const { result, press, toast } = setup();
      act(() => result.current.receiveChangeset(op()));
      await press('Undo');
      const before = toast.action.mock.calls.length;
      act(() =>
        result.current.receiveChangeset(
          op({
            id: 'cs_0000000009',
            rev: 3,
            prevRev: 2,
            agentKey: undefined,
            revertOf: 'cs_0000000001',
          }),
        ),
      );
      expect(toast.action.mock.calls.length).toBe(before);
    });

    it('a failed Undo says so, logs it and offers the buttons again', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      apiRevertChangeset.mockRejectedValue(Object.assign(new Error('nope'), { status: 409 }));
      const { result, press, toast, lastToast } = setup();
      act(() => result.current.receiveChangeset(op()));
      await press('Undo');
      expect(toast.error).toHaveBeenCalledWith("Could not undo Webber's Agent's change");
      expect(warn).toHaveBeenCalledWith('[changeset] undo-failed', { status: 409 });
      expect(lastToast().actions.every((a) => !a.disabled)).toBe(true);
      warn.mockRestore();
    });
  });

  // A changeset that landed between the tab load and the room join was never relayed to this editor:
  // on joining, it reads the newest changesets and re-reads every loaded tab it is behind on.
  describe('useChangesetFeed on joining the room', () => {
    it('re-reads a loaded tab with a changeset newer than its load, and leaves the rest', async () => {
      const listed = (id: string, tabId: string, rev: number) => ({
        id,
        tabId,
        rev,
        author: { name: 'Webber', color: '#0ea5e9' },
        // Written through a token: named as the agent (agent-presence.md "Attribution").
        agent: true,
        summary: 'add payment service',
        counts: { added: 1, changed: 0, removed: 0 },
        revertOf: null,
        createdAt: rev,
      });
      apiListChangesets.mockResolvedValue([
        listed('cs_0000000003', 't1', 3),
        listed('cs_0000000002', 'unloaded', 9),
      ]);
      const { result, deps, lastToast } = setup(new Map([['t1', 1]]), true, 't1');
      await act(async () => result.current.checkSinceLoad());
      // Nobody saw it land: its toast, with Undo alone (what it touched is not known).
      expect(lastToast()).toMatchObject({
        key: "catch-up:Webber's Agent",
        message: "Webber's Agent changed 1 element: add payment service",
      });
      expect(lastToast().actions.map((a) => a.label)).toEqual(['Undo']);
      expect(apiListChangesets).toHaveBeenCalledWith('me', 'd1', null);
      expect(deps.refetchTabs).toHaveBeenCalledWith({ tabIds: ['t1'] });
    });

    it('re-reads nothing when every loaded tab is up to date, and survives a failed read', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      apiListChangesets.mockResolvedValue([{ id: 'cs_0000000001', tabId: 't1', rev: 1 }]);
      const { result, deps } = setup(new Map([['t1', 1]]));
      await act(async () => result.current.checkSinceLoad());
      expect(deps.refetchTabs).not.toHaveBeenCalled();
      apiListChangesets.mockRejectedValue(new Error('offline'));
      await act(async () => result.current.checkSinceLoad());
      expect(warn).toHaveBeenCalledWith('[changeset] join-check-failed', expect.anything());
      warn.mockRestore();
    });

    it('asks for nothing while there is no item', async () => {
      const { result } = setup(undefined, undefined, undefined, undefined, null);
      await act(async () => result.current.checkSinceLoad());
      expect(apiListChangesets).not.toHaveBeenCalled();
    });
  });
}
