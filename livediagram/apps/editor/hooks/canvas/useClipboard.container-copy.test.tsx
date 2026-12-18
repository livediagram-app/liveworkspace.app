// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Element, ShapeElement } from '@livediagram/document';
import { useClipboard } from './useClipboard';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn(), titleCaseType: (s: string) => s }));

// docs/specs/009-elements/container-shapes.md "What a container shape does": a Copy or Cut of a container shape
// takes what it holds, and so does a frame's (owner, 2026-12-18); a Cut leaves what is locked.

const box = (id: string, x: number, w: number, over: Partial<ShapeElement> = {}): ShapeElement => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y: 0,
  width: w,
  height: w,
  ...over,
});

const board: Element[] = [
  box('folder', 0, 200, { shape: 'icon', iconId: 'folder', iconMode: 'shape', container: true }),
  box('file', 20, 20),
  box('pinned-file', 60, 20, { locked: true }),
  box('frame', 400, 200, { shape: 'frame' }),
  box('in-frame', 420, 20),
];

let written = '';

beforeEach(() => {
  written = '';
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: vi.fn(async (text: string) => {
        written = text;
      }),
    },
  });
});

afterEach(cleanup);

function copied(selected: string, opts?: { cut: boolean }): string[] {
  const { result } = renderHook(() =>
    useClipboard({
      isReadOnly: false,
      embedMode: false,
      readSelection: () => ({ selectedId: selected, multiSelectedIds: new Set() }),
      editingId: null,
      setEditingId: () => {},
      activeTab: { id: 't', name: 'Board', elements: board },
      commit: () => {},
      setSelectedId: () => {},
      setMultiSelectedIds: () => {},
      ownerId: 'me',
      documentId: 'd',
      toast: { error: vi.fn(), info: vi.fn() } as never,
    }),
  );
  act(() => result.current.copySelection(opts));
  return (JSON.parse(written) as { elements: Element[] }).elements.map((el) => el.id).sort();
}

describe('copying a container shape', () => {
  it('a Copy takes what it holds', () => {
    expect(copied('folder')).toEqual(['file', 'folder', 'pinned-file']);
  });

  it('a Cut takes what it holds but what is locked', () => {
    expect(copied('folder', { cut: true })).toEqual(['file', 'folder']);
  });

  it('a frame takes what it holds too', () => {
    expect(copied('frame')).toEqual(['frame', 'in-frame']);
  });
});
