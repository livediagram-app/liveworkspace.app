// @vitest-environment jsdom

// docs/specs/026-plan/items.md "Undo": item steps undone one after another in the same tick (a Plan AI turn's Undo
// takes as many steps as its changes made, plan-ai.md, Work Tracker 1616) each take back their own step.

import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useItemUndo } from './useItemUndo';

const history = {
  depth: 0,
  branch: 0,
  futureLength: 0,
  canUndo: false,
  canRedo: false,
  undo: () => {},
  redo: () => {},
  clearRedo: () => {},
};

function stepsLog() {
  const log: string[] = [];
  const step = (name: string) => ({
    undo: () => log.push(`undo ${name}`),
    redo: () => log.push(`redo ${name}`),
  });
  return { log, step };
}

describe('useItemUndo', () => {
  it('takes back two steps undone in the same tick, last first, and redoes them in order', () => {
    const { log, step } = stepsLog();
    const { result } = renderHook(() => useItemUndo(history));
    act(() => result.current.push(step('types')));
    act(() => result.current.push(step('cards')));
    act(() => {
      result.current.undo();
      result.current.undo();
    });
    expect(log).toEqual(['undo cards', 'undo types']);
    act(() => {
      result.current.redo();
      result.current.redo();
    });
    expect(log).toEqual(['undo cards', 'undo types', 'redo types', 'redo cards']);
  });

  it('does nothing more once every step is taken back', () => {
    const { log, step } = stepsLog();
    const { result } = renderHook(() => useItemUndo(history));
    act(() => result.current.push(step('cards')));
    act(() => {
      result.current.undo();
      result.current.undo();
    });
    expect(log).toEqual(['undo cards']);
    expect(result.current.canUndo).toBe(false);
  });
});
