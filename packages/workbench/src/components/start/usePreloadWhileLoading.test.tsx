// @vitest-environment jsdom
// While the active tab loads, the code of what an empty tab shows next is fetched, so the loader hands straight over
// to the start (per-tab-storage.md "No blank gap before the start", Work Tracker 2026).
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { usePreloadWhileLoading } from './usePreloadWhileLoading';

afterEach(cleanup);

const panel = () => ({ preload: vi.fn(() => Promise.resolve()) });

describe('usePreloadWhileLoading', () => {
  it('fetches every panel while the tab loads', () => {
    const a = panel();
    const b = panel();
    const list = [a, b];
    renderHook(() => usePreloadWhileLoading(true, list));
    expect(a.preload).toHaveBeenCalledTimes(1);
    expect(b.preload).toHaveBeenCalledTimes(1);
  });

  it('fetches nothing for a tab already loaded, then fetches once a tab starts loading', () => {
    const a = panel();
    const list = [a];
    const { rerender } = renderHook(({ loading }) => usePreloadWhileLoading(loading, list), {
      initialProps: { loading: false },
    });
    expect(a.preload).not.toHaveBeenCalled();
    rerender({ loading: true });
    expect(a.preload).toHaveBeenCalledTimes(1);
    // Re-rendering while it still loads asks again for nothing.
    rerender({ loading: true });
    expect(a.preload).toHaveBeenCalledTimes(1);
  });

  it('fetches the other list when the person’s role changes the start mid-load', () => {
    const editor = [panel()];
    const viewer = [panel()];
    const { rerender } = renderHook(({ list }) => usePreloadWhileLoading(true, list), {
      initialProps: { list: editor },
    });
    rerender({ list: viewer });
    expect(editor[0]!.preload).toHaveBeenCalledTimes(1);
    expect(viewer[0]!.preload).toHaveBeenCalledTimes(1);
  });
});
