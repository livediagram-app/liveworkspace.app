// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { PhotoEditorView } from '@/hooks/editor/usePhotoEditor';
import type { PhotoBlobScope } from '@/lib/photo-editor/blob-client';
import { previewUrlFor, usePhotoPreviewUrl } from './usePhotoPreviewUrl';
import { usePhotoThumbHrefs } from './usePhotoThumbHrefs';

// docs/specs/031-photo/photo-store.md "Previews": a preview's object URL, fetched once and shared by the canvas and
// the Contents thumbnails.
const fetchBlob = vi.hoisted(() =>
  vi.fn((_scope: unknown, _tabId: string, id: string) =>
    Promise.resolve(id === 'missing' ? null : new Blob([id])),
  ),
);
vi.mock('@/lib/photo-editor/blob-client', () => ({ fetchBlob }));

beforeAll(() => {
  let n = 0;
  URL.createObjectURL = () => `blob:${++n}`;
  URL.revokeObjectURL = (url) => void revoked.add(url);
});
afterEach(() => fetchBlob.mockClear());
const revoked = new Set<string>();

const scope: PhotoBlobScope = { ownerId: 'o', designId: 'd', shareCode: null };

type PreviewProps = { id: string | undefined; scope: PhotoBlobScope | null };
type ThumbProps = { photo: PhotoEditorView | undefined; ids: string[] };

describe('usePhotoPreviewUrl', () => {
  it('fetches a preview once, keeps it as the id changes, and shows none without one', async () => {
    const { result, rerender } = renderHook<string | null, PreviewProps>(
      (p) => usePhotoPreviewUrl(p.scope, 't1', p.id),
      { initialProps: { id: 'a', scope } },
    );
    await waitFor(() => expect(result.current).toMatch(/^blob:/));
    const a = result.current;
    // A new scope object for the same design fetches nothing again.
    rerender({ id: 'a', scope: { ...scope } });
    expect(fetchBlob).toHaveBeenCalledTimes(1);
    // A preview that is missing keeps the one showing.
    rerender({ id: 'missing', scope });
    await act(() => Promise.resolve());
    expect(result.current).toBe(a);
    rerender({ id: undefined, scope });
    expect(result.current).toBeNull();
    rerender({ id: 'a', scope: null });
    expect(result.current).toBeNull();
  });
});

describe('the few previews kept', () => {
  const fill = async (prefix: string) => {
    for (let i = 0; i < 20; i++) await previewUrlFor(scope, 't1', `${prefix}${i}`);
  };

  it('never lets go of one a page is showing, and lets it go once none is', async () => {
    const { result, unmount } = renderHook(() => usePhotoPreviewUrl(scope, 't1', 'shown'));
    await waitFor(() => expect(result.current).toMatch(/^blob:/));
    const url = result.current!;
    await fill('more-');
    expect(revoked).not.toContain(url);
    unmount();
    await fill('again-');
    expect(revoked).toContain(url);
  });

  it('keeps the one showing while a newer one is on its way', async () => {
    const { result, rerender } = renderHook((id: string) => usePhotoPreviewUrl(scope, 't1', id), {
      initialProps: 'old',
    });
    await waitFor(() => expect(result.current).toMatch(/^blob:/));
    const url = result.current!;
    rerender('missing');
    await act(() => fill('while-'));
    expect(result.current).toBe(url);
    expect(revoked).not.toContain(url);
  });

  it('keeps the one used last over one made later', async () => {
    const url = (await previewUrlFor(scope, 't1', 'used'))!;
    for (let i = 0; i < 11; i++) await previewUrlFor(scope, 't1', `later-${i}`);
    await previewUrlFor(scope, 't1', 'used');
    await previewUrlFor(scope, 't1', 'one-more');
    expect(revoked).not.toContain(url);
  });

  it('gives every thumbnail of a long list a picture that still stands', async () => {
    const ids = Array.from({ length: 20 }, (_, i) => `row-${i}`);
    const photo = {
      photos: Object.fromEntries(ids.map((id) => [id, { preview: `t-${id}` }])),
      scope,
      tabId: 't1',
      store: { ownBlob: () => undefined },
    } as unknown as PhotoEditorView;
    const { result } = renderHook(() => usePhotoThumbHrefs(photo, ids));
    await waitFor(() => expect(result.current.size).toBe(20));
    expect([...result.current.values()].filter((url) => revoked.has(url))).toEqual([]);
  });
});

describe('usePhotoThumbHrefs', () => {
  const view = (over: Partial<PhotoEditorView> = {}) =>
    ({
      photos: { p1: { preview: 'x1' }, p2: { preview: 'x2' }, p3: {} },
      scope,
      tabId: 't1',
      store: { ownBlob: () => undefined },
      ...over,
    }) as unknown as PhotoEditorView;

  it('maps each drawn photo page to its preview, keeping the map while the rows are equal', async () => {
    const { result, rerender } = renderHook<ReadonlyMap<string, string>, ThumbProps>(
      (p) => usePhotoThumbHrefs(p.photo, p.ids),
      {
        initialProps: { photo: view(), ids: ['p1', 'p2', 'p3'] },
      },
    );
    await waitFor(() => expect(result.current.size).toBe(2));
    const first = result.current;
    expect([...first.keys()]).toEqual(['p1', 'p2']);
    // An equal list of rows in a new array, and a new scope object, change nothing.
    rerender({ photo: view({ scope: { ...scope } }), ids: ['p1', 'p2', 'p3'] });
    await act(() => Promise.resolve());
    expect(result.current).toBe(first);
    // No rows with a photo: none, at once.
    rerender({ photo: view(), ids: ['p3'] });
    expect(result.current.size).toBe(0);
    rerender({ photo: undefined, ids: ['p1'] });
    expect(result.current.size).toBe(0);
  });
});
