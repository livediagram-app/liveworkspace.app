// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Element, ShapeElement } from '@livedocuments/document';
import { useClipboard } from './useClipboard';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn(), titleCaseType: (s: string) => s }));

// docs/specs/008-canvas/canvas-and-palette.md "A closed shape can hold things too": a Copy or Cut of a container
// shape takes what it holds; so does a stack's (owner, 2026-12-18); a Cut leaves what is locked.

const box = (id: string, x: number, w: number, over: Partial<ShapeElement> = {}): ShapeElement => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y: 0,
  width: w,
  height: w,
  label: id,
  ...over,
});

const board: Element[] = [
  box('panel', 0, 200, { container: true }),
  box('item', 20, 20),
  box('pinned', 60, 20, { locked: true }),
  box('stack', 400, 200, { shape: 'stack' }),
  box('in-stack', 420, 20),
];

function pastedAfter(selected: string, opts?: { cut: boolean }): string[] {
  let els = board;
  const { result } = renderHook(() =>
    useClipboard({
      isReadOnly: false,
      embedMode: false,
      readSelection: () => ({ selectedId: selected, multiSelectedIds: new Set() }),
      editingId: null,
      setEditingId: () => {},
      activeTab: { id: 't', name: 'Board', elements: els },
      commit: (m) => {
        els = m(els);
      },
      setSelectedId: () => {},
      setMultiSelectedIds: () => {},
      ownerId: 'me',
      documentId: 'd',
      toast: { error: vi.fn(), info: vi.fn() } as never,
    }),
  );
  act(() => result.current.copySelection(opts));
  act(() => result.current.pasteFromClipboard());
  return els
    .slice(board.length)
    .map((el) => (el as ShapeElement).label ?? '')
    .sort();
}

afterEach(cleanup);

describe('copying a container shape', () => {
  it('a Copy takes what it holds', () => {
    expect(pastedAfter('panel')).toEqual(['item', 'panel', 'pinned']);
  });

  it('a Cut takes what it holds but what is locked', () => {
    expect(pastedAfter('panel', { cut: true })).toEqual(['item', 'panel']);
  });

  it('a stack takes what it holds too', () => {
    expect(pastedAfter('stack')).toEqual(['in-stack', 'stack']);
  });
});
