// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ArrowElement, Element, ShapeElement } from '@livediagram/document';
import { useShapeDrawing } from './useShapeDrawing';
import { createSelectionStore } from '@liveworkspace/workbench/lib/selection-store';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn(), titleCaseType: (s: string) => s }));

// Work Tracker 1983, docs/specs/008-canvas/canvas-and-palette.md "Adding an arrow": an arrow drawn with the
// palette's tool lands connected to the shapes it was drawn between, free where it was released on empty
// canvas, and with click-to-connect armed a tap on another shape joins the two.

type Commit = Parameters<typeof useShapeDrawing>[0]['commit'];

const box = (id: string, x: number, y: number): ShapeElement => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y,
  width: 100,
  height: 100,
  textSize: 'md',
});
const board: Element[] = [box('a', 0, 0), box('b', 300, 0)];

function draw(
  intent: { type: 'arrow'; ends?: 'to' | 'none'; connectFrom?: string },
  start: [number, number],
  end: [number, number],
) {
  const commit = vi.fn<Commit>();
  const selection = createSelectionStore();
  const { result } = renderHook(() =>
    useShapeDrawing({
      editsBlocked: false,
      readSelection: selection.get,
      canvasTool: 'select',
      setCanvasTool: vi.fn(),
      activeTab: { id: 't1', name: 'Tab', elements: board },
      drawMode: false,
      commit,
      setSelectedId: selection.setSelectedId,
      setMultiSelectedIds: selection.setMultiSelectedIds,
      setEditingId: vi.fn(),
      zoomRef: { current: 1 },
      styleNewElement: (el) => el,
    }),
  );
  act(() => result.current.beginDraw(intent));
  act(() => result.current.commitDraw(intent, ...start, ...end));
  const added = commit.mock.calls.flatMap((c) => c[0](board).slice(board.length));
  return {
    arrow: added[0] as ArrowElement | undefined,
    added,
    pendingDraw: result.current.pendingDraw,
    selectedId: selection.get().selectedId,
  };
}

describe('drawing an arrow with the palette tool', () => {
  it('connects a drag from one shape to another to both', () => {
    const { arrow, pendingDraw, selectedId } = draw(
      { type: 'arrow', ends: 'to' },
      [40, 60],
      [360, 40],
    );
    expect(arrow).toMatchObject({
      type: 'arrow',
      from: { kind: 'pinned', elementId: 'a' },
      to: { kind: 'pinned', elementId: 'b' },
    });
    expect(selectedId).toBe(arrow!.id);
    expect(pendingDraw).toBeNull();
  });

  it('leaves the end free exactly where it was released on empty canvas, never at the origin', () => {
    const { arrow } = draw({ type: 'arrow', ends: 'to' }, [40, 60], [612, 433]);
    expect(arrow!.from).toMatchObject({ kind: 'pinned', elementId: 'a' });
    expect(arrow!.to).toEqual({ kind: 'free', x: 612, y: 433 });
  });

  it('pins the end of a drag from empty canvas onto a shape', () => {
    const { arrow } = draw({ type: 'arrow', ends: 'to' }, [612, 433], [360, 40]);
    expect(arrow!.from).toEqual({ kind: 'free', x: 612, y: 433 });
    expect(arrow!.to).toMatchObject({ kind: 'pinned', elementId: 'b' });
  });

  it('draws out of the armed source when the press drags from it', () => {
    const { arrow } = draw({ type: 'arrow', ends: 'to', connectFrom: 'a' }, [40, 60], [360, 40]);
    expect(arrow).toMatchObject({
      from: { kind: 'pinned', elementId: 'a' },
      to: { kind: 'pinned', elementId: 'b' },
    });
  });

  it('joins the armed source to the shape tapped', () => {
    const { arrow, added, pendingDraw } = draw(
      { type: 'arrow', ends: 'none', connectFrom: 'a' },
      [350, 50],
      [352, 51],
    );
    expect(added).toHaveLength(1);
    expect(arrow).toMatchObject({
      arrowEnds: 'none',
      from: { kind: 'pinned', elementId: 'a', anchor: 'e' },
      to: { kind: 'pinned', elementId: 'b', anchor: 'w' },
    });
    expect(pendingDraw).toBeNull();
  });

  it('puts the tool down with nothing drawn for a connect tap on empty canvas or the source', () => {
    const away = draw({ type: 'arrow', connectFrom: 'a' }, [700, 700], [701, 700]);
    expect(away.added).toEqual([]);
    expect(away.pendingDraw).toBeNull();
    expect(draw({ type: 'arrow', connectFrom: 'a' }, [50, 50], [50, 50]).added).toEqual([]);
  });

  it('still lays the placeholder for a tap with no source armed', () => {
    const { arrow } = draw({ type: 'arrow', ends: 'to' }, [700, 700], [700, 700]);
    expect(arrow!.from).toEqual({ kind: 'free', x: 620, y: 700 });
    expect(arrow!.to).toEqual({ kind: 'free', x: 780, y: 700 });
  });
});
