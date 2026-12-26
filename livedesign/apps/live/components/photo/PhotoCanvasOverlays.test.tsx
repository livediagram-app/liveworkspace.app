// @vitest-environment jsdom
// docs/specs/031-photo/photo-pages.md "Making a photo page": an unstarted photo page's card takes presses whatever
// tool is in hand; the tool's layer, which covers the page, sits under it.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import type { LaidOutPage } from '@livedesign/design';
import { photoOf } from '@/lib/photo-editor/photo-test-utils';
import { photoTools } from '@/lib/photo-editor/tool-state';
import { cropBox, cropReadout } from '@/lib/photo-editor/tools/crop-tool';
import { PhotoCanvasOverlays, layerListKey } from './PhotoCanvasOverlays';
import { photoView } from './photo-view-test-utils';

const page = {
  id: 'p',
  index: 0,
  orientation: 'landscape',
  kind: 'photo',
  rect: { x: 0, y: 0, width: 400, height: 300 },
} as LaidOutPage;

afterEach(() => {
  cleanup();
  photoTools.take(null);
});

describe('an unstarted photo page with a tool in hand', () => {
  it('draws its Start a Photo card over the tool layer', () => {
    photoTools.take('brush');
    const { view } = photoView(photoOf(16, 12, []), {});
    const { container } = render(
      <PhotoCanvasOverlays pages={[page]} photo={view} zoom={1} spaceHeld={false} />,
    );
    const layer = container.querySelector<HTMLElement>('[data-photo-overlay]')!;
    const card = container.querySelector('[data-start-photo]')!;
    // The tool's layer takes presses...
    expect(layer.style.pointerEvents).toBe('auto');
    // ...and the card comes after it, so it is on top.
    expect(layer.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

// photo-tools.md "Crop": taking Crop in hand puts the box over the whole photo at once, not after a first press.
describe('Crop taken in hand', () => {
  it('shows the crop box over the whole photo at once, and putting it down clears it', () => {
    const { view } = photoView(photoOf(16, 12), {});
    photoTools.take('crop');
    const { rerender } = render(
      <PhotoCanvasOverlays pages={[page]} photo={view} zoom={1} spaceHeld={false} />,
    );
    expect(cropReadout(cropBox.get()!)).toMatchObject({ x: 0, y: 0, width: 16, height: 12 });
    photoTools.take('brush');
    rerender(<PhotoCanvasOverlays pages={[page]} photo={view} zoom={1} spaceHeld={false} />);
    expect(cropBox.get()).toBeNull();
  });
});

// photo-tools.md "Selecting": the Polygon and Magnetic Lassos are laid press by press, the line following the pointer
// between presses, with no button held.
describe('a lasso laid press by press', () => {
  it.each(['polygon-lasso', 'magnetic-lasso'] as const)('%s follows the pointer', (tool) => {
    const { view, overlays } = photoView(photoOf(40, 30), {});
    photoTools.take(tool);
    const { container } = render(
      <PhotoCanvasOverlays pages={[page]} photo={view} zoom={1} spaceHeld={false} />,
    );
    const layer = container.querySelector<HTMLElement>('[data-photo-overlay]')!;
    layer.getBoundingClientRect = () => new DOMRect(0, 0, 400, 300);
    fireEvent.pointerDown(layer, { button: 0, clientX: 50, clientY: 50, pointerId: 1 });
    fireEvent.pointerUp(layer, { button: 0, clientX: 50, clientY: 50, pointerId: 1 });
    fireEvent.pointerMove(layer, { clientX: 300, clientY: 50, pointerId: 1 });
    const last = overlays.at(-1)!;
    expect(last.kind).toBe('path');
    if (last.kind !== 'path') return;
    expect((last.live ?? last.points.at(-1)!).x).toBeGreaterThan(29);
  });
});

// photo-tools.md "Accessibility": the Layers list's keys are its own while a row has focus, so the tool in hand
// (the Move tool nudges with the arrows) never takes them.
describe('layerListKey', () => {
  const keyFrom = (target: Element, key: string) => {
    let seen: KeyboardEvent | null = null;
    target.addEventListener('keydown', (e) => (seen = e as KeyboardEvent), { once: true });
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    return seen!;
  };

  it("is the list's for the arrows, Delete and Backspace on a row", () => {
    const { container } = render(
      <ul data-photo-layer-list="">
        <li>
          <button type="button">Layer 1</button>
        </li>
      </ul>,
    );
    const row = container.querySelector('button')!;
    for (const key of ['ArrowUp', 'ArrowDown', 'Delete', 'Backspace']) {
      expect(layerListKey(keyFrom(row, key))).toBe(true);
    }
    // Any other key (a tool's letter, the side arrows) still reaches the photo.
    expect(layerListKey(keyFrom(row, 'v'))).toBe(false);
    expect(layerListKey(keyFrom(row, 'ArrowLeft'))).toBe(false);
  });

  it("is not the list's outside it", () => {
    const { container } = render(<button type="button">Elsewhere</button>);
    expect(layerListKey(keyFrom(container.querySelector('button')!, 'ArrowDown'))).toBe(false);
  });
});

// photo-tools.md "Shared gestures": a second finger leaves the photo as it was before the press.
describe('a pinch over the photo with a tool in hand', () => {
  function layerFor(tool: 'polygon-lasso' | 'rect-select') {
    const { view, overlays } = photoView(photoOf(40, 30), {});
    photoTools.take(tool);
    const { container } = render(
      <PhotoCanvasOverlays pages={[page]} photo={view} zoom={1} spaceHeld={false} />,
    );
    const layer = container.querySelector<HTMLElement>('[data-photo-overlay]')!;
    layer.getBoundingClientRect = () => new DOMRect(0, 0, 400, 300);
    layer.setPointerCapture = () => {};
    const touch = (type: 'pointerDown' | 'pointerMove' | 'pointerUp', id: number, x: number) =>
      fireEvent[type](layer, {
        button: 0,
        pointerType: 'touch',
        pointerId: id,
        isPrimary: id === 1,
        clientX: x,
        clientY: x,
      });
    return { touch, overlays };
  }

  it('lays no corner of a lasso, where a tap lays one', () => {
    const { touch, overlays } = layerFor('polygon-lasso');
    touch('pointerDown', 1, 50);
    touch('pointerDown', 2, 200);
    touch('pointerUp', 2, 200);
    touch('pointerUp', 1, 50);
    expect(overlays.filter((o) => o.kind === 'path')).toHaveLength(0);
    touch('pointerDown', 1, 50);
    touch('pointerUp', 1, 50);
    expect(overlays.at(-1)).toMatchObject({ kind: 'path', points: [{ x: 5, y: 5 }] });
  });

  it('puts a drag begun before the second finger landed back', () => {
    const { touch, overlays } = layerFor('rect-select');
    touch('pointerDown', 1, 50);
    touch('pointerMove', 1, 80);
    touch('pointerMove', 1, 150);
    expect(overlays.at(-1)!.kind).not.toBe('none');
    touch('pointerDown', 2, 250);
    expect(overlays.at(-1)!.kind).toBe('none');
    const drawn = overlays.length;
    touch('pointerMove', 1, 200);
    touch('pointerUp', 1, 200);
    expect(overlays).toHaveLength(drawn);
  });
});
