// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createShape, type Element } from '@livedocuments/document';
import {
  setPaletteDragPreview,
  setPaletteDragSnap,
} from '@liveworkspace/document-editor/lib/palette-drag-preview';
import {
  setContainerDropTarget,
  useContainerDropTarget,
} from '@liveworkspace/workbench/lib/container-drop-preview';
import { usePaletteDragGuides } from './usePaletteDragGuides';

// docs/specs/008-canvas/drag-preview.md "Dropping into a container": a palette drag lights the container its new
// element would land in, the same way a canvas drag does, and clears it on leaving, Escape and the drop.
// livedocuments has no frame: a container square stands in for one.
const box: Element = {
  ...createShape('square', 0, 0),
  id: 'box',
  width: 600,
  height: 600,
  container: true,
};
const stack: Element = { ...createShape('stack', 700, 0), id: 'stack', width: 600, height: 600 };

function wrapper() {
  const el = document.createElement('div');
  el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 2000, height: 2000 }) as DOMRect;
  const main = document.createElement('main');
  main.appendChild(el);
  const panel = document.createElement('div');
  panel.setAttribute('data-floating-panel', '');
  document.body.append(main, panel);
  return { ref: { current: el }, panel };
}

function dragOver(target: HTMLElement, clientX: number, clientY: number) {
  const event = new Event('dragover', { bubbles: true });
  Object.defineProperty(event, 'clientX', { value: clientX });
  Object.defineProperty(event, 'clientY', { value: clientY });
  act(() => {
    target.dispatchEvent(event);
  });
}

function render() {
  const { ref, panel } = wrapper();
  act(() => setPaletteDragPreview({ kind: 'square', width: 100, height: 100 }));
  const target = renderHook(() => useContainerDropTarget());
  renderHook(() =>
    usePaletteDragGuides({ elements: [box, stack], readZoom: () => 1, wrapperRef: ref }),
  );
  return { el: ref.current, panel, lit: () => target.result.current };
}

afterEach(() => {
  act(() => {
    setPaletteDragPreview(null);
    setPaletteDragSnap(null);
    setContainerDropTarget(null);
  });
  document.body.innerHTML = '';
});

describe('usePaletteDragGuides: the container a palette drop lands in', () => {
  it('lights the container square, then the stack, then nothing on open ground', () => {
    const { el, lit } = render();
    dragOver(el, 300, 300);
    expect(lit()).toBe('box');
    dragOver(el, 1000, 300);
    expect(lit()).toBe('stack');
    dragOver(el, 1000, 1500);
    expect(lit()).toBeNull();
  });

  it('clears over a floating panel', () => {
    const { el, panel, lit } = render();
    dragOver(el, 300, 300);
    expect(lit()).toBe('box');
    dragOver(panel, 300, 300);
    expect(lit()).toBeNull();
  });

  it('clears on Escape and on leaving the window', () => {
    const { el, lit } = render();
    dragOver(el, 300, 300);
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(lit()).toBeNull();
    dragOver(el, 300, 300);
    expect(lit()).toBe('box');
    act(() => {
      document.dispatchEvent(new Event('dragleave'));
    });
    expect(lit()).toBeNull();
  });

  it('clears when the drag ends (the drop clears the preview)', () => {
    const { el, lit } = render();
    dragOver(el, 300, 300);
    expect(lit()).toBe('box');
    act(() => setPaletteDragPreview(null));
    expect(lit()).toBeNull();
  });
});
