// @vitest-environment jsdom
// Where a turned piece's movers run (docs/specs/009-elements/water-and-transport.md) and its lamp shines, as the editor's
// build works them out, through the React Compiler: from the 3D models' footprints once the scene turns those on.
import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Element } from '@livehuddle/document';
import { setModelFootprints } from '@livehuddle/avatar/office-geometry';
import { outdoorRuns } from '@/lib/real-3d/outdoor-motion';

vi.mock('@/lib/real-3d/outdoor-motion', async (actual) => ({
  ...(await actual<object>()),
  outdoorRuns: vi.fn(() => ({ rivers: [], lines: [], stops: [], trucks: [], fountains: [] })),
}));

const { useMoverRuns } =
  await vi.importActual<typeof import('./scene-movers')>('./scene-movers?compiled');

afterEach(() => setModelFootprints(null));

it('works the runs out again when the scene turns the footprints on', async () => {
  const elements: Element[] = [];
  renderHook(() => useMoverRuns(elements));
  expect(outdoorRuns).toHaveBeenCalledTimes(1);
  await act(async () => {
    setModelFootprints(() => ({ facing: 'e', x0: 0, y0: 0, x1: 1, y1: 1 }));
    await Promise.resolve();
  });
  expect(outdoorRuns).toHaveBeenCalledTimes(2);
});
