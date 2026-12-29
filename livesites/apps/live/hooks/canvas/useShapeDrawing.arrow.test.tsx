// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  layOutPages,
  newWireframePage,
  type ArrowElement,
  type Element,
  type LaidOutPage,
} from '@livesites/design';
import { useShapeDrawing } from './useShapeDrawing';
import { createSelectionStore } from '@liveworkspace/workbench/lib/selection-store';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn(), titleCaseType: (s: string) => s }));

// Work Tracker 1983, docs/specs/008-canvas/canvas-and-palette.md "Adding an arrow": an arrow drawn with the
// palette's tool lands connected to the shapes it was drawn between, free where it was released on empty
// canvas, never across two pages, and with click-to-connect armed a tap on another shape joins the two.

type Commit = Parameters<typeof useShapeDrawing>[0]['commit'];

const box = (id: string, x: number, y: number) =>
  ({ id, type: 'shape', shape: 'square', x, y, width: 100, height: 100 }) as Element;
const board: Element[] = [box('a', 0, 0), box('b', 300, 0)];

function draw(
  intent: { type: 'arrow'; ends?: 'to' | 'none'; connectFrom?: string },
  start: [number, number],
  end: [number, number],
  elements: Element[] = board,
  pages: readonly LaidOutPage[] | null = null,
) {
  const commit = vi.fn<Commit>();
  const selection = createSelectionStore();
  const { result } = renderHook(() =>
    useShapeDrawing({
      editsBlocked: false,
      readSelection: selection.get,
      canvasTool: 'select',
      setCanvasTool: vi.fn(),
      activeTab: { id: 't1', name: 'Tab', elements },
      commit,
      setSelectedId: selection.setSelectedId,
      setMultiSelectedIds: selection.setMultiSelectedIds,
      setEditingId: vi.fn(),
      zoomRef: { current: 1 },
      styleNewElement: (el) => el,
      pages,
    }),
  );
  act(() => result.current.beginDraw(intent));
  act(() => result.current.commitDraw(intent, ...start, ...end));
  const added = commit.mock.calls.flatMap((c) => c[0](elements).slice(elements.length));
  return {
    arrow: added[0] as ArrowElement | undefined,
    added,
    pendingDraw: result.current.pendingDraw,
  };
}

describe('drawing an arrow with the palette tool', () => {
  it('connects a drag from one shape to another to both', () => {
    const { arrow, pendingDraw } = draw({ type: 'arrow', ends: 'to' }, [40, 60], [360, 40]);
    expect(arrow).toMatchObject({
      from: { kind: 'pinned', elementId: 'a' },
      to: { kind: 'pinned', elementId: 'b' },
    });
    expect(pendingDraw).toBeNull();
  });

  it('leaves the end free exactly where it was released on empty canvas, never at the origin', () => {
    const { arrow } = draw({ type: 'arrow' }, [40, 60], [612, 433]);
    expect(arrow!.from).toMatchObject({ kind: 'pinned', elementId: 'a' });
    expect(arrow!.to).toEqual({ kind: 'free', x: 612, y: 433 });
  });

  it('pins the end of a drag from empty canvas onto a shape', () => {
    const { arrow } = draw({ type: 'arrow' }, [612, 433], [360, 40]);
    expect(arrow!.from).toEqual({ kind: 'free', x: 612, y: 433 });
    expect(arrow!.to).toMatchObject({ kind: 'pinned', elementId: 'b' });
  });

  it('joins the armed source to the shape tapped, and puts the tool down on empty canvas', () => {
    const tapped = draw({ type: 'arrow', ends: 'none', connectFrom: 'a' }, [350, 50], [351, 50]);
    expect(tapped.arrow).toMatchObject({
      arrowEnds: 'none',
      from: { kind: 'pinned', elementId: 'a', anchor: 'e' },
      to: { kind: 'pinned', elementId: 'b', anchor: 'w' },
    });
    const away = draw({ type: 'arrow', connectFrom: 'a' }, [900, 900], [900, 900]);
    expect(away.added).toEqual([]);
    expect(away.pendingDraw).toBeNull();
  });

  // docs/specs/007-editor/pages-mode.md "Arrows stay on one page".
  it('never joins a shape on another page', () => {
    const pages = layOutPages([newWireframePage('p1'), newWireframePage('p2')]);
    const centre = (i: number) => ({
      x: pages[i]!.rect.x + pages[i]!.rect.width / 2,
      y: pages[i]!.rect.y + pages[i]!.rect.height / 2,
    });
    const one = centre(0);
    const two = centre(1);
    const els = [box('a', one.x - 50, one.y - 50), box('b', two.x - 50, two.y - 50)];
    const drawn = draw({ type: 'arrow' }, [one.x, one.y], [two.x, two.y], els, pages);
    expect(drawn.arrow!.from).toMatchObject({ kind: 'pinned', elementId: 'a' });
    expect(drawn.arrow!.to).toEqual({ kind: 'free', x: two.x, y: two.y });
    const tapped = draw(
      { type: 'arrow', connectFrom: 'a' },
      [two.x, two.y],
      [two.x, two.y],
      els,
      pages,
    );
    expect(tapped.added).toEqual([]);
  });
});
