// @vitest-environment jsdom
import { describeAutosave } from '@liveworkspace/editor-suites/autosave-suite';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Tab } from '@livedocuments/document';
import type { connectRoom } from '@/lib/api-client';
import { whenTabSaved } from '@liveworkspace/workbench/lib/tab-saved';

// The autosave stands down while a peer's op has reached the baseline but not yet this render's `tabs`
// (docs/specs/012-collaboration/collab-race-hardening.md), and re-arms on the render that carries it. The
// count of ops a render includes is state (react-state-and-effects.md), never a ref read during render.
const apiSaveTab = vi.fn((): Promise<number | null> => Promise.resolve(null));

const apiSaveDocumentMeta = vi.fn((): Promise<void> => Promise.resolve());

vi.mock('@/lib/api-client', () => ({
  apiSaveTab: (...a: unknown[]) => apiSaveTab(...(a as [])),
  apiDeleteTab: (...a: unknown[]) => apiDeleteTab(...(a as [])),
  apiSaveDocumentMeta: (...a: unknown[]) => apiSaveDocumentMeta(...(a as [])),
  flushDocumentSavesBeacon: (...a: unknown[]) => flushBeacon(...(a as [])),
  reportSaveFailure: vi.fn(),
  connectRoom: vi.fn(),
  ApiError: class ApiError extends Error {
    status: number;
    constructor(action: string, status: number) {
      super(`${action} failed: ${status}`);
      this.status = status;
    }
  },
  SessionTokenUnavailableError: class SessionTokenUnavailableError extends Error {},
}));

const timing = vi.hoisted(() => ({ end: vi.fn(), cancel: vi.fn(), endAfterPaint: vi.fn() }));

const sampleSaveTiming = vi.hoisted(() => vi.fn(() => true));

const startEditorTiming = vi.hoisted(() => vi.fn(() => timing));

vi.mock('@/lib/timing', () => ({ sampleSaveTiming, startEditorTiming }));

const { useAutosave } = await import('./useAutosave');

const { createRemoteOpJournal, foldRemoteOpIntoBaseline, SAVE_RESAVE_GRACE_MS } =
  await import('./save-baseline');

const tab = (label: string): Tab =>
  ({
    id: 't1',
    name: 'A',
    elements: [
      { id: 'e1', type: 'shape', shape: 'square', x: 0, y: 0, width: 10, height: 10, label },
    ],
  }) as unknown as Tab;

function setup() {
  const journal = { current: createRemoteOpJournal() };
  const refs = {
    lastSavedTabsRef: { current: [tab('saved')] },
    lastSavedNameRef: { current: 'D' },
    loadedTabIdsRef: { current: new Set(['t1']) },
    remoteOpJournalRef: journal,
    previewingRef: { current: false },
    roomRef: { current: null as Room | null },
  };
  // Stable, as the real state setters are: a fresh function each render would re-run the save
  // effect on every render and hide whether it re-runs for the right reason.
  const setters = { setSaveStatus: vi.fn(), setSavedAt: vi.fn(), setDocumentList: vi.fn() };
  const noneSeen: ReadonlyMap<string, number> = new Map();
  const useSubject = (
    tabs: Tab[],
    opsApplied: number,
    onDocumentTrashed: () => void = () => {},
    changesetSeen: ReadonlyMap<string, number> = noneSeen,
    noteTabRevision?: (tabId: string, rev: number) => void,
  ) =>
    useAutosave({
      hydrated: true,
      documentId: 'd1',
      isReadOnly: false,
      tabs,
      documentName: 'D',
      selfId: 'me',
      sessionShareCode: null,
      opsApplied,
      ...refs,
      ...setters,
      onDocumentTrashed,
      changesetSeen,
      noteTabRevision,
    });
  return { journal, refs, useSubject };
}

describe('useAutosave and the Trash', () => {
  it('reports a save refused as trashed to the current callback, and stops writing', async () => {
    const { DocumentTrashedError } = await import('@/lib/document-trashed');
    apiSaveTab.mockImplementation(() => Promise.reject(new DocumentTrashedError('d1')));
    const { useSubject } = setup();
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = renderHook(({ tabs, cb }) => useSubject(tabs, 0, cb), {
      initialProps: { tabs: [tab('mine')], cb: first },
    });
    // A new callback identity (the caller's inline arrow) must not re-arm the debounce...
    rerender({ tabs: [tab('mine')], cb: second });
    await act(async () => {
      vi.advanceTimersByTime(600);
    });
    expect(apiSaveTab).toHaveBeenCalledTimes(1);
    // ...and the refusal reaches the callback the caller passes now.
    expect(second).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
    // Writes stop: a later edit is not sent.
    rerender({ tabs: [tab('edited again')], cb: second });
    await act(async () => {
      vi.advanceTimersByTime(600);
    });
    expect(apiSaveTab).toHaveBeenCalledTimes(1);
    apiSaveTab.mockImplementation(() => Promise.resolve(null));
  });
});

describe('useAutosave after a failed save', () => {
  it('retries on its own after a network failure, with no further edit', async () => {
    apiSaveTab.mockImplementationOnce(() => Promise.reject(new TypeError('Failed to fetch')));
    const { useSubject } = setup();
    renderHook(({ tabs }) => useSubject(tabs, 0), { initialProps: { tabs: [tab('mine')] } });
    await act(async () => {
      vi.advanceTimersByTime(600);
    });
    expect(apiSaveTab).toHaveBeenCalledTimes(1);
    // The first retry comes after the backoff, then the usual debounce.
    await act(async () => {
      vi.advanceTimersByTime(5_000);
    });
    await act(async () => {
      vi.advanceTimersByTime(600);
    });
    expect(apiSaveTab).toHaveBeenCalledTimes(2);
  });

  // docs/specs/007-editor/load-recovery.md "Offline": reconnecting saves at once.
  it('retries as soon as the browser is back online, not after the backoff', async () => {
    apiSaveTab.mockImplementationOnce(() => Promise.reject(new TypeError('Failed to fetch')));
    const { useSubject } = setup();
    renderHook(({ tabs }) => useSubject(tabs, 0), { initialProps: { tabs: [tab('mine')] } });
    await act(async () => {
      vi.advanceTimersByTime(600);
    });
    expect(apiSaveTab).toHaveBeenCalledTimes(1);
    await act(async () => {
      window.dispatchEvent(new Event('online'));
    });
    await act(async () => {
      vi.advanceTimersByTime(600);
    });
    expect(apiSaveTab).toHaveBeenCalledTimes(2);
  });

  it('does not save on reconnect when nothing is waiting to retry', async () => {
    const { useSubject } = setup();
    renderHook(({ tabs }) => useSubject(tabs, 0), { initialProps: { tabs: [tab('mine')] } });
    await act(async () => {
      vi.advanceTimersByTime(600);
    });
    expect(apiSaveTab).toHaveBeenCalledTimes(1);
    await act(async () => {
      window.dispatchEvent(new Event('online'));
      vi.advanceTimersByTime(600);
    });
    expect(apiSaveTab).toHaveBeenCalledTimes(1);
  });

  it('does not retry a refusal', async () => {
    const { ApiError } = await import('@/lib/api-client');
    const Refusal = ApiError as unknown as new (action: string, status: number) => Error;
    apiSaveTab.mockImplementationOnce(() => Promise.reject(new Refusal('save tab', 403)));
    const { useSubject } = setup();
    renderHook(({ tabs }) => useSubject(tabs, 0), { initialProps: { tabs: [tab('mine')] } });
    await act(async () => {
      vi.advanceTimersByTime(600);
    });
    await act(async () => {
      vi.advanceTimersByTime(120_000);
    });
    expect(apiSaveTab).toHaveBeenCalledTimes(1);
  });
});

// per-tab-storage.md "A tab too big to save says so": a 413 waits for an edit, never a timer.
describe('useAutosave with a tab too big to save', () => {
  it('does not retry on a timer, and saves again on the next edit', async () => {
    const { ApiError } = await import('@/lib/api-client');
    const TooLarge = ApiError as unknown as new (action: string, status: number) => Error;
    apiSaveTab.mockImplementationOnce(() => Promise.reject(new TooLarge('save tab', 413)));
    const { useSubject } = setup();
    const view = renderHook(({ tabs }) => useSubject(tabs, 0), {
      initialProps: { tabs: [tab('mine')] },
    });
    await act(async () => {
      vi.advanceTimersByTime(600);
    });
    await act(async () => {
      vi.advanceTimersByTime(120_000);
    });
    expect(apiSaveTab).toHaveBeenCalledTimes(1);
    view.rerender({ tabs: [tab('smaller')] });
    await act(async () => {
      vi.advanceTimersByTime(600);
    });
    expect(apiSaveTab).toHaveBeenCalledTimes(2);
  });
});

describeAutosave({
  setup,
  tab,
  apiSaveTab,
  apiSaveItemMeta: apiSaveDocumentMeta,
  timing,
  startEditorTiming,
  sampleSaveTiming,
  foldRemoteOpIntoBaseline,
  SAVE_RESAVE_GRACE_MS,
});

type Room = ReturnType<typeof connectRoom>;

const apiDeleteTab = vi.fn((): Promise<void> => Promise.resolve());

const flushBeacon = vi.fn((): void => undefined);

beforeEach(() => {
  vi.useFakeTimers();
  apiSaveTab.mockClear();
  apiSaveDocumentMeta.mockClear();
  apiDeleteTab.mockClear();
  flushBeacon.mockClear();
});

// The selection reference names the revision the editor knows (docs/specs/013-workspace/blueprints/
// workbench-embeds.md "The selection reference"): a save's answer is one.
describe('useAutosave and tab revisions', () => {
  it('notes the revision each save wrote, and nothing when the answer names none', async () => {
    const { useSubject } = setup();
    const noted = vi.fn();
    apiSaveTab.mockResolvedValueOnce(12);
    const { rerender } = renderHook(({ tabs }) => useSubject(tabs, 0, () => {}, undefined, noted), {
      initialProps: { tabs: [tab('mine')] },
    });
    await act(async () => vi.advanceTimersByTime(600));
    expect(noted).toHaveBeenCalledWith('t1', 12);

    rerender({ tabs: [tab('again')] });
    await act(async () => vi.advanceTimersByTime(600));
    expect(noted).toHaveBeenCalledTimes(1);
  });
});

describe('useAutosave and waiting creates', () => {
  it('notes each saved tab, so a sheet waiting for its new tab is sent (issue #984)', async () => {
    const { useSubject } = setup();
    let saved: boolean | null = null;
    void whenTabSaved('d1', 't1', 5_000).then((v) => (saved = v));
    renderHook(({ tabs }) => useSubject(tabs, 0), { initialProps: { tabs: [tab('mine')] } });
    await act(async () => vi.advanceTimersByTime(600));
    expect(saved).toBe(true);
  });
});

// docs/specs/006-document/per-tab-storage.md "Retrying a failed save": the failed save may have made the tab.
describe('useAutosave and a new tab whose first save looked failed', () => {
  const second = { ...tab('new'), id: 't2' };
  const failFirstSave = async () => {
    apiSaveTab.mockImplementationOnce(() => Promise.reject(new TypeError('Failed to fetch')));
    const { refs, useSubject } = setup();
    refs.loadedTabIdsRef.current.add('t2');
    const saved = refs.lastSavedTabsRef.current;
    const hook = renderHook(({ tabs }) => useSubject(tabs, 0), {
      initialProps: { tabs: [...saved, second] },
    });
    await act(async () => vi.advanceTimersByTime(600));
    return { ...hook, saved };
  };

  it('deletes it on the server when it is undone before the retry, once', async () => {
    const { rerender, result, saved } = await failFirstSave();
    rerender({ tabs: saved });
    expect(result.current.hasUnsavedChanges()).toBe(true);
    await act(async () => vi.advanceTimersByTime(600));
    expect(apiDeleteTab.mock.calls.map((c) => (c as unknown[])[2])).toEqual(['t2']);
    expect(result.current.hasUnsavedChanges()).toBe(false);
    rerender({ tabs: [...saved] });
    await act(async () => vi.advanceTimersByTime(10_000));
    expect(apiDeleteTab).toHaveBeenCalledTimes(1);
  });

  it('deletes it as the page closes, when that comes first', async () => {
    const { rerender, saved } = await failFirstSave();
    rerender({ tabs: saved });
    act(() => void window.dispatchEvent(new Event('pagehide')));
    expect(flushBeacon).toHaveBeenCalledWith(expect.objectContaining({ deletedIds: ['t2'] }));
  });

  it('saves it again and deletes nothing when it is still there', async () => {
    const { saved } = await failFirstSave();
    await act(async () => vi.advanceTimersByTime(5_000));
    await act(async () => vi.advanceTimersByTime(600));
    expect(apiSaveTab).toHaveBeenCalledTimes(2);
    expect(apiDeleteTab).not.toHaveBeenCalled();
    expect(saved).toHaveLength(1);
  });
});

describe('useAutosave and a new tab deleted while its first save is on the wire', () => {
  it('deletes it on the server once that save lands, when another edit goes with it', async () => {
    let land = () => {};
    apiSaveTab.mockImplementationOnce(() => new Promise((ok) => (land = () => ok(null))));
    const { refs, useSubject } = setup();
    refs.loadedTabIdsRef.current.add('t2');
    const saved = refs.lastSavedTabsRef.current;
    const second = { ...tab('new'), id: 't2' };
    const { rerender, result } = renderHook(({ tabs }) => useSubject(tabs, 0), {
      initialProps: { tabs: [...saved, second] },
    });
    await act(async () => vi.advanceTimersByTime(600));
    const edited = { ...tab('edited'), id: saved[0]!.id };
    rerender({ tabs: [edited] });
    await act(async () => vi.advanceTimersByTime(600));
    // Behind the save that makes it, never ahead.
    expect(apiDeleteTab).not.toHaveBeenCalled();
    await act(async () => land());
    await act(async () => vi.advanceTimersByTime(5_000));
    expect(apiDeleteTab.mock.calls.map((c) => (c as unknown[])[2])).toEqual(['t2']);
    expect(result.current.hasUnsavedChanges()).toBe(false);
  });
});

// docs/specs/006-document/per-tab-storage.md "New tabs and the tab order": the order only places rows that exist, so a
// tab added with others (a template's tabs) is saved before the order naming it, or it lands at the end by its id.
describe('useAutosave and new tabs', () => {
  it('writes the tab order once the new tabs it names are saved', async () => {
    const { useSubject, refs } = setup();
    const added = { ...tab('new'), id: 't2', name: 'Backlog' };
    refs.loadedTabIdsRef.current.add('t2');
    let land!: (rev: number | null) => void;
    apiSaveTab.mockImplementation((...a: unknown[]) =>
      (a[2] as Tab).id === 't2' ? new Promise((r) => (land = r)) : Promise.resolve(null),
    );
    renderHook(({ tabs }) => useSubject(tabs, 0), {
      initialProps: { tabs: [tab('saved'), added] },
    });
    await act(async () => {
      vi.advanceTimersByTime(600);
      await Promise.resolve();
    });
    expect(apiSaveTab).toHaveBeenCalledTimes(1);
    expect(apiSaveDocumentMeta).not.toHaveBeenCalled();
    await act(async () => {
      land(1);
      await vi.runAllTimersAsync();
    });
    expect(apiSaveDocumentMeta).toHaveBeenCalledTimes(1);
    expect(apiSaveDocumentMeta.mock.calls[0]).toEqual(
      expect.arrayContaining([expect.objectContaining({ tabs: [{ id: 't1' }, { id: 't2' }] })]),
    );
    apiSaveTab.mockReset();
    apiSaveTab.mockImplementation(() => Promise.resolve(null));
  });
});
