// @vitest-environment jsdom
// Data-linked shapes' store (docs/specs/009-elements/data-links.md) as the editor's build runs its hooks, through the
// React Compiler: the badge, the row card and the actions follow the host after the first render.
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';

const { DataLinkStore, DataLinkStoreContext, useDataLinkMeta } = await vi.importActual<
  typeof import('./data-link-store')
>('./data-link-store?compiled');

it('hands on the summary, the open card, the dialog and the actions as each changes', () => {
  const store = new DataLinkStore();
  const { result } = renderHook(() => useDataLinkMeta(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <DataLinkStoreContext value={store}>{children}</DataLinkStoreContext>
    ),
  });
  expect(result.current).toMatchObject({ store, summary: null, cardFor: null, dialogOpen: false });
  const actions = { ...store.actions, canEdit: true };
  act(() => store.setMeta(actions, { name: 'Launch', state: 'live' }));
  expect(result.current.summary).toEqual({ name: 'Launch', state: 'live' });
  expect(result.current.actions?.canEdit).toBe(true);
  act(() => store.setCardFor('a'));
  expect(result.current.cardFor).toBe('a');
  act(() => store.setDialogOpen(true));
  expect(result.current.dialogOpen).toBe(true);
});
