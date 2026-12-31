// @vitest-environment jsdom
// The editor's archived card (liveworkspace/docs/specs/004-index/one-explorer.md "The editor's archived card", Work
// Tracker 2080): Bring Back for whoever may, in the account and in this browser alone, and who can for anyone else.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IndexError, type Item } from '@liveworkspace/index-client';
import {
  readThisBrowserStore,
  writeThisBrowserStore,
  type ThisBrowserItem,
} from '@liveworkspace/explorer/this-browser';
import type { ArchivedFile } from '../../hooks/persistence/useArchivedFile';
import { ArchivedCard } from './ArchivedCard';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

const FILE: ArchivedFile = { app: 'liveplanner', id: 'p1', here: false, framed: false };
const reached = (extra: Partial<Item> = {}) =>
  ({ id: 'p1', access: 'edit', sharedVia: null, trashedAt: null, archivedAt: 5, ...extra }) as Item;

function card(
  file: Partial<ArchivedFile> = {},
  item: Partial<Item> | Error = {},
  onOpenExplorer: (() => void) | null = () => {},
) {
  const getItem = vi.fn(() =>
    item instanceof Error ? Promise.reject(item) : Promise.resolve({ item: reached(item) }),
  );
  const updateItem = vi.fn().mockResolvedValue({ item: reached({ archivedAt: null }) });
  const reload = vi.fn();
  render(
    <ArchivedCard
      noun="plan"
      file={{ ...FILE, ...file }}
      onOpenExplorer={onOpenExplorer ?? undefined}
      deps={{ client: { getItem, updateItem }, reload }}
    />,
  );
  return { getItem, updateItem, reload };
}

const button = () => screen.findByRole('button', { name: 'Bring Back' });
const NO_ONE = 'Anyone in its space who can edit it can bring it back.';

describe('a file in its space’s Archive', () => {
  it('gives someone who may Bring Back, which brings it back and opens it here', async () => {
    const { getItem, updateItem, reload } = card();
    // Nothing is claimed of the person until the index has answered.
    expect(
      screen.getByText('This plan is in its space’s Archive, so it can’t be opened or edited.'),
    ).toBeTruthy();
    fireEvent.click(await button());
    expect(getItem).toHaveBeenCalledWith('p1');
    expect(
      screen.getByText(/Bring it back to its space’s Files to work on it again\./),
    ).toBeTruthy();
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    expect(updateItem).toHaveBeenCalledWith('p1', { folderId: null }, { fromArchived: true });
  });

  it('says who can to anyone else, and when the index can’t be asked', async () => {
    for (const item of [{ access: 'view' }, { sharedVia: 'ABCD' }, new Error('down')] as const) {
      card({}, item);
      expect(await screen.findByText(new RegExp(NO_ONE))).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Bring Back' })).toBeNull();
      expect(screen.getByRole('button', { name: 'Open Explorer' })).toBeTruthy();
      cleanup();
    }
  });

  it('opens one somebody else brought back meanwhile, and says when it couldn’t be', async () => {
    const first = card();
    first.updateItem.mockRejectedValue(new IndexError(409, 'not_archived'));
    fireEvent.click(await button());
    await waitFor(() => expect(first.reload).toHaveBeenCalled());
    cleanup();
    const second = card();
    second.updateItem.mockRejectedValueOnce(new IndexError(503, 'down'));
    fireEvent.click(await button());
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Couldn’t bring it back. Try again.',
    );
    expect(second.reload).not.toHaveBeenCalled();
    fireEvent.click(await button());
    await waitFor(() => expect(second.reload).toHaveBeenCalled());
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('asks and offers nothing inside someone else’s page', () => {
    const { getItem } = card({ framed: true }, {}, null);
    expect(screen.getByText(new RegExp(NO_ONE))).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    expect(getItem).not.toHaveBeenCalled();
  });
});

describe('a file archived in this browser alone', () => {
  const kept: ThisBrowserItem = {
    id: 'p1',
    title: 'Plan',
    createdAt: 1,
    updatedAt: 2,
    lastOpenedAt: null,
    trashedAt: null,
    archivedAt: 5,
  };

  it('is brought back here, to Offline, asking the index nothing', async () => {
    writeThisBrowserStore('liveplanner', { items: [kept], folders: [] });
    const { getItem, updateItem, reload } = card({ here: true });
    expect(
      screen.getByText(
        'This plan is in Offline’s Archive in this browser, so it can’t be opened or edited. Bring it back to Offline to work on it again.',
      ),
    ).toBeTruthy();
    fireEvent.click(await button());
    await waitFor(() => expect(reload).toHaveBeenCalled());
    expect(readThisBrowserStore('liveplanner').items[0]!.archivedAt ?? null).toBeNull();
    expect(getItem).not.toHaveBeenCalled();
    expect(updateItem).not.toHaveBeenCalled();
  });

  it('says when this browser won’t keep the change, and where to go from a frame', async () => {
    writeThisBrowserStore('liveplanner', { items: [kept], folders: [] });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    const { reload } = card({ here: true });
    fireEvent.click(await button());
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(reload).not.toHaveBeenCalled();
    cleanup();
    card({ here: true, framed: true });
    expect(screen.getByText(/Open it in its own tab to bring it back\./)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Bring Back' })).toBeNull();
  });
});
