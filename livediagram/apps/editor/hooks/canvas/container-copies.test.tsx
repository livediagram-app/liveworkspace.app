// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  containerContents,
  withHeldContents,
  type Element,
  type ShapeElement,
} from '@livediagram/document';
import { useClipboard } from './useClipboard';
import { useElementDuplication } from './useElementDuplication';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn(), titleCaseType: (s: string) => s }));

// Owner rework, 2026-12-18 (livediagram/docs/specs/009-elements/container-shapes.md "Copies hold their own"): a
// duplicate or paste of a container lands over its original, the same size; moving or deleting the copy takes only
// its own copies, and the original keeps its own.

type Kind = 'frame' | 'lane' | 'boundary' | 'stack' | 'container';
const KINDS: Kind[] = ['frame', 'lane', 'boundary', 'stack', 'container'];

const box = (id: string, x: number, w: number, over: Partial<ShapeElement> = {}): ShapeElement => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y: x,
  width: w,
  height: w,
  label: id,
  ...over,
});
const holder = (kind: Kind): ShapeElement =>
  kind === 'container'
    ? box('c', 0, 300, { container: true })
    : box('c', 0, 300, { shape: kind as ShapeElement['shape'] });
// Both orders a board is drawn in: the container first, or drawn round what was there.
const boards = (kind: Kind): Element[][] => [
  [holder(kind), box('a', 40, 30), box('b', 120, 30)],
  [box('a', 40, 30), box('b', 120, 30), holder(kind)],
];

const ownOf = (els: Element[], id: string) =>
  [...containerContents(els, new Set([id]))].filter((x) => x !== id).sort();
const labels = (els: Element[], ids: Iterable<string>) =>
  [...ids].map((id) => (els.find((e) => e.id === id) as ShapeElement).label).sort();

function duplicated(board: Element[]): Element[] {
  let committed = board;
  const { result } = renderHook(() =>
    useElementDuplication({
      readSelection: () => ({ selectedId: 'c', multiSelectedIds: new Set() }),
      activeTab: { id: 't', name: 'T', elements: board },
      commit: (m) => {
        committed = m(committed);
      },
      setSelectedId: vi.fn(),
      setMultiSelectedIds: vi.fn(),
    }),
  );
  act(() => result.current.duplicateSelected());
  return committed;
}

let written = '';
beforeEach(() => {
  written = '';
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: vi.fn(async (text: string) => {
        written = text;
      }),
      readText: vi.fn(async () => written),
    },
  });
});
afterEach(cleanup);

function pasted(board: Element[]): Element[] {
  let els = board;
  const { result } = renderHook(() =>
    useClipboard({
      isReadOnly: false,
      embedMode: false,
      readSelection: () => ({ selectedId: 'c', multiSelectedIds: new Set() }),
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
  act(() => result.current.copySelection());
  act(() => result.current.pasteFromClipboard());
  return els;
}

describe.each(KINDS)('a %s copied over its original', (kind) => {
  it.each([0, 1])('duplicate then move and delete take only the copies (board %i)', (order) => {
    const board = boards(kind)[order]!;
    const after = duplicated(board);
    const copy = after.slice(board.length).find((el) => (el as ShapeElement).label === 'c')!;
    expect(after.length).toBe(board.length * 2);
    // Move: what a drag of the copy carries.
    expect(labels(after, ownOf(after, copy.id))).toEqual(['a', 'b']);
    expect(ownOf(after, copy.id).every((id) => !['a', 'b'].includes(id))).toBe(true);
    // Delete: what deleting the copy takes; the original keeps its own.
    const gone = withHeldContents(after, new Set([copy.id]));
    expect([...gone].some((id) => ['c', 'a', 'b'].includes(id))).toBe(false);
    expect(ownOf(after, 'c')).toEqual(['a', 'b']);
  });

  it('paste then move takes only the pasted copies', () => {
    const board = boards(kind)[0]!;
    const after = pasted(board);
    const copies = after.slice(board.length);
    expect(copies).toHaveLength(3);
    const copy = copies.find((el) => (el as ShapeElement).label === 'c')!;
    expect(labels(after, ownOf(after, copy.id))).toEqual(['a', 'b']);
    expect(ownOf(after, 'c')).toEqual(['a', 'b']);
  });
});
