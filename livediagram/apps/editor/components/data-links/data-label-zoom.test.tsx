// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CanvasZoomProvider } from '@liveworkspace/workbench/components/canvas/CanvasZoomContext';
import { useDataLabelShown } from './DataLinkChrome';

// docs/specs/008-canvas/canvas-performance.md "A pan or zoom moves the canvas, not its elements": every boxed element
// asks whether its data label shows, so a zoom step must not render it unless the answer flips.

function counting() {
  const renders = { count: 0 };
  function Probe({ dataLink }: { dataLink?: unknown }) {
    renders.count += 1;
    useDataLabelShown({ id: 'a', height: 80, dataLink });
    return null;
  }
  return { renders, Probe };
}

describe('useDataLabelShown and the zoom', () => {
  it('renders an unlinked element for no zoom step', () => {
    const { renders, Probe } = counting();
    const child = <Probe />;
    const { rerender } = render(<CanvasZoomProvider zoom={1}>{child}</CanvasZoomProvider>);
    const first = renders.count;
    for (const zoom of [1.1, 1.3, 0.2, 2]) {
      rerender(<CanvasZoomProvider zoom={zoom}>{child}</CanvasZoomProvider>);
    }
    // The provider's children are the same element, so only a subscription could render the probe.
    expect(renders.count).toBe(first);
  });

  it('renders a linked element only when the zoom crosses the adornment floor', () => {
    const { renders, Probe } = counting();
    const child = <Probe dataLink={{ table: 't' }} />;
    const { rerender } = render(<CanvasZoomProvider zoom={1}>{child}</CanvasZoomProvider>);
    const first = renders.count;
    rerender(<CanvasZoomProvider zoom={1.5}>{child}</CanvasZoomProvider>);
    rerender(<CanvasZoomProvider zoom={0.8}>{child}</CanvasZoomProvider>);
    expect(renders.count).toBe(first);
    rerender(<CanvasZoomProvider zoom={0.2}>{child}</CanvasZoomProvider>);
    expect(renders.count).toBe(first + 1);
  });
});
