// The app's action page with the app's own Sync behind it (liveworkspace/docs/specs/004-index/one-explorer.md "Where Sync
// puts it"): the real page over the real conversion, whose api and store are offline-convert-suite's mocks. What an app
// syncs must land, under the id the page reads back, in the account folder named like its local one.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { App, Folder } from '@liveworkspace/index-client';
import { writeThisBrowserStore } from '@liveworkspace/explorer/this-browser';
import type { OfflineActionPageProps } from '@liveworkspace/workbench/components/offline-action/OfflineActionPage';
import type { ComponentType } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nounCapitalised } from './bindings';
import { apiClient, store } from './offline-convert-suite';

const RETURN = 'https://staging.liveworkspace.app/explorer/offline';
const ACCOUNT_FOLDER: Folder = {
  id: 'account-trips',
  name: 'Trips',
  parentId: null,
  teamId: null,
  ownerId: 'u1',
  createdAt: 1,
  updatedAt: 1,
};

type Placed = { id: string; folderId: string | null; teamId: string | null };
/** What the app's api has made, as the index lists it. */
const account = new Map<string, Placed>();

const found = (id: string) => {
  const item = account.get(id);
  if (!item) throw new Error(`not in the account: ${id}`);
  return item;
};
export const actionIndexClientMock = (): object => ({
  INDEX_BASE: '/api/index',
  indexClient: {
    listFolders: async () => ({ folders: [ACCOUNT_FOLDER], nextCursor: null }),
    getItem: async (id: string) => ({ item: found(id) }),
    updateItem: async (id: string, input: Partial<Placed>) => ({
      item: Object.assign(found(id), input),
    }),
  },
});

/** What the page was last mounted with, and where it went. */
export const mounted: { props: OfflineActionPageProps | null } = { props: null };
const replace = vi.fn();

/** The real page, its props kept, reading an address of the suite's: jsdom can't leave its own. */
export async function actionPageMock(
  importActual: () => Promise<{ OfflineActionPage: ComponentType<OfflineActionPageProps> }>,
): Promise<object> {
  const actual = await importActual();
  const search = `?${new URLSearchParams({ do: 'sync', id: 'd1', return: RETURN })}`;
  return {
    ...actual,
    OfflineActionPage: (props: OfflineActionPageProps) => {
      mounted.props = props;
      return (
        <actual.OfflineActionPage
          {...props}
          location={{ search, host: 'staging.example.app', replace }}
          referrer="https://staging.liveworkspace.app/"
        />
      );
    },
  };
}

/** `signIn` makes the app's account known before the page mounts. */
export function describeOfflineActionSync({
  app,
  noun,
  Page,
  signIn,
}: {
  app: App;
  noun: string;
  Page: ComponentType;
  signIn: () => void;
}): void {
  describe('Sync from a local folder', () => {
    afterEach(() => {
      cleanup();
      account.clear();
      localStorage.clear();
    });

    it('offers the account folder of its name, and the app’s own sync lands in it', async () => {
      const at = { createdAt: 1, updatedAt: 2 };
      writeThisBrowserStore(app, {
        items: [
          {
            id: 'd1',
            title: 'Roadmap',
            ...at,
            lastOpenedAt: null,
            trashedAt: null,
            folderId: 'f1',
          },
        ],
        folders: [{ id: 'f1', name: 'Trips', parentId: null, ...at }],
      });
      apiClient.apiCreateItem.mockImplementation(
        async (_owner: string, made: { id: string; folderId?: string | null }) => {
          account.set(made.id, { id: made.id, folderId: made.folderId ?? null, teamId: null });
        },
      );
      signIn();
      render(<Page />);
      expect(await screen.findByText('Into Trips, in My Work')).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: `Sync ${nounCapitalised(noun)}` }));
      await waitFor(() => expect(replace).toHaveBeenCalledWith(RETURN));
      expect(account.get('d1')?.folderId).toBe(ACCOUNT_FOLDER.id);
      // Synced by the app's own conversion: made there once, then gone from this browser.
      expect(apiClient.apiCreateItem).toHaveBeenCalledTimes(1);
      expect(store.offlineDeleteIfUnchanged).toHaveBeenCalledTimes(1);
      await act(async () => {});
    });
  });
}
