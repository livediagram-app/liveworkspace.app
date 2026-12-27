// @vitest-environment jsdom

// A connected row's name (docs/specs/030-knowledgebase/links-and-embeds.md "Connected files in the sidebar"): a
// writer's editor names the row after its file, as the index answers.
import { act, renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import { EditorChromeContext, createEditorChromeStore } from '@/app/document/[id]/EditorContext';
import { chromeValue } from '@/components/ask/test-chrome';
import type { ConnectedRowState } from '@/lib/knowledge/connected-row-store';

const rows = vi.hoisted(() => ({
  states: new Map<string, unknown>(),
  tell: () => {},
  resolve: vi.fn<(id: string) => Promise<unknown>>(),
}));
vi.mock('@/lib/knowledge/connected-row-store', () => ({
  connectedRowStoreFor: () => ({
    subscribe: (l: () => void) => {
      rows.tell = l;
      return () => {};
    },
    stateOf: (id: string) => rows.states.get(id),
    setGrant: () => {},
    request: () => {},
    resolve: rows.resolve,
  }),
}));
vi.mock('@/hooks/persistence/useIsOfflineDocument', () => ({ useIsOfflineDocument: () => false }));

const { useConnectedRows } = await import('./useConnectedRows');

const PLAN = { id: 'cn_planaaaaaaaaaaaa', app: 'liveplanner', itemId: 'p1' };
const MAP = { id: 'cn_mapbbbbbbbbbbbbb', app: 'livediagram', itemId: 'd1' };
const ready = (name: string): ConnectedRowState => ({
  kind: 'ready',
  href: 'https://x.test',
  name,
});

it('names the row once an answer, and never puts an old name back over a colleague’s newer one', () => {
  const renameTab = vi.fn();
  const value = (plan: string) =>
    chromeValue('edit', {
      renameTab,
      connectedTabs: { connected: new Set(), grant: async () => null },
      tabs: [
        { id: 'p', name: plan, elements: [], connection: PLAN },
        { id: 'm', name: 'Map', elements: [], connection: MAP },
      ],
    });
  const store = createEditorChromeStore(value('Launch'));
  rows.states.set(PLAN.id, ready('Launch Plan'));
  rows.states.set(MAP.id, { kind: 'asking' });
  renderHook(() => useConnectedRows(), {
    wrapper: ({ children }: { children: ReactNode }) =>
      createElement(EditorChromeContext.Provider, { value: store }, children),
  });
  expect(renameTab.mock.calls).toEqual([['p', 'Launch Plan']]);
  // The file is renamed, and a colleague who opened the knowledgebase since has the row follow it.
  act(() => store.set(value('Launch Plan 2')));
  // Another row's answer arrives here.
  rows.states.set(MAP.id, ready('Architecture Map'));
  act(() => rows.tell());
  expect(renameTab.mock.calls.slice(1)).toEqual([['m', 'Architecture Map']]);
});

it('asks again when a row that opened nothing is pressed, so a restored file opens', async () => {
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  const store = createEditorChromeStore(
    chromeValue('edit', {
      connectedTabs: { connected: new Set(), grant: async () => null },
      tabs: [{ id: 'p', name: 'Launch Plan', elements: [], connection: PLAN }],
    }),
  );
  rows.states.set(PLAN.id, { kind: 'broken', reason: 'gone' });
  rows.resolve.mockResolvedValue(ready('Launch Plan'));
  const { result } = renderHook(() => useConnectedRows(), {
    wrapper: ({ children }: { children: ReactNode }) =>
      createElement(EditorChromeContext.Provider, { value: store }, children),
  });
  await act(async () => result.current.connected!.onOpen('p'));
  expect(rows.resolve).toHaveBeenCalledWith(PLAN.id);
  expect(open).toHaveBeenCalledWith('https://x.test', '_blank', 'noopener');
  open.mockRestore();
});
