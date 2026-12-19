// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Element } from '@liveworkspace/element-model/element';
import { elementSelector } from '../../lib/canvas-selectors';
import { setContainerDropTarget } from '../../lib/container-drop-preview';

// livediagram docs/specs/009-elements/container-shapes.md "How it looks" (design 1A Quiet Outline), in every editor
// with containment.
const state = { selectedId: null as string | null, multi: new Set<string>(), gesture: 'idle' };
vi.mock('../../hooks/canvas/useSelectionStore', () => ({
  useSelectionOf: <T,>(
    pick: (s: { selectedId: string | null; multiSelectedIds: Set<string> }) => T,
  ) => pick({ selectedId: state.selectedId, multiSelectedIds: state.multi }),
}));
vi.mock('../../lib/canvas-gesture', () => ({
  useCanvasGesture: () => state.gesture,
}));
vi.mock('./CanvasZoomContext', () => ({
  useCanvasZoom: () => 2,
}));
vi.mock('./CanvasSurfaceContext', () => ({
  useCanvasSurface: () => 'light',
}));

const { ContainerHoldOverlay } = await import('./ContainerHoldOverlay');

const at = (id: string, x: number, w: number, over = {}): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y: 0,
  width: w,
  height: w,
  ...over,
});
const folder = at('folder', 0, 200, { container: true });
const file = at('file', 20, 20);
const outside = at('outside', 500, 20);
// Each product passes its own selection colour per canvas surface.
const COLOUR = { light: '#2563eb', dark: '#3b82f6' };
const rings = () => document.querySelectorAll('[data-container-held-rings] > div');

afterEach(() => {
  cleanup();
  state.selectedId = null;
  state.gesture = 'idle';
  state.multi = new Set();
});

describe('the held rings', () => {
  it('ring what a selected container shape holds, and nothing at rest', () => {
    const { rerender } = render(
      <ContainerHoldOverlay selectionColour={COLOUR} elements={[folder, file, outside]} />,
    );
    expect(rings()).toHaveLength(0);
    state.selectedId = 'folder';
    rerender(<ContainerHoldOverlay selectionColour={COLOUR} elements={[folder, file, outside]} />);
    expect(rings()).toHaveLength(1);
    // 3px out at zoom 2 is 1.5 canvas units.
    expect((rings()[0] as HTMLElement).style.left).toBe('18.5px');
  });

  it('ring nothing for a multi-selection', () => {
    state.selectedId = 'folder';
    state.multi = new Set(['folder', 'outside']);
    render(<ContainerHoldOverlay selectionColour={COLOUR} elements={[folder, file, outside]} />);
    expect(rings()).toHaveLength(0);
  });

  it('hide while anything moves, and never ring a plain shape', () => {
    state.selectedId = 'folder';
    state.gesture = 'drag';
    render(<ContainerHoldOverlay selectionColour={COLOUR} elements={[folder, file]} />);
    expect(rings()).toHaveLength(0);
    cleanup();
    state.gesture = 'idle';
    render(
      <ContainerHoldOverlay
        selectionColour={COLOUR}
        elements={[{ ...folder, container: false } as Element, file]}
      />,
    );
    expect(rings()).toHaveLength(0);
  });
});

describe('the drop halo', () => {
  it('marks the shape a drag drops into, and clears it after', () => {
    const node = document.createElement('div');
    node.setAttribute('data-element-id', 'folder');
    document.body.append(node);
    expect(document.querySelector(elementSelector('folder'))).toBe(node);
    render(<ContainerHoldOverlay selectionColour={COLOUR} elements={[folder]} />);
    act(() => setContainerDropTarget('folder'));
    expect(node.hasAttribute('data-container-drop')).toBe(true);
    expect(node.style.getPropertyValue('--container-drop')).toBe('#2563eb');
    act(() => setContainerDropTarget(null));
    expect(node.hasAttribute('data-container-drop')).toBe(false);
    node.remove();
  });

  it('moves from a frame to a boundary inside it as the drag goes deeper', () => {
    const frame = document.createElement('div');
    frame.setAttribute('data-element-id', 'frame');
    const boundary = document.createElement('div');
    boundary.setAttribute('data-element-id', 'boundary');
    document.body.append(frame, boundary);
    render(<ContainerHoldOverlay selectionColour={COLOUR} elements={[]} />);
    act(() => setContainerDropTarget('frame'));
    expect(frame.hasAttribute('data-container-drop')).toBe(true);
    act(() => setContainerDropTarget('boundary'));
    expect(frame.hasAttribute('data-container-drop')).toBe(false);
    expect(frame.style.getPropertyValue('--container-drop')).toBe('');
    expect(boundary.hasAttribute('data-container-drop')).toBe(true);
    act(() => setContainerDropTarget(null));
    expect(boundary.hasAttribute('data-container-drop')).toBe(false);
    frame.remove();
    boundary.remove();
  });

  it('lights nothing when the target has no node on the canvas', () => {
    render(<ContainerHoldOverlay selectionColour={COLOUR} elements={[]} />);
    act(() => setContainerDropTarget('offscreen'));
    expect(document.querySelector('[data-container-drop]')).toBeNull();
    act(() => setContainerDropTarget(null));
  });
});
