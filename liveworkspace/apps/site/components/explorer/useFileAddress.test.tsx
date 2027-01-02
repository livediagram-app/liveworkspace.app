// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExplorerView } from '@liveworkspace/explorer';
import type { Item } from '@liveworkspace/index-client';
import { useFileAddress } from './useFileAddress';

const file = (over: Partial<Item> = {}) =>
  ({
    id: 'f1',
    app: 'liveworkspace',
    kind: 'file',
    title: 'Plan.pdf',
    ownerId: 'me',
    teamId: null,
    folderId: 'site',
    trashedAt: null,
    sharedVia: null,
    summary: {},
    ...over,
  }) as Item;
const viewer = { id: 'me' } as never;
const FOLDER = { kind: 'folder', id: 'home' } as ExplorerView;

const renderAddress = (pathname: string, getItem = vi.fn(async () => ({ item: file() }))) => {
  const hook = renderHook(
    (p: { pathname: string; view: ExplorerView }) =>
      useFileAddress({ ...p, viewer, client: { getItem }, kept: null }),
    { initialProps: { pathname, view: FOLDER } },
  );
  return { ...hook, getItem };
};

beforeEach(() => window.history.replaceState(null, '', '/explorer/folder/home'));

describe('the file the address names', () => {
  it('is an entry over the list, replaced by the next, and Back closes it', () => {
    const { result, rerender, getItem } = renderAddress('/explorer/folder/home');
    const length = window.history.length;
    act(() => result.current.address.open('f1'));
    expect(window.location.pathname).toBe('/file/f1');
    expect(window.history.length).toBe(length + 1);
    rerender({ pathname: '/file/f1', view: { kind: 'home' } });
    expect(result.current.address.openId).toBe('f1');
    expect(result.current.view).toBe(FOLDER);
    act(() => result.current.address.move('f2'));
    expect(window.location.pathname).toBe('/file/f2');
    expect(window.history.length).toBe(length + 1);
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => {});
    act(() => result.current.address.close());
    expect(back).toHaveBeenCalled();
    back.mockRestore();
    // The list was there all along: nothing is read for it.
    expect(getItem).not.toHaveBeenCalled();
  });

  it('opened directly, shows its folder behind and closes onto it', async () => {
    const { result, getItem } = renderAddress('/file/f1');
    expect(result.current.pending).toBe(true);
    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(getItem).toHaveBeenCalledTimes(1);
    expect(result.current.view).toMatchObject({ kind: 'folder', id: 'site' });
    expect(result.current.address.item?.id).toBe('f1');
    expect(result.current.missing).toBe(false);
    act(() => result.current.address.close());
    expect(window.location.href).toContain('site');
  });

  it.each([
    ['is not there', vi.fn(async () => Promise.reject(new Error('404')))],
    ['is in the Trash', vi.fn(async () => ({ item: file({ trashedAt: 1 }) }))],
    ['is no file', vi.fn(async () => ({ item: file({ kind: 'plan' }) }))],
  ])('is missing when it %s', async (_, getItem) => {
    const { result } = renderAddress('/file/f1', getItem);
    await waitFor(() => expect(result.current.missing).toBe(true));
  });
});
