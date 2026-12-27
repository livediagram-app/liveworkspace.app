// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { sceneMissing } from '@/lib/real-3d/scene-missing';
import { useReal3DEngine } from './useReal3DEngine';

afterEach(() => {
  cleanup();
  sceneMissing.set(false);
  vi.restoreAllMocks();
});

// docs/specs/008-canvas/3d-engine.md "Without WebGL": a throw here replaced the whole canvas with an error.
it('answers no engine, and says there is no scene, in a browser that gives no WebGL', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  const canvas = { current: document.createElement('canvas') };
  const { result } = renderHook(() => useReal3DEngine(canvas));
  expect(result.current.current).toBeNull();
  expect(sceneMissing.get()).toBe(true);
});
