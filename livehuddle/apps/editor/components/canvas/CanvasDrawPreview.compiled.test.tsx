// @vitest-environment jsdom
import { act, render } from '@testing-library/react';
import { createViewportStore } from '@liveworkspace/workbench/lib/viewport-store';
import { ViewportStoreProvider } from '@liveworkspace/workbench/hooks/canvas/useViewportStore';
import { afterEach, expect, it, vi } from 'vitest';
import { setReal3DProjector } from '@/lib/real-3d/real-3d-pick';

const { CanvasDrawPreview } = await vi.importActual<typeof import('./CanvasDrawPreview')>(
  './CanvasDrawPreview?compiled',
);
const { CanvasGuideOverlay } = await vi.importActual<typeof import('./CanvasGuideOverlay')>(
  './CanvasGuideOverlay?compiled',
);

afterEach(() => act(() => setReal3DProjector(null)));

const wrapperRef = { current: document.createElement('div') };
const mainSize = { width: 1000, height: 1000 };

// docs/specs/009-elements/room-builder.md "The Room Builder tool": the camera turned between two clicks moves the scene
// and not one of the preview's own inputs.
it('keeps the walls being drawn under their corners as the camera turns', () => {
  setReal3DProjector((x, y) => ({ x, y }));
  const { container } = render(
    <ViewportStoreProvider store={createViewportStore(1)}>
      <CanvasDrawPreview
        drawDrag={null}
        polygonVertices={[
          { x: 10, y: 20 },
          { x: 110, y: 20 },
        ]}
        polygonCursor={null}
        pendingDraw={{ type: 'room-walls' }}
        wrapperRef={wrapperRef}
        mainSize={mainSize}
      />
    </ViewportStoreProvider>,
  );
  const wall = () => container.querySelector('path')?.getAttribute('d');
  expect(wall()).toBe('M 10 20 L 110 20');
  act(() => setReal3DProjector((x, y) => ({ x: y, y: x })));
  expect(wall()).toBe('M 20 10 L 20 110');
});

it('keeps a snap dot on its point as the camera turns', () => {
  setReal3DProjector((x, y) => ({ x, y }));
  const { container } = render(
    <ViewportStoreProvider store={createViewportStore(1)}>
      <CanvasGuideOverlay
        alignGuides={[]}
        allSnapTargets={[]}
        distGuides={[]}
        drawHover={{ x: 10, y: 20 }}
        marquee={{ get: () => null, subscribe: () => () => {} }}
        tabThemeId="brand"
        wrapperRef={wrapperRef}
        mainSize={mainSize}
      />
    </ViewportStoreProvider>,
  );
  const drawn = () => container.innerHTML;
  const before = drawn();
  expect(before).not.toBe('');
  act(() => setReal3DProjector((x, y) => ({ x: y, y: x })));
  expect(drawn()).not.toBe(before);
});
