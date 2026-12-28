// @vitest-environment jsdom
// The page tree's marks (docs/specs/030-knowledgebase/verification.md) as the editor's build works them out, through
// the React Compiler: a page kept in context is marked at once, before the tab list carries the field.
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';

const world = vi.hoisted(() => {
  let version = 0;
  const listeners = new Set<() => void>();
  const fields: Record<string, unknown> = {};
  return {
    fields,
    version: () => version,
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    tell: () => {
      version++;
      for (const l of [...listeners]) l();
    },
  };
});
vi.mock('@/lib/knowledge/page-knowledge-store', async (actual) => {
  const real = await actual<typeof import('@/lib/knowledge/page-knowledge-store')>();
  return {
    ...real,
    pageKnowledgeStore: {
      ...real.pageKnowledgeStore,
      version: world.version,
      subscribe: world.subscribe,
      fieldsOf: (page: { id: string }) => world.fields[page.id],
    },
  };
});

import { chromeValue } from '@/components/ask/test-chrome';
import { createEditorChromeStore, EditorChromeContext } from '@/app/document/[id]/EditorContext';

const { usePageTreeModel } = await vi.importActual<typeof import('./usePageTreeModel')>(
  './usePageTreeModel?compiled',
);

it('marks a page as its fields change', () => {
  const store = createEditorChromeStore(
    chromeValue('edit', {
      followMe: {},
      connectedTabs: { connected: new Set() },
      participantsByTab: new Map(),
      isOutOfScope: () => false,
    }),
  );
  const page = store.get().tabs[0]!.id;
  const { result } = renderHook(() => usePageTreeModel(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <EditorChromeContext value={store}>{children}</EditorChromeContext>
    ),
  });
  expect(result.current.knowledge!.inContext.has(page)).toBe(false);
  act(() => {
    world.fields[page] = { context: true };
    world.tell();
  });
  expect(result.current.knowledge!.inContext.has(page)).toBe(true);
});
