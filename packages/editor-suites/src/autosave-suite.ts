import type { Mock } from 'vitest';
import type { Bound, TestTab } from './bindings';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type AutosaveHarness = {
  journal: { current: { next: number } };
  refs: {
    lastSavedTabsRef: { current: TestTab[] };
    lastSavedNameRef: { current: string };
    loadedTabIdsRef: { current: Set<string> };
  };
  useSubject: Bound<
    [
      tabs: TestTab[],
      opsApplied: number,
      onTrashed?: () => void,
      changesetSeen?: ReadonlyMap<string, number>,
    ],
    { hasUnsavedChanges: () => boolean }
  >;
};

export type AutosaveBindings = {
  setup: () => AutosaveHarness;
  tab: (label: string) => TestTab;
  apiSaveTab: Mock<(...args: never[]) => Promise<number | null>>;
  apiSaveItemMeta: Mock<(...args: never[]) => unknown>;
  timing: Record<'endAfterPaint' | 'cancel' | 'end', Mock<(...args: never[]) => unknown>>;
  startEditorTiming: Mock<(...args: never[]) => unknown>;
  sampleSaveTiming: Mock<(...args: never[]) => boolean>;
  foldRemoteOpIntoBaseline: Bound<[baseline: object, op: object], void>;
  SAVE_RESAVE_GRACE_MS: number;
};

/** A product's autosave (docs/specs/006-document/per-tab-storage.md) over its own api, mocked by the caller, and mounted by its own harness. */
export function describeAutosave({
  setup,
  tab,
  apiSaveTab,
  apiSaveItemMeta,
  timing,
  startEditorTiming,
  sampleSaveTiming,
  foldRemoteOpIntoBaseline,
  SAVE_RESAVE_GRACE_MS,
}: AutosaveBindings): void {
  afterEach(() => vi.useRealTimers());

  describe('useAutosave and peer ops', () => {
    it('saves a local edit after the debounce', () => {
      const { useSubject } = setup();
      renderHook(({ tabs, n }) => useSubject(tabs, n), {
        initialProps: { tabs: [tab('mine')], n: 0 },
      });
      act(() => {
        vi.advanceTimersByTime(600);
      });
      expect(apiSaveTab).toHaveBeenCalledTimes(1);
    });

    it('stands down while an op is in the baseline but not on screen, then re-arms', () => {
      const { journal, useSubject } = setup();
      const { rerender } = renderHook(({ tabs, n }) => useSubject(tabs, n), {
        initialProps: { tabs: [tab('mine')], n: 0 },
      });
      // A peer op lands in the journal; the render carrying it has not happened yet.
      journal.current.next = 1;
      act(() => {
        vi.advanceTimersByTime(600);
      });
      expect(apiSaveTab).not.toHaveBeenCalled();
      // The render that includes the op re-arms the timer.
      rerender({ tabs: [tab('mine')], n: 1 });
      act(() => {
        vi.advanceTimersByTime(600);
      });
      expect(apiSaveTab).toHaveBeenCalledTimes(1);
    });
  });

  // docs/specs/016-platform/new-version-prompt.md: "Reload" waits until nothing edited is unsaved.
  describe('hasUnsavedChanges', () => {
    it('is true while an edit waits out the debounce or its save is in flight, false once saved', async () => {
      let finish: () => void = () => {};
      apiSaveTab.mockImplementationOnce(
        () => new Promise<number | null>((resolve) => (finish = () => resolve(null))),
      );
      const { useSubject } = setup();
      const { result } = renderHook(({ tabs, n }) => useSubject(tabs, n), {
        initialProps: { tabs: [tab('mine')], n: 0 },
      });
      expect(result.current.hasUnsavedChanges()).toBe(true);
      act(() => {
        vi.advanceTimersByTime(600);
      });
      expect(apiSaveTab).toHaveBeenCalledTimes(1);
      expect(result.current.hasUnsavedChanges()).toBe(true);
      await act(async () => {
        finish();
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(result.current.hasUnsavedChanges()).toBe(false);
    });

    it('is false when nothing differs from the last save', () => {
      const { useSubject } = setup();
      const { result } = renderHook(({ tabs, n }) => useSubject(tabs, n), {
        initialProps: { tabs: [tab('saved')], n: 0 },
      });
      expect(result.current.hasUnsavedChanges()).toBe(false);
    });
  });

  // docs/specs/024-agents/agent-changesets.md "The write path" step 8: each save says which
  // changesets its snapshot holds, from the same render as the snapshot.
  describe('useAutosave and changesets', () => {
    it('sends the seen revision of the tab it saves, and none for a tab without one', async () => {
      const { useSubject } = setup();
      const { rerender } = renderHook(({ tabs, seen }) => useSubject(tabs, 0, () => {}, seen), {
        initialProps: {
          tabs: [tab('mine')],
          seen: new Map([['t1', 5]]),
        },
      });
      act(() => {
        vi.advanceTimersByTime(600);
      });
      expect(apiSaveTab).toHaveBeenLastCalledWith(
        'me',
        'd1',
        expect.anything(),
        null,
        expect.objectContaining({ changesetSeen: 5 }),
      );
      rerender({ tabs: [tab('again')], seen: new Map() });
      // The tab's second save goes once its first has settled (tab-save-queue.ts).
      await act(async () => {
        vi.advanceTimersByTime(600);
        await vi.runAllTimersAsync();
      });
      expect(apiSaveTab).toHaveBeenLastCalledWith(
        'me',
        'd1',
        expect.anything(),
        null,
        expect.not.objectContaining({ changesetSeen: expect.anything() as unknown }),
      );
    });
  });

  // docs/specs/012-collaboration/collab-race-hardening.md "Saves": a tab's newer save never overtakes its older one.
  describe('useAutosave ordering', () => {
    it("holds a tab's newer save until its older one has landed", async () => {
      const { useSubject } = setup();
      let land!: (rev: number | null) => void;
      apiSaveTab.mockImplementationOnce(() => new Promise((r) => (land = r)));
      const { rerender } = renderHook(({ tabs }) => useSubject(tabs, 0, () => {}), {
        initialProps: { tabs: [tab('first')] },
      });
      act(() => {
        vi.advanceTimersByTime(600);
      });
      expect(apiSaveTab).toHaveBeenCalledTimes(1);
      rerender({ tabs: [tab('second')] });
      await act(async () => {
        vi.advanceTimersByTime(600);
        await Promise.resolve();
      });
      expect(apiSaveTab).toHaveBeenCalledTimes(1);
      await act(async () => {
        land(1);
        await vi.runAllTimersAsync();
      });
      expect(apiSaveTab).toHaveBeenCalledTimes(2);
    });
  });

  // docs/specs/006-document/per-tab-storage.md "New tabs and the tab order": the order only places rows that exist, so a
  // tab added with others (a template's tabs) is saved before the order naming it, or it lands at the end by its id.
  describe('useAutosave and new tabs', () => {
    it('still writes the order when a new tab fails to save', async () => {
      const { useSubject, refs } = setup();
      const added = { ...tab('new'), id: 't2', name: 'Backlog' };
      refs.loadedTabIdsRef.current.add('t2');
      apiSaveTab.mockImplementationOnce(() => Promise.reject(new Error('offline')));
      renderHook(({ tabs }) => useSubject(tabs, 0), {
        initialProps: { tabs: [tab('saved'), added] },
      });
      await act(async () => {
        vi.advanceTimersByTime(600);
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(apiSaveItemMeta).toHaveBeenCalledTimes(1);
    });

    // liveworkspace/docs/specs/011-workbench/two-people-one-element.md "When only the live connection is down": the name
    // here may be older than a rename this editor has not heard of.
    it('writes the order alone without the name', async () => {
      const { useSubject, refs } = setup();
      const other = { ...tab('saved'), id: 't2', name: 'Two' };
      refs.loadedTabIdsRef.current.add('t2');
      refs.lastSavedTabsRef.current = [tab('saved'), other];
      renderHook(({ tabs }) => useSubject(tabs, 0), {
        initialProps: { tabs: [other, tab('saved')] },
      });
      await act(async () => {
        vi.advanceTimersByTime(600);
        await vi.runAllTimersAsync();
      });
      const [, meta] = apiSaveItemMeta.mock.calls.at(-1) as unknown as [string, object];
      expect(meta).toMatchObject({ tabs: [{ id: 't2' }, { id: 't1' }] });
      expect(meta).not.toHaveProperty('name');
    });
  });

  // The Save timing (docs/specs/017-telemetry/timing-telemetry.md): Saving to Saved, sampled, never a
  // failed save.
  describe('useAutosave Save timing', () => {
    beforeEach(() => {
      Object.values(timing).forEach((fn) => fn.mockClear());
      startEditorTiming.mockClear();
      sampleSaveTiming.mockReset().mockReturnValue(true);
    });

    it('ends when the save lands', async () => {
      const { useSubject } = setup();
      renderHook(({ tabs }) => useSubject(tabs, 0), { initialProps: { tabs: [tab('mine')] } });
      await act(async () => vi.advanceTimersByTime(600));
      expect(startEditorTiming).toHaveBeenCalledWith('Save');
      expect(timing.end).toHaveBeenCalledTimes(1);
    });

    it('is dropped when the sampler holds it', async () => {
      sampleSaveTiming.mockReturnValue(false);
      const { useSubject } = setup();
      renderHook(({ tabs }) => useSubject(tabs, 0), { initialProps: { tabs: [tab('mine')] } });
      await act(async () => vi.advanceTimersByTime(600));
      expect(timing.end).not.toHaveBeenCalled();
      expect(timing.cancel).toHaveBeenCalled();
    });

    it('is dropped for a failed save', async () => {
      apiSaveTab.mockImplementationOnce(() => Promise.reject(new TypeError('Failed to fetch')));
      const { useSubject } = setup();
      renderHook(({ tabs }) => useSubject(tabs, 0), { initialProps: { tabs: [tab('mine')] } });
      await act(async () => vi.advanceTimersByTime(600));
      expect(timing.end).not.toHaveBeenCalled();
      expect(timing.cancel).toHaveBeenCalled();
    });
  });

  // docs/specs/012-collaboration/collab-race-hardening.md "A save that wrote over a peer's change writes again".
  describe('useAutosave and a peer change during a save', () => {
    const peerEdit = {
      kind: 'el' as const,
      tabId: 't1',
      op: { kind: 'update' as const, element: tab('peer').elements[0]! },
    };

    it('writes the tab again, as it is on screen, once the save has landed', async () => {
      const { journal, refs, useSubject } = setup();
      let land: (rev: number | null) => void = () => {};
      apiSaveTab.mockImplementationOnce(() => new Promise((resolve) => (land = resolve)));
      const { rerender } = renderHook(({ tabs, n }) => useSubject(tabs, n), {
        initialProps: { tabs: [tab('mine')], n: 0 },
      });
      await act(async () => vi.advanceTimersByTime(600));
      expect(apiSaveTab).toHaveBeenCalledTimes(1);
      // A peer's change arrives while our write is in flight: on screen and in the baseline.
      foldRemoteOpIntoBaseline(
        { tabs: refs.lastSavedTabsRef, name: refs.lastSavedNameRef, journal },
        peerEdit,
      );
      rerender({ tabs: [tab('peer')], n: 1 });
      await act(async () => land(null));
      await act(async () => vi.advanceTimersByTime(SAVE_RESAVE_GRACE_MS));
      await act(async () => vi.advanceTimersByTime(600));
      expect(apiSaveTab).toHaveBeenCalledTimes(2);
      expect(apiSaveTab.mock.calls[1]).toEqual(
        expect.arrayContaining([expect.objectContaining({ elements: tab('peer').elements })]),
      );
      // And once is enough: nothing changed since.
      await act(async () => vi.advanceTimersByTime(SAVE_RESAVE_GRACE_MS));
      await act(async () => vi.advanceTimersByTime(600));
      expect(apiSaveTab).toHaveBeenCalledTimes(2);
    });

    it('writes nothing more when no peer changed the tab', async () => {
      const { useSubject } = setup();
      renderHook(({ tabs, n }) => useSubject(tabs, n), {
        initialProps: { tabs: [tab('mine')], n: 0 },
      });
      await act(async () => vi.advanceTimersByTime(600));
      await act(async () => vi.advanceTimersByTime(SAVE_RESAVE_GRACE_MS));
      await act(async () => vi.advanceTimersByTime(600));
      expect(apiSaveTab).toHaveBeenCalledTimes(1);
    });
  });
}
