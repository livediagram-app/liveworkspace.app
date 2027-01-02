// @vitest-environment jsdom
// Files on a page drawn small (linked-files.md "Exports and everywhere else"): this reader's thumbnails, and no others.
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isLinkedFileKey, useLinkedFileSources } from './useLinkedFileSources';

const h = vi.hoisted(() => ({
  reads: new Map<string, unknown>(),
  tell: new Map<string, () => void>(),
  take: vi.fn(),
  release: vi.fn(),
}));
vi.mock('./linked-file-reads', () => ({
  linkedFileReads: {
    get: (id: string) => h.reads.get(id) ?? { status: 'loading' },
    watch: (id: string, listener: () => void) => {
      h.tell.set(id, listener);
      return () => h.tell.delete(id);
    },
  },
}));
vi.mock('./linked-file-pictures', () => ({
  takeLinkedThumb: (id: string, version: number) => {
    h.take(id, version);
    return { url: Promise.resolve(`blob:${id}-${version}`), release: h.release };
  },
}));

beforeEach(() => {
  h.reads.clear();
  h.tell.clear();
  vi.clearAllMocks();
});

describe('a small page’s files', () => {
  it('have an address while this reader can open them, and not after', async () => {
    h.reads.set('a', { status: 'here', file: { thumb: 3 } });
    h.reads.set('b', { status: 'gone' });
    const ids = ['img_1', 'file:a', 'file:b', 'file:a'];
    const { result, unmount } = renderHook(() => useLinkedFileSources(ids));
    await waitFor(() => expect(result.current('file:a')).toBe('blob:a-3'));
    expect(result.current('file:b')).toBeUndefined();
    expect(h.take.mock.calls).toEqual([['a', 3]]);

    h.reads.set('a', { status: 'gone' });
    act(() => h.tell.get('a')!());
    expect(result.current('file:a')).toBeUndefined();
    expect(h.release).toHaveBeenCalledTimes(1);

    h.reads.set('a', { status: 'here', file: { thumb: 4 } });
    await act(async () => h.tell.get('a')!());
    expect(result.current('file:a')).toBe('blob:a-4');
    unmount();
    expect(h.release).toHaveBeenCalledTimes(2);
    expect(h.tell.size).toBe(0);
  });

  it('ask for nothing on a page with none', async () => {
    renderHook(() => useLinkedFileSources(['img_1']));
    await act(async () => {});
    expect(h.tell.size).toBe(0);
    expect([isLinkedFileKey('file:a'), isLinkedFileKey('img_1')]).toEqual([true, false]);
  });
});
