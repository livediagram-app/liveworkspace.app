// @vitest-environment jsdom

// The pictures an export laid out as one picture is handed (live-embeds.md "Snapshots": a Dashboard's).
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LivePicture } from './live-poster';

const read = vi.fn<(itemId: string, appearance: string) => Promise<LivePicture | null>>();
vi.mock('./live-poster', () => ({
  appearanceNow: () => 'light',
  heldLivePicture: () => undefined,
  livePictureOf: (id: string, appearance: string) => read(id, appearance),
}));

const { useLivePictures } = await import('./useLivePicture');

beforeEach(() => {
  read.mockReset();
  read.mockImplementation(async (id) =>
    id === 'theirs' ? null : { picture: `data:image/webp;base64,${id}`, coarse: null },
  );
});
const settle = () => act(async () => {});

describe('the pictures of a laid-out export', () => {
  it('are ready once every file has answered, without the ones this reader may not see', async () => {
    const { result } = renderHook(() => useLivePictures(['mine', 'theirs']));
    expect(result.current.ready).toBe(false);
    await settle();
    expect(result.current.ready).toBe(true);
    expect([...result.current.pictures]).toEqual([['mine', 'data:image/webp;base64,mine']]);
  });

  it('ask nothing with no file embedded, and drop an answer for files since changed', async () => {
    const { result, rerender, unmount } = renderHook(({ ids }) => useLivePictures(ids), {
      initialProps: { ids: [] as string[] },
    });
    expect(result.current.ready).toBe(true);
    expect(read).not.toHaveBeenCalled();
    rerender({ ids: ['a'] });
    rerender({ ids: ['b'] });
    await settle();
    expect([...result.current.pictures.keys()]).toEqual(['b']);
    rerender({ ids: ['c'] });
    unmount();
    await settle();
    expect(read).toHaveBeenCalledTimes(3);
  });
});
