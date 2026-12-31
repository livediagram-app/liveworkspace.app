// @vitest-environment jsdom
import { describeAutosave } from '@liveworkspace/editor-suites/autosave-suite';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Tab } from '@livediagram/document';
import type { connectRoom } from '@/lib/api-client';

// The autosave stands down while a peer's op has reached the baseline but not yet this render's `tabs`
// (docs/specs/012-collaboration/collab-race-hardening.md), and re-arms on the render that carries it. The
// count of ops a render includes is state (react-state-and-effects.md), never a ref read during render.
const apiSaveTab = vi.fn((): Promise<number | null> => Promise.resolve(null));

const apiSaveDocumentMeta = vi.fn((): Promise<void> => Promise.resolve());

vi.mock('@/lib/api-client', () => ({
  apiSaveTab: (...a: unknown[]) => apiSaveTab(...(a as [])),
  apiDeleteTab: vi.fn(() => Promise.resolve()),
  apiSaveDocumentMeta: (...a: unknown[]) => apiSaveDocumentMeta(...(a as [])),
  flushDocumentSavesBeacon: vi.fn(),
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
  const setters = { setSaveStatus: vi.fn(), setSavedAt: vi.fn() };
  const noneSeen: ReadonlyMap<string, number> = new Map();
  const useSubject = (
    tabs: Tab[],
    opsApplied: number,
    onDocumentTrashed: () => void = () => {},
    changesetSeen: ReadonlyMap<string, number> = noneSeen,
    noteTabRevision?: (tabId: string, rev: number) => void,
    onSaveLanded?: Parameters<typeof useAutosave>[0]['onSaveLanded'],
    documentName = 'D',
  ) =>
    useAutosave({
      hydrated: true,
      documentId: 'd1',
      isReadOnly: false,
      tabs,
      documentName,
      selfId: 'me',
      sessionShareCode: null,
      opsApplied,
      ...refs,
      ...setters,
      onDocumentTrashed,
      changesetSeen,
      noteTabRevision,
      onSaveLanded,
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

  it('still sends again another tab’s save that failed beside it', async () => {
    const { ApiError } = await import('@/lib/api-client');
    const TooLarge = ApiError as unknown as new (action: string, status: number) => Error;
    apiSaveTab.mockImplementationOnce(() => Promise.reject(new TooLarge('save tab', 413)));
    apiSaveTab.mockImplementationOnce(() => Promise.reject(new TypeError('Failed to fetch')));
    const { useSubject } = setup();
    renderHook(({ tabs }) => useSubject(tabs, 0), {
      initialProps: { tabs: [tab('mine'), { ...tab('other'), id: 't2' }] },
    });
    await act(async () => {
      vi.advanceTimersByTime(600);
    });
    const first = apiSaveTab.mock.calls.length;
    await act(async () => {
      vi.advanceTimersByTime(5_000);
    });
    await act(async () => {
      vi.advanceTimersByTime(600);
    });
    expect(apiSaveTab.mock.calls.length).toBeGreaterThan(first);
  });
});

// docs/specs/006-document/per-tab-storage.md "Saving": what is on screen is compared again once a save lands, so a
// change undone while its save was on the wire never stays saved.
describe('useAutosave and a change undone under its save', () => {
  // Two steps: the landing's state change re-arms the debounce only once React has rendered it.
  const settle = async () => {
    await act(async () => void (await vi.advanceTimersByTimeAsync(1)));
    await act(async () => void (await vi.advanceTimersByTimeAsync(600)));
  };
  const labels = () =>
    apiSaveTab.mock.calls.map(
      (c) => ((c as unknown[])[2] as { elements: { label: string }[] }).elements[0]!.label,
    );

  it('writes the undone content once the save lands', async () => {
    const { useSubject } = setup();
    let land!: (rev: number | null) => void;
    apiSaveTab.mockImplementationOnce(() => new Promise((r) => (land = r)));
    const { rerender, result } = renderHook(({ tabs }) => useSubject(tabs, 0), {
      initialProps: { tabs: [tab('mine')] },
    });
    await act(async () => void (await vi.advanceTimersByTimeAsync(600)));
    rerender({ tabs: [tab('saved')] });
    await act(async () => void (await vi.advanceTimersByTimeAsync(600)));
    expect(labels()).toEqual(['mine']);
    land(1);
    await settle();
    expect(labels()).toEqual(['mine', 'saved']);
    expect(result.current.hasUnsavedChanges()).toBe(false);
  });

  it('writes it when the save failed, which may have landed all the same, and clears the failure', async () => {
    const { useSubject } = setup();
    const { isSaveFailing } = await import('@liveworkspace/workbench/lib/save-health');
    apiSaveTab.mockImplementationOnce(() => Promise.reject(new TypeError('Failed to fetch')));
    const { rerender } = renderHook(({ tabs }) => useSubject(tabs, 0), {
      initialProps: { tabs: [tab('mine')] },
    });
    await act(async () => void (await vi.advanceTimersByTimeAsync(600)));
    expect(isSaveFailing()).toBe(true);
    rerender({ tabs: [tab('saved')] });
    await act(async () => void (await vi.advanceTimersByTimeAsync(600)));
    expect(labels()).toEqual(['mine', 'saved']);
    expect(isSaveFailing()).toBe(false);
    // The retry timer finds nothing left to send.
    await act(async () => void (await vi.advanceTimersByTimeAsync(10_000)));
    expect(apiSaveTab).toHaveBeenCalledTimes(2);
  });

  it('writes a name put back after its save failed', async () => {
    const { useSubject } = setup();
    apiSaveDocumentMeta.mockImplementationOnce(() => Promise.reject(new TypeError('offline')));
    const tabs = [tab('saved')];
    const { rerender } = renderHook(
      ({ name }) => useSubject(tabs, 0, undefined, undefined, undefined, undefined, name),
      { initialProps: { name: 'New' } },
    );
    await act(async () => void (await vi.advanceTimersByTimeAsync(600)));
    rerender({ name: 'D' });
    await settle();
    expect(apiSaveDocumentMeta.mock.calls.map((c) => (c as unknown[])[1])).toEqual([
      expect.objectContaining({ name: 'New' }),
      expect.objectContaining({ name: 'D' }),
    ]);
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

beforeEach(() => {
  vi.useFakeTimers();
  apiSaveTab.mockClear();
  apiSaveDocumentMeta.mockClear();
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

// The last seen copy follows each landed save (offline-mode.md "Warm open of a cloud document").
describe('useAutosave and the last seen copy', () => {
  it('tells the last seen copy each landed save, with its baseline and revisions', async () => {
    const { refs, useSubject } = setup();
    const landed = vi.fn<NonNullable<Parameters<typeof useAutosave>[0]['onSaveLanded']>>();
    apiSaveTab.mockResolvedValueOnce(7);
    renderHook(({ tabs }) => useSubject(tabs, 0, () => {}, undefined, undefined, landed), {
      initialProps: { tabs: [tab('mine')] },
    });
    await act(async () => vi.advanceTimersByTime(600));
    expect(landed).toHaveBeenCalledTimes(1);
    const [{ tabs, name, revs }] = landed.mock.calls[0]!;
    expect(tabs).toBe(refs.lastSavedTabsRef.current);
    expect(name).toBe('D');
    expect([...revs]).toEqual([['t1', 7]]);
  });

  it('tells a landed save with no revision, and nothing for a failed one', async () => {
    const { useSubject } = setup();
    const landed = vi.fn<NonNullable<Parameters<typeof useAutosave>[0]['onSaveLanded']>>();
    const { rerender } = renderHook(
      ({ tabs }) => useSubject(tabs, 0, () => {}, undefined, undefined, landed),
      { initialProps: { tabs: [tab('mine')] } },
    );
    await act(async () => vi.advanceTimersByTime(600));
    expect([...landed.mock.calls[0]![0].revs]).toEqual([]);
    apiSaveTab.mockRejectedValueOnce(new Error('offline'));
    rerender({ tabs: [tab('again')] });
    await act(async () => vi.advanceTimersByTime(600));
    expect(landed).toHaveBeenCalledTimes(1);
  });
});

// docs/specs/012-collaboration/collab-race-hardening.md "Saves": the name and tab order are queued as a tab's writes.
describe('useAutosave and the name', () => {
  it('holds a newer name until the older one has landed', async () => {
    const { useSubject } = setup();
    let land!: () => void;
    apiSaveDocumentMeta.mockImplementationOnce(() => new Promise((r) => (land = r)));
    const tabs = [tab('saved')];
    const { rerender } = renderHook(
      ({ name }) => useSubject(tabs, 0, undefined, undefined, undefined, undefined, name),
      { initialProps: { name: 'First' } },
    );
    await act(async () => void (await vi.advanceTimersByTimeAsync(600)));
    rerender({ name: 'Second' });
    await act(async () => void (await vi.advanceTimersByTimeAsync(600)));
    expect(apiSaveDocumentMeta).toHaveBeenCalledTimes(1);
    land();
    await act(async () => void (await vi.advanceTimersByTimeAsync(600)));
    expect(apiSaveDocumentMeta.mock.calls.map((c) => (c as unknown[])[1])).toEqual([
      expect.objectContaining({ name: 'First' }),
      expect.objectContaining({ name: 'Second' }),
    ]);
  });
});

describe('useAutosave and a save that lands beside one that fails', () => {
  it('tells the room of an undo of what landed', async () => {
    const { refs, useSubject } = setup();
    const send = vi.fn();
    refs.roomRef.current = {
      send,
      sequence: (op: unknown) => {
        send({ kind: 'op', op });
        return Promise.resolve(true);
      },
      cursor: () => null,
    } as unknown as Room;
    apiSaveDocumentMeta.mockRejectedValueOnce(new Error('dropped'));
    const { rerender } = renderHook(
      ({ tabs, name }) => useSubject(tabs, 0, () => {}, undefined, undefined, undefined, name),
      { initialProps: { tabs: [tab('mine')], name: 'Renamed' } },
    );
    const labels = () =>
      (
        send.mock.calls as [{ op: { kind: string; op?: { element: { label: string } } } }][]
      ).flatMap(([msg]) => (msg.op.kind === 'el' ? [msg.op.op!.element.label] : []));
    await act(async () => vi.advanceTimersByTimeAsync(600));
    expect(labels()).toEqual(['mine']);
    // The rename failed; the box is put back as it was before it is tried again.
    rerender({ tabs: [tab('saved')], name: 'Renamed' });
    await act(async () => vi.advanceTimersByTimeAsync(10_000));
    expect(labels()).toEqual(['mine', 'saved']);
    expect(refs.lastSavedTabsRef.current[0]!.elements[0]).toMatchObject({ label: 'saved' });
  });
});
