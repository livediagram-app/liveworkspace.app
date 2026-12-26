import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { IndexError, type Folder, type IndexClient } from '@liveworkspace/index-client';
import { createFakeIndex } from '../test/fakeClient';
import { folderPath, useFolderStore } from './useFolders';

const folder = (
  id: string,
  parentId: string | null = null,
  teamId: string | null = null,
): Folder => ({
  id,
  name: id.toUpperCase(),
  parentId,
  teamId,
  ownerId: 'user_me',
  createdAt: 1,
  updatedAt: 1,
});

describe('useFolderStore', () => {
  it('loads every folder, page after page, once', async () => {
    const folders = Array.from({ length: 450 }, (_, i) => folder(`f${i}`));
    const index = createFakeIndex({ folders });
    const { result } = renderHook(() => useFolderStore(index.client, vi.fn(), vi.fn()));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.folders).toHaveLength(450);
    expect(index.count('listFolders')).toBe(3);
  });

  it('lists folders with the numbers in their names read as numbers, as the Details view sorts them', async () => {
    const named = (id: string, name: string) => ({ ...folder(id), name });
    const index = createFakeIndex({
      folders: [named('a', 'Folder 10'), named('b', 'folder 2'), named('c', 'Folder 1')],
    });
    const { result } = renderHook(() => useFolderStore(index.client, vi.fn(), vi.fn()));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.childrenOf(null, null).map((f) => f.name)).toEqual([
      'Folder 1',
      'folder 2',
      'Folder 10',
    ]);
  });

  it('shows a new folder at once and takes it away when refused', async () => {
    const index = createFakeIndex();
    const onError = vi.fn();
    const { result } = renderHook(() => useFolderStore(index.client, onError, vi.fn()));
    await waitFor(() => expect(result.current.loading).toBe(false));
    index.fail.set('createFolder', new IndexError(409, 'folder_exists'));
    let done: Promise<unknown> = Promise.resolve();
    act(() => {
      done = result.current.create({ name: 'Plans', parentId: null, teamId: null });
    });
    expect(result.current.childrenOf(null, null).map((f) => f.name)).toEqual(['Plans']);
    await act(() => done);
    expect(result.current.folders).toHaveLength(0);
    expect(onError).toHaveBeenCalledWith('A folder with that name is already here.');
  });

  it('keeps a folder made while the folders were still being read', async () => {
    let answer!: (page: { folders: Folder[]; nextCursor: null }) => void;
    const client = {
      listFolders: () => new Promise((resolve) => (answer = resolve)),
      createFolder: async (input: { id: string; name: string }) => ({
        folder: { ...folder(input.id), name: input.name },
      }),
    } as unknown as IndexClient;
    const { result } = renderHook(() => useFolderStore(client, vi.fn(), vi.fn()));
    await act(() => result.current.create({ name: 'Plans', parentId: null, teamId: null }));
    await act(async () => answer({ folders: [folder('old')], nextCursor: null }));
    expect(result.current.folders.map((f) => f.name)).toEqual(['OLD', 'Plans']);
  });

  it('renames at once and puts the old name back on a refusal', async () => {
    const index = createFakeIndex({ folders: [folder('a')] });
    const { result } = renderHook(() => useFolderStore(index.client, vi.fn(), vi.fn()));
    await waitFor(() => expect(result.current.loading).toBe(false));
    index.fail.set('updateFolder', new IndexError(403, 'forbidden'));
    let done: Promise<unknown> = Promise.resolve();
    act(() => {
      done = result.current.rename('a', 'Renamed');
    });
    expect(result.current.byId.get('a')!.name).toBe('Renamed');
    await act(() => done);
    expect(result.current.byId.get('a')!.name).toBe('A');
  });

  describe('two changes to one folder before the first is answered', () => {
    const start = async () => {
      const index = createFakeIndex({ folders: [folder('a'), folder('b')] });
      const answers: { ok: () => void; no: () => void }[] = [];
      index.client.updateFolder = () =>
        new Promise((resolve, reject) =>
          answers.push({
            ok: () => resolve({ folder: folder('a') }),
            no: () => reject(new IndexError(409, 'folder_exists')),
          }),
        );
      const { result } = renderHook(() => useFolderStore(index.client, vi.fn(), vi.fn()));
      await waitFor(() => expect(result.current.loading).toBe(false));
      act(() => void result.current.rename('a', 'First'));
      act(() => void result.current.rename('a', 'Second'));
      return { answers, name: () => result.current.byId.get('a')?.name };
    };

    it('keeps the newer name when the older is refused after it was taken', async () => {
      const { answers, name } = await start();
      await act(async () => answers[1]!.ok());
      await act(async () => answers[0]!.no());
      expect(name()).toBe('Second');
    });

    it('goes back to the older name, not the one before it, when only the newer is refused', async () => {
      const { answers, name } = await start();
      await act(async () => answers[0]!.ok());
      await act(async () => answers[1]!.no());
      expect(name()).toBe('First');
    });

    it('goes back to the first name when both are refused, newest first or last', async () => {
      const one = await start();
      await act(async () => one.answers[0]!.no());
      expect(one.name()).toBe('Second');
      await act(async () => one.answers[1]!.no());
      expect(one.name()).toBe('A');
      const two = await start();
      await act(async () => two.answers[1]!.no());
      await act(async () => two.answers[0]!.ok());
      expect(two.name()).toBe('First');
    });

    it('puts a folder back at the top, where the older move left it', async () => {
      const index = createFakeIndex({ folders: [folder('a', 'b'), folder('b'), folder('c')] });
      const { result } = renderHook(() => useFolderStore(index.client, vi.fn(), vi.fn()));
      await waitFor(() => expect(result.current.loading).toBe(false));
      const answers: { ok: () => void; no: () => void }[] = [];
      index.client.updateFolder = () =>
        new Promise((resolve, reject) =>
          answers.push({
            ok: () => resolve({ folder: folder('a') }),
            no: () => reject(new IndexError(500, 'unknown')),
          }),
        );
      act(() => void result.current.move('a', null));
      act(() => void result.current.move('a', 'c'));
      await act(async () => answers[1]!.no());
      expect(result.current.byId.get('a')?.parentId).toBeNull();
      await act(async () => answers[0]!.ok());
      expect(result.current.byId.get('a')?.parentId).toBeNull();
    });
  });

  it('reports a rename once the index took it, and not a refused one', async () => {
    const index = createFakeIndex({ folders: [folder('a')] });
    const onOrganise = vi.fn();
    const { result } = renderHook(() => useFolderStore(index.client, vi.fn(), vi.fn(), onOrganise));
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(() => result.current.rename('a', 'Plans'));
    expect(onOrganise).toHaveBeenCalledWith('Folder·Renamed', null);
    onOrganise.mockClear();
    index.fail.set('updateFolder', new IndexError(403, 'forbidden'));
    await act(() => result.current.rename('a', 'Other'));
    expect(onOrganise).not.toHaveBeenCalled();
  });

  it('deletes a folder, lifting its children, and reloads the lists once done', async () => {
    const index = createFakeIndex({ folders: [folder('a'), folder('b', 'a')] });
    const changed = vi.fn();
    const { result } = renderHook(() => useFolderStore(index.client, vi.fn(), changed));
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(() => result.current.remove('a'));
    expect(result.current.byId.get('b')!.parentId).toBeNull();
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it('puts a refused delete back, children and all', async () => {
    const index = createFakeIndex({ folders: [folder('a'), folder('b', 'a')] });
    const { result } = renderHook(() => useFolderStore(index.client, vi.fn(), vi.fn()));
    await waitFor(() => expect(result.current.loading).toBe(false));
    index.fail.set('deleteFolder', new IndexError(403, 'forbidden'));
    await act(() => result.current.remove('a'));
    expect(result.current.byId.get('a')).toBeDefined();
    expect(result.current.byId.get('b')!.parentId).toBe('a');
  });

  it('walks a folder path for breadcrumbs, safe from a cycle', () => {
    const a = folder('a', 'c');
    const b = folder('b', 'a');
    const c = folder('c', 'b');
    const byId = new Map([a, b, c].map((f) => [f.id, f]));
    expect(folderPath(byId, 'b').map((f) => f.id)).toHaveLength(3);
  });
});
