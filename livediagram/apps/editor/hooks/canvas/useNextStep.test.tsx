// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  createPinnedArrow,
  createShape,
  createText,
  type Element,
  type ShapeElement,
  type Tab,
} from '@livediagram/document';
import { track } from '@/lib/telemetry';
import { useNextStep } from './useNextStep';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

// docs/specs/008-canvas/canvas-and-palette.md "Next Step" (Work Tracker 1640): one commit, the new step selected and
// open for its name, an Editor's alone.

const box = (id: string, x: number): ShapeElement => ({
  ...createShape('square', x, 0),
  id,
  width: 100,
  height: 50,
  label: id,
});

function setup(elements: Element[], editsBlocked = false) {
  let current = elements;
  const commit = vi.fn((map: (els: Element[]) => Element[]) => {
    current = map(current);
  });
  const set = {
    setSelectedId: vi.fn(),
    setEditingId: vi.fn(),
    setEditCursorAtEnd: vi.fn(),
  };
  const tab = { id: 't', name: 'Tab 1', elements } as unknown as Tab;
  const { result } = renderHook(() =>
    useNextStep({
      activeTab: tab,
      commit,
      styleNewElement: (el) => el,
      editsBlocked,
      ...set,
    }),
  );
  return { result, commit, set, after: () => current };
}

describe('useNextStep', () => {
  it('adds the step and its arrow in one commit, selects the step and opens its editor', () => {
    const { result, commit, set, after } = setup([box('a', 0)]);
    expect(result.current.can('a')).toBe(true);
    act(() => result.current.add('a', 'below'));
    expect(commit).toHaveBeenCalledTimes(1);
    const added = after().slice(1);
    expect(added.map((e) => e.type)).toEqual(['shape', 'arrow']);
    const [step, arrow] = added as [ShapeElement, Extract<Element, { type: 'arrow' }>];
    expect(step.label).toBeUndefined();
    expect(arrow.from).toEqual({ kind: 'pinned', elementId: 'a', anchor: 's' });
    expect(arrow.to).toEqual({ kind: 'pinned', elementId: step.id, anchor: 'n' });
    expect(set.setSelectedId).toHaveBeenCalledWith(step.id);
    expect(set.setEditingId).toHaveBeenCalledWith(step.id);
    expect(track).toHaveBeenCalledWith('Element', 'Added', 'NextStep');
  });

  it('runs along the flow with no side given (Tab)', () => {
    const a = box('a', 0);
    const b = { ...box('b', 0), y: 200 };
    const into = { ...createPinnedArrow('a', 's', 'b', 'n'), id: 'ab' };
    const { result, after } = setup([a, b, into]);
    act(() => result.current.add('b'));
    const step = after()[3] as ShapeElement;
    expect(step.x).toBe(0);
    expect(step.y).toBeGreaterThan(b.y + b.height);
  });

  it('adds nothing from an element that takes none, an unknown id, or while edits are blocked', () => {
    const text = { ...createText(0, 0), id: 't' };
    const open = setup([text]);
    expect(open.result.current.can('t')).toBe(false);
    expect(open.result.current.can('missing')).toBe(false);
    act(() => open.result.current.add('t', 'right'));
    expect(open.commit).not.toHaveBeenCalled();
    const blocked = setup([box('a', 0)], true);
    expect(blocked.result.current.can('a')).toBe(false);
    act(() => blocked.result.current.add('a', 'right'));
    expect(blocked.commit).not.toHaveBeenCalled();
  });

  it('keeps one actions object across renders', () => {
    const { result } = setup([box('a', 0)]);
    const first = result.current;
    act(() => result.current.add('a', 'right'));
    expect(result.current).toBe(first);
  });
});
