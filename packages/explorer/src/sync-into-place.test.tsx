// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { IndexError, type Folder, type Item } from '@liveworkspace/index-client';
import { forgetSpaces, sayTokenOwnSpace } from '@liveworkspace/ui/own-space';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  FOLDERS_WAIT_MS,
  listAllFolders,
  putInPlace,
  sameNameFolder,
  syncIntoPlace,
  useOfferedPlace,
  type FoldersRead,
  type SyncPlace,
} from './sync-into-place';

// liveworkspace/docs/specs/004-index/one-explorer.md "Sync keeps its place": the one way a synced Offline item finds
// its folder, for the editor's panel and the apps' action page alike.

const folder = (id: string, name: string, over: Partial<Folder> = {}): Folder => ({
  id,
  name,
  parentId: null,
  teamId: null,
  ownerId: 'u1',
  createdAt: 1,
  updatedAt: 1,
  ...over,
});
const read = (folders: Folder[], over: Partial<FoldersRead> = {}): FoldersRead => ({
  folders,
  loading: false,
  error: false,
  ...over,
});

/** The person's My Work is an ordinary space, as their token says. */
const convert = () => sayTokenOwnSpace({ id: 'my_u1', name: 'Ada’s Space', role: 'admin' });

afterEach(() => {
  forgetSpaces();
  vi.useRealTimers();
});

describe('sameNameFolder', () => {
  it('ignores case and spaces around it, the shallowest first, then by name', () => {
    const tree = [
      folder('deep', 'Trips', { parentId: 'p' }),
      folder('p', 'P'),
      folder('top', 'trips '),
    ];
    expect(sameNameFolder(tree, ' TRIPS')?.id).toBe('top');
    expect(sameNameFolder([folder('b', 'trips'), folder('a', 'Trips')], 'trips')?.name).toBe(
      ['Trips', 'trips'].sort((a, b) => a.localeCompare(b))[0],
    );
    expect(sameNameFolder(tree.slice(0, 2), 'trips')?.id).toBe('deep');
    expect(sameNameFolder(tree, 'None')).toBeNull();
    expect(sameNameFolder(tree, '  ')).toBeNull();
    expect(sameNameFolder(tree, null)).toBeNull();
  });

  it('ends on folders that hold each other', () => {
    const loop = [folder('a', 'Trips', { parentId: 'b' }), folder('b', 'B', { parentId: 'a' })];
    expect(sameNameFolder(loop, 'trips')?.id).toBe('a');
  });

  it('never offers a team’s folder, before the person’s own space is an ordinary one or after', () => {
    const team = [folder('t', 'Trips', { teamId: 'team-1' })];
    expect(sameNameFolder(team, 'Trips')).toBeNull();
    // Its id alone says nothing until the person's own space is known to be it.
    expect(sameNameFolder([folder('o', 'Trips', { teamId: 'my_u1' })], 'Trips')).toBeNull();
    convert();
    expect(sameNameFolder(team, 'Trips')).toBeNull();
  });

  it('takes a converted person’s folders, named with no space or with its id', () => {
    convert();
    expect(sameNameFolder([folder('o', 'Trips')], 'Trips')?.id).toBe('o');
    expect(sameNameFolder([folder('o', 'Trips', { teamId: 'my_u1' })], 'Trips')?.id).toBe('o');
  });
});

describe('listAllFolders', () => {
  it('reads every page, of one space or of all', async () => {
    const listFolders = vi
      .fn()
      .mockResolvedValueOnce({ folders: [folder('a', 'A')], nextCursor: 'next' })
      .mockResolvedValue({ folders: [folder('b', 'B')], nextCursor: null });
    const { signal } = new AbortController();
    expect((await listAllFolders({ listFolders }, signal, 'personal')).map((f) => f.id)).toEqual([
      'a',
      'b',
    ]);
    expect(listFolders.mock.calls[1]![0]).toEqual({ limit: 200, cursor: 'next', team: 'personal' });
    await listAllFolders({ listFolders }, signal);
    expect(listFolders.mock.calls[2]![0]).not.toHaveProperty('team');
  });
});

describe('useOfferedPlace', () => {
  const offered = (to: SyncPlace | { named: string }, first: FoldersRead) =>
    renderHook((folders: FoldersRead) => useOfferedPlace(to, folders), { initialProps: first });

  it('offers a place the person chose at once, whatever the folders do', () => {
    const to = { folderId: 'x', teamId: 'team-1' };
    const { result } = offered(to, read([], { loading: true }));
    expect(result.current).toEqual({ place: to, folder: null, unread: false });
  });

  it('waits for the folders, then keeps what it offered', () => {
    const trips = folder('t', 'Trips');
    const { result, rerender } = offered({ named: 'trips' }, read([], { loading: true }));
    expect(result.current).toBeNull();
    rerender(read([trips]));
    expect(result.current).toMatchObject({ place: { folderId: 't', teamId: null }, folder: trips });
    rerender(read([]));
    expect(result.current?.place.folderId).toBe('t');
  });

  it('tells no such folder from folders that couldn’t be read', () => {
    const top = { place: { folderId: null, teamId: null }, folder: null };
    expect(offered({ named: 'Trips' }, read([])).result.current).toEqual({ ...top, unread: false });
    expect(offered({ named: 'Trips' }, read([], { error: true })).result.current).toEqual({
      ...top,
      unread: true,
    });
  });

  it('waits only so long, and folders that come after change nothing', () => {
    vi.useFakeTimers();
    const { result, rerender } = offered({ named: 'Trips' }, read([], { loading: true }));
    act(() => void vi.advanceTimersByTime(FOLDERS_WAIT_MS - 1));
    expect(result.current).toBeNull();
    act(() => void vi.advanceTimersByTime(1));
    expect(result.current).toMatchObject({ unread: true, folder: null });
    rerender(read([folder('t', 'Trips')]));
    expect(result.current).toMatchObject({ unread: true, place: { folderId: null } });
  });
});

describe('putting it there', () => {
  const at = (folderId: string | null, teamId: string | null = null) =>
    vi.fn().mockResolvedValue({ item: { id: 'i', folderId, teamId } as Item });
  const trips: SyncPlace = { folderId: 't', teamId: null };

  it('moves it only when it isn’t there already', async () => {
    const move = vi.fn().mockResolvedValue(true);
    expect(await putInPlace('i', trips, { getItem: at('t'), move })).toBe(true);
    expect(move).not.toHaveBeenCalled();
    expect(await putInPlace('i', trips, { getItem: at(null), move })).toBe(true);
    expect(move).toHaveBeenCalledWith(expect.objectContaining({ id: 'i' }), trips);
  });

  it('takes a converted person’s space by its id for their own: no move between spaces', async () => {
    convert();
    const move = vi.fn().mockResolvedValue(true);
    expect(await putInPlace('i', trips, { getItem: at('t', 'my_u1'), move })).toBe(true);
    expect(move).not.toHaveBeenCalled();
    await putInPlace('i', trips, { getItem: at(null, 'my_u1'), move });
    expect(move.mock.calls[0]![1]).toEqual({ folderId: 't', teamId: 'my_u1' });
  });

  it('moves it between spaces where the person chose another', async () => {
    const move = vi.fn().mockResolvedValue(true);
    const team = { folderId: null, teamId: 'team-1' };
    await putInPlace('i', team, { getItem: at(null), move });
    expect(move.mock.calls[0]![1]).toEqual(team);
  });

  it('says it couldn’t when the read or the move fails', async () => {
    const lost = vi.fn().mockRejectedValue(new IndexError(503, 'down'));
    const move = vi.fn().mockResolvedValue(false);
    expect(await putInPlace('i', trips, { getItem: lost, move })).toBe(false);
    expect(await putInPlace('i', trips, { getItem: at(null), move })).toBe(false);
    expect(await putInPlace('i', trips, { getItem: at(null), move: lost })).toBe(false);
  });

  it('syncs first, and a sync that fails moves nothing', async () => {
    const order: string[] = [];
    const getItem = vi.fn(async () => {
      order.push('read');
      return { item: { id: 'i', folderId: 't', teamId: null } as Item };
    });
    const calls = { getItem, move: vi.fn() };
    const sync = async () => void order.push('sync');
    expect(await syncIntoPlace(sync, 'i', trips, calls)).toBe(true);
    expect(order).toEqual(['sync', 'read']);
    await expect(
      syncIntoPlace(() => Promise.reject(new Error('no')), 'i', trips, calls),
    ).rejects.toThrow('no');
    expect(getItem).toHaveBeenCalledTimes(1);
  });
});
