// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useEditorHistory } from './useEditorHistory';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('@liveworkspace/workbench/lib/announcer', () => ({ announce: vi.fn() }));

// A locked tab pauses undo and redo on every route (docs/specs/008-canvas/canvas-and-palette.md
// "A locked tab pauses undo and redo"): the flags the toolbar and the command palette read, and
// the handlers the keyboard shortcuts call.
function setup(tabLocked: boolean, readStep?: { undo: boolean; redo: boolean }) {
  const undoHistory = vi.fn();
  const redoHistory = vi.fn();
  const set = { setSelectedId: vi.fn(), setEditingId: vi.fn(), setFormatSourceId: vi.fn() };
  const { result } = renderHook(() =>
    useEditorHistory({
      activeId: 't1',
      editsBlocked: tabLocked,
      canUndo: true,
      canRedo: true,
      tabLocked,
      ...(readStep ? { readStep } : {}),
      tickTabs: vi.fn(),
      undoHistory,
      redoHistory,
      set,
    }),
  );
  return { result, undoHistory, redoHistory, set };
}

describe('useEditorHistory on a locked tab', () => {
  it('reports undo and redo unavailable and ignores both', () => {
    const { result, undoHistory, redoHistory } = setup(true);
    expect(result.current.canUndo).toBe(false);
    expect(result.current.canRedo).toBe(false);
    result.current.undo();
    result.current.redo();
    expect(undoHistory).not.toHaveBeenCalled();
    expect(redoHistory).not.toHaveBeenCalled();
  });

  it('undoes and redoes as usual once the tab is unlocked', () => {
    const { result, undoHistory, redoHistory } = setup(false);
    expect(result.current.canUndo).toBe(true);
    expect(result.current.canRedo).toBe(true);
    result.current.undo();
    result.current.redo();
    expect(undoHistory).toHaveBeenCalledTimes(1);
    expect(redoHistory).toHaveBeenCalledTimes(1);
  });
});

// docs/specs/030-knowledgebase/links-and-embeds.md "What a send made": a send's embed put in while reading is one undo
// step there too, under the read lens's lock; every other step stays paused (lib/page-edit/read-step.ts).
describe('useEditorHistory with the step made while reading', () => {
  it('undoes that step under the lock, and redoes it once undone', () => {
    const undoing = setup(true, { undo: true, redo: false });
    expect(undoing.result.current.canUndo).toBe(true);
    expect(undoing.result.current.canRedo).toBe(false);
    undoing.result.current.undo();
    undoing.result.current.redo();
    expect(undoing.undoHistory).toHaveBeenCalledTimes(1);
    expect(undoing.redoHistory).not.toHaveBeenCalled();
    const redoing = setup(true, { undo: false, redo: true });
    expect(redoing.result.current.canUndo).toBe(false);
    redoing.result.current.redo();
    expect(redoing.redoHistory).toHaveBeenCalledTimes(1);
  });
});

// docs/specs/008-canvas/canvas-and-palette.md "Using the Format tool".
describe('undo with a base loaded in the Format tool', () => {
  it('drops the selection and keeps the brush loaded, so the next press paints', () => {
    const { result, set } = setup(false);
    result.current.undo();
    result.current.redo();
    expect(set.setSelectedId).toHaveBeenCalledTimes(2);
    expect(set.setFormatSourceId).not.toHaveBeenCalled();
  });
});
