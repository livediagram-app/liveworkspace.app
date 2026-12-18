// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createShape, type Element } from '@livediagram/document';
import {
  containerDropTargetOf,
  setContainerDropTarget,
  useContainerDropTarget,
} from './container-drop-preview';

// docs/specs/009-elements/container-shapes.md "How it looks": dragging over a container shape lights it.
const box = (id: string, kind: 'square' | 'frame', x: number, w: number, over = {}): Element => ({
  ...createShape(kind, x, 0),
  id,
  x,
  y: 0,
  width: w,
  height: w,
  ...over,
});
const startOf = (els: Element[]) =>
  new Map(
    els.map((e) => [e.id, { x: (e as { x: number }).x, y: 0, width: 20, height: 20 }] as const),
  );

describe('containerDropTargetOf', () => {
  const file = box('file', 'square', 1000, 20);
  const folder = box('folder', 'square', 0, 200, { container: true });
  const frame = box('frame', 'frame', 0, 400);

  it('names the smallest container shape holding the moved centre', () => {
    const els = [frame, folder, file];
    const start = startOf([file]);
    expect(containerDropTargetOf(els, start, 'file', -950, 50)).toBe('folder');
  });

  it('lights nothing over a frame, over plain ground, or for an unknown element', () => {
    const els = [frame, folder, file];
    const start = startOf([file]);
    expect(containerDropTargetOf(els, start, 'file', -700, 50)).toBeNull();
    expect(containerDropTargetOf(els, start, 'file', 500, 50)).toBeNull();
    expect(containerDropTargetOf(els, start, 'nope', 0, 0)).toBeNull();
  });

  it('never lights the shape being dragged, and costs nothing on a board without one', () => {
    const els = [frame, folder, file];
    expect(containerDropTargetOf(els, startOf([folder, file]), 'file', -950, 50)).toBeNull();
    const plain = [frame, box('sq', 'square', 0, 200), file];
    expect(containerDropTargetOf(plain, startOf([file]), 'file', -950, 50)).toBeNull();
  });
});

describe('the drop target store', () => {
  it('publishes and clears the target', () => {
    const { result } = renderHook(() => useContainerDropTarget());
    expect(result.current).toBeNull();
    act(() => setContainerDropTarget('folder'));
    expect(result.current).toBe('folder');
    act(() => setContainerDropTarget(null));
    expect(result.current).toBeNull();
  });
});
