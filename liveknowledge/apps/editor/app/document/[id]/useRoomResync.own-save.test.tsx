// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Tab } from '@liveknowledge/document';

// docs/specs/012-collaboration/resync-without-reload.md "A copy older than this editor's own save is not applied": a
// save from here that lands between a resync's tab fetch and its apply leaves the baseline holding the edit, so the
// fetched pre-save copy must not replace it on screen or in the baseline.
const api = vi.hoisted(() => ({
  apiLoadDocument: vi.fn(),
  apiLoadShared: vi.fn(),
  apiLoadTabRevisioned: vi.fn(),
}));
vi.mock('@/lib/api-client', () => api);
vi.mock('@/lib/telemetry', () => ({ track: () => {} }));

import { createRemoteOpJournal, foldRemoteOpIntoBaseline } from './save-baseline';
import { useRoomResync } from './useRoomResync';

const box = {
  id: 'x',
  type: 'rectangle',
  x: 0,
  y: 0,
  width: 10,
  height: 10,
} as unknown as Tab['elements'][number];
const t = (elements: Tab['elements'] = []): Tab => ({ id: 'a', name: 'a', elements });

function setUp() {
  const savedRevs = new Map<string, number>();
  // An edit on screen, its save on the wire: the baseline does not hold it yet.
  let screen = [t([box])];
  const lastSaved = { current: [t()] };
  const journal = { current: createRemoteOpJournal() };
  const { result } = renderHook(() =>
    useRoomResync({
      documentId: 'd1',
      selfId: 'me',
      sessionShareCode: null,
      tabsRef: { current: screen },
      loadedTabIdsRef: { current: new Set(['a']) },
      applyRemoteTabs: (updater) => {
        screen = updater(screen);
      },
      lastSavedTabsRef: lastSaved,
      setTabLoadErrors: () => {},
      noteChangesetSeen: () => {},
      setDocumentName: () => {},
      lastSavedNameRef: { current: 'Doc' },
      savedRevOf: (tabId) => savedRevs.get(tabId),
      remoteOpJournalRef: journal,
    }),
  );
  // The save lands: the baseline moves to hold the edit, and its revision is noted.
  const saveLands = (saved = box) => {
    lastSaved.current = [t([saved])];
    savedRevs.set('a', 5);
  };
  // A peer's change of the box arrives: into the baseline, and onto the screen.
  const peerChanges = (element: typeof box) => {
    const op = { kind: 'el', tabId: 'a', op: { kind: 'update', element } } as const;
    foldRemoteOpIntoBaseline({ tabs: lastSaved, name: { current: 'Doc' }, journal }, op);
    screen = [t([element])];
  };
  const edit = (element: typeof box) => (screen = [t([element])]);
  return { resync: result.current, screen: () => screen, lastSaved, saveLands, peerChanges, edit };
}

const ids = (tabs: Tab[]) => tabs.map((tab) => tab.elements.map((el) => el.id));

describe('useRoomResync and a save from here landing mid-resync', () => {
  it('fetches the tab again and applies the copy that holds the save', async () => {
    api.apiLoadDocument.mockResolvedValue(null);
    api.apiLoadTabRevisioned.mockReset();
    let answer: (loaded: { tab: Tab; rev: number }) => void = () => {};
    api.apiLoadTabRevisioned
      .mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)))
      .mockResolvedValueOnce({ tab: t([box]), rev: 5 });
    const { resync, screen, lastSaved, saveLands } = setUp();
    let run!: Promise<void>;
    act(() => {
      run = resync();
    });
    saveLands();
    answer({ tab: t(), rev: 4 });
    await act(() => run);
    expect(api.apiLoadTabRevisioned).toHaveBeenCalledTimes(2);
    expect(ids(screen())).toEqual([['x']]);
    expect(ids(lastSaved.current)).toEqual([['x']]);
  });

  it('leaves the tab as it is when the copy is still older than the save', async () => {
    api.apiLoadDocument.mockResolvedValue(null);
    api.apiLoadTabRevisioned.mockReset();
    let answer: (loaded: { tab: Tab; rev: number }) => void = () => {};
    api.apiLoadTabRevisioned
      .mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)))
      .mockResolvedValueOnce({ tab: t(), rev: 4 });
    const { resync, screen, lastSaved, saveLands } = setUp();
    let run!: Promise<void>;
    act(() => {
      run = resync();
    });
    saveLands();
    answer({ tab: t(), rev: 4 });
    await act(() => run);
    expect(ids(screen())).toEqual([['x']]);
    expect(ids(lastSaved.current)).toEqual([['x']]);
  });

  it("keeps a change made here over a peer's that came during the first read", async () => {
    api.apiLoadDocument.mockResolvedValue(null);
    api.apiLoadTabRevisioned.mockReset();
    const at = (x: number) => ({ ...box, x });
    let answer: (loaded: { tab: Tab; rev: number }) => void = () => {};
    api.apiLoadTabRevisioned
      .mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)))
      .mockResolvedValueOnce({ tab: t([at(2)]), rev: 5 });
    const { resync, screen, lastSaved, saveLands, peerChanges, edit } = setUp();
    saveLands();
    let run!: Promise<void>;
    act(() => {
      run = resync();
    });
    peerChanges(at(1));
    // Moved again here, and saved: the second read holds it, and the peer's older move is not put back over it.
    edit(at(2));
    saveLands(at(2));
    answer({ tab: t([box]), rev: 4 });
    await act(() => run);
    expect(screen()[0]!.elements[0]).toMatchObject({ x: 2 });
    expect(lastSaved.current[0]!.elements[0]).toMatchObject({ x: 2 });
  });
});
