// The pointers on liveworkspace.app (liveworkspace/docs/specs/004-index/one-explorer.md "Offline on liveworkspace.app"):
// read once the person is known, again as the tab comes back and for someone else, and nothing on a failure.
// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { IndexError, type ListedOfflinePointer } from '@liveworkspace/index-client';
import { useOfflinePointers } from './offline-pointers';

const p = (id: string): ListedOfflinePointer => ({
  id,
  app: 'livediagram',
  kind: 'canvas',
  title: id,
  updatedAt: 1,
  here: true,
});

const showing = (state: DocumentVisibilityState) => {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
};

describe('useOfflinePointers', () => {
  it('reads nothing until the person is known', () => {
    const client = { listOfflinePointers: vi.fn() };
    const { result } = renderHook(() => useOfflinePointers(client, null));
    expect(result.current).toEqual({ items: [], archived: [], loaded: false });
    expect(client.listOfflinePointers).not.toHaveBeenCalled();
  });

  it('reads them, again as the tab comes back, and again for someone else', async () => {
    const client = {
      listOfflinePointers: vi
        .fn()
        .mockResolvedValueOnce({ items: [p('a')] })
        .mockResolvedValueOnce({ items: [p('a'), p('b')] })
        .mockResolvedValue({ items: [p('c')] }),
    };
    const first: { who: string | null } = { who: 'guest_1' };
    const { result, rerender } = renderHook(({ who }) => useOfflinePointers(client, who), {
      initialProps: first,
    });
    await waitFor(() => expect(result.current).toMatchObject({ items: [p('a')], loaded: true }));
    act(() => showing('hidden'));
    expect(client.listOfflinePointers).toHaveBeenCalledTimes(1);
    act(() => showing('visible'));
    await waitFor(() => expect(result.current.items).toHaveLength(2));
    rerender({ who: 'user_1' });
    await waitFor(() => expect(result.current.items).toEqual([p('c')]));
    rerender({ who: null });
    expect(result.current).toEqual({ items: [], archived: [], loaded: false });
  });

  it('asks once at a time', async () => {
    let answer: (v: { items: ListedOfflinePointer[] }) => void = () => {};
    const client = {
      listOfflinePointers: vi.fn(
        () => new Promise<{ items: ListedOfflinePointer[] }>((r) => (answer = r)),
      ),
    };
    const { result } = renderHook(() => useOfflinePointers(client, 'guest_1'));
    act(() => showing('visible'));
    expect(client.listOfflinePointers).toHaveBeenCalledTimes(1);
    await act(async () => answer({ items: [p('a')] }));
    expect(result.current.loaded).toBe(true);
  });

  it('says a failed read can be asked again, and keeps what it had on a later failure', async () => {
    const client = {
      listOfflinePointers: vi
        .fn()
        .mockRejectedValueOnce(new Error('down'))
        .mockResolvedValueOnce({ items: [p('a')] })
        .mockRejectedValue(new Error('down')),
    };
    const { result } = renderHook(() => useOfflinePointers(client, 'guest_1'));
    await waitFor(() => expect(result.current).toMatchObject({ items: [], loaded: true }));
    act(() => result.current.retry!());
    await waitFor(() => expect(result.current.items).toEqual([p('a')]));
    expect(result.current.retry).toBeUndefined();
    act(() => showing('visible'));
    await waitFor(() => expect(client.listOfflinePointers).toHaveBeenCalledTimes(3));
    expect(result.current.items).toEqual([p('a')]);
  });

  it('reads the archived ones, none from an index that doesn’t say', async () => {
    const client = {
      listOfflinePointers: vi
        .fn()
        .mockResolvedValueOnce({ items: [p('a')] })
        .mockResolvedValue({ items: [], archived: [p('a')] }),
    };
    const { result } = renderHook(() => useOfflinePointers(client, 'guest_1'));
    await waitFor(() => expect(result.current.items).toEqual([p('a')]));
    expect(result.current.archived).toEqual([]);
    act(() => showing('visible'));
    await waitFor(() => expect(result.current.archived).toEqual([p('a')]));
    expect(result.current.items).toEqual([]);
  });

  it('takes a refusal as an answer: nothing listed, nothing to ask again', async () => {
    const client = {
      listOfflinePointers: vi.fn().mockRejectedValue(new IndexError(403, 'forbidden')),
    };
    const { result } = renderHook(() => useOfflinePointers(client, 'user_1'));
    await waitFor(() => expect(result.current.loaded).toBe(true));
    expect(result.current.retry).toBeUndefined();
  });

  it('drops an answer that comes after the page let go', async () => {
    let answer: (v: { items: ListedOfflinePointer[] }) => void = () => {};
    let fail: (e: Error) => void = () => {};
    const client = {
      listOfflinePointers: vi
        .fn()
        .mockImplementationOnce(() => new Promise((r) => (answer = r)))
        .mockImplementationOnce(() => new Promise((_r, f) => (fail = f))),
    };
    const first = renderHook(() => useOfflinePointers(client, 'guest_1'));
    first.unmount();
    await act(async () => answer({ items: [p('a')] }));
    expect(first.result.current.loaded).toBe(false);
    const second = renderHook(() => useOfflinePointers(client, 'guest_1'));
    second.unmount();
    await act(async () => fail(new Error('down')));
    expect(second.result.current.loaded).toBe(false);
  });
});
