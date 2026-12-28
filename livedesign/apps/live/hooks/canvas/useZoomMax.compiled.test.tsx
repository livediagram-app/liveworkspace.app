// @vitest-environment jsdom
// The Map's zoom ceiling (docs/specs/031-photo/photo-pages.md "Navigating") as the editor's build runs it, through the
// React Compiler: it rises while a photo page is in focus and comes back down after.
import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { raiseZoomCeiling, ZOOM_MAX } from '@/lib/canvas';

const { useZoomMax } =
  await vi.importActual<typeof import('./useZoomMax')>('./useZoomMax?compiled');

afterEach(() => act(() => raiseZoomCeiling(null)));

it('follows the ceiling up and down', () => {
  const { result } = renderHook(() => useZoomMax());
  expect(result.current).toBe(ZOOM_MAX);
  act(() => raiseZoomCeiling(ZOOM_MAX * 3));
  expect(result.current).toBe(ZOOM_MAX * 3);
  act(() => raiseZoomCeiling(null));
  expect(result.current).toBe(ZOOM_MAX);
});
