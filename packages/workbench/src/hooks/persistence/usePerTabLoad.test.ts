// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { createPerTabLoad } from './usePerTabLoad';

// What a tab keeps of its own when its content lands (each product's docs/specs/006-*/per-tab-storage.md).

type Tab = {
  id: string;
  name: string;
  elements: unknown[];
  folder?: string;
  folderColor?: string;
};

const stored: Tab = { id: 't2', name: 'Tab 2', elements: [{ id: 'e' }] };

function setup(load: () => Promise<{ tab: Tab; rev: number } | null>) {
  const usePerTabLoad = createPerTabLoad<Tab>({
    loadTabRevisioned: load,
    track: vi.fn(),
    startEditorTiming: () => ({ endAfterPaint: vi.fn(), cancel: vi.fn() }),
  });
  const tabsRef = { current: [{ id: 't2', name: 'Tab 2', elements: [] }] as Tab[] };
  const lastSavedTabsRef = { current: tabsRef.current };
  const opts = {
    hydrated: true,
    itemId: 'd1',
    selfId: 'me',
    sessionShareCode: null,
    sessionTabScope: null,
    tabsRef,
    loadedTabIdsRef: { current: new Set<string>() },
    setLoadedTabIds: vi.fn(),
    setTabLoadErrors: vi.fn(),
    lastSavedTabsRef,
    applyLoaded: (apply: (tabs: Tab[]) => Tab[]) => {
      tabsRef.current = apply(tabsRef.current);
    },
    noteChangesetSeen: vi.fn(),
  };
  const start: { retryNonce: number; activeId?: string } = { retryNonce: 0 };
  const hook = renderHook(
    ({ retryNonce, activeId = 't2' }: { retryNonce: number; activeId?: string }) =>
      usePerTabLoad({ ...opts, retryNonce, activeId }),
    { initialProps: start },
  );
  // An edit made on screen, which the autosave then takes as its baseline (a placeholder is never written).
  const edit = (patch: Partial<Tab>) => {
    tabsRef.current = tabsRef.current.map((t) => ({ ...t, ...patch }));
    lastSavedTabsRef.current = tabsRef.current;
  };
  return { hook, tabsRef, lastSavedTabsRef, edit };
}

it('keeps the name typed and the folder chosen while the tab was loading, and leaves the name to save', async () => {
  let land!: (v: { tab: Tab; rev: number }) => void;
  const { tabsRef, lastSavedTabsRef, edit } = setup(() => new Promise((r) => (land = r)));
  edit({ name: 'Roadmap', folder: 'Plans', folderColor: '#ff0000' });
  await act(async () => land({ tab: stored, rev: 1 }));
  expect(tabsRef.current[0]).toEqual({
    ...stored,
    name: 'Roadmap',
    folder: 'Plans',
    folderColor: '#ff0000',
  });
  expect(lastSavedTabsRef.current[0]!.name).toBe('Tab 2');
});

it('keeps a name typed over a load that failed, once Retry brings the tab', async () => {
  const load = vi.fn(async (): Promise<{ tab: Tab; rev: number } | null> => null);
  const { hook, tabsRef, edit } = setup(load);
  await act(async () => {});
  edit({ name: 'Roadmap' });
  load.mockResolvedValue({ tab: stored, rev: 1 });
  hook.rerender({ retryNonce: 1 });
  await act(async () => {});
  expect(tabsRef.current[0]).toMatchObject({ name: 'Roadmap', elements: [{ id: 'e' }] });
});

it('takes the stored name when nobody renamed the tab here', async () => {
  const { tabsRef } = setup(async () => ({
    tab: { ...stored, name: 'Renamed elsewhere' },
    rev: 1,
  }));
  await act(async () => {});
  expect(tabsRef.current[0]!.name).toBe('Renamed elsewhere');
});

it('brings in a tab renamed and left before it had loaded, so its new name saves', async () => {
  const load = vi.fn((): Promise<{ tab: Tab; rev: number } | null> => new Promise(() => {}));
  const { hook, tabsRef, lastSavedTabsRef, edit } = setup(load);
  // Seen as it is typed, ahead of the save that takes it as its baseline.
  tabsRef.current = tabsRef.current.map((t) => ({ ...t, name: 'Roadmap' }));
  hook.rerender({ retryNonce: 0 });
  edit({});
  load.mockResolvedValue({ tab: stored, rev: 1 });
  hook.rerender({ retryNonce: 0, activeId: 't1' });
  await act(async () => {});
  expect(tabsRef.current[0]).toMatchObject({ name: 'Roadmap', elements: [{ id: 'e' }] });
  expect(lastSavedTabsRef.current[0]!.name).toBe('Tab 2');
});

it('asks once for a renamed tab nobody is on when that fetch fails', async () => {
  const load = vi.fn(async (): Promise<{ tab: Tab; rev: number } | null> => null);
  const { hook, tabsRef } = setup(load);
  hook.rerender({ retryNonce: 0, activeId: 't1' });
  await act(async () => {});
  load.mockClear();
  tabsRef.current = tabsRef.current.map((t) => ({ ...t, name: 'Roadmap' }));
  for (let i = 0; i < 3; i++) {
    hook.rerender({ retryNonce: 0, activeId: 't1' });
    await act(async () => {});
  }
  expect(load).toHaveBeenCalledTimes(1);
});
