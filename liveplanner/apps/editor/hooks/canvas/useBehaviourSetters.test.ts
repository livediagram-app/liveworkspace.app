// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { createShape, type ShapeElement, type Tab } from '@liveplanner/project';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

const { useBehaviourSetters } = await import('./useBehaviourSetters');

function setup(selected: string[], contextTargetId: string | null = null) {
  const picker = { ...createShape('picker', 0, 0), id: 'p1' };
  const button = { ...createShape('session-button', 0, 0), id: 's1' };
  let tabs: Tab[] = [{ id: 't1', name: 'Tab', elements: [picker, button] }];
  const { result } = renderHook(() =>
    useBehaviourSetters({
      currentSelectionIds: () => new Set(selected),
      contextTargetId,
      commitTabs: (map) => {
        tabs = map(tabs);
      },
      tabs,
      activeId: 't1',
    }),
  );
  const get = (id: string) => tabs[0]!.elements.find((e) => e.id === id) as ShapeElement;
  return { setters: result.current, get };
}

describe('useBehaviourSetters', () => {
  it('writes a picker setting only onto the selected picker', () => {
    const h = setup(['p1', 's1']);
    h.setters.setPickerOptionsSelected(['A', 'B']);
    expect(h.get('p1').pickerOptions).toEqual(['A', 'B']);
    expect(h.get('s1').pickerOptions).toBeUndefined();
  });

  it("reaches the menu's target when it is not selected, and a Remove Once Drawn change starts a new round", () => {
    const h = setup([], 'p1');
    h.setters.setPickerRemoveDrawnSelected(true);
    expect(h.get('p1').pickerRemoveDrawn).toBe(true);
    expect(h.get('p1').pickerDrawn).toBeUndefined();
  });

  it('does nothing when no element of the kind is targeted', () => {
    const h = setup(['p1']);
    const before = h.get('s1').session;
    h.setters.setSessionConfigSelected({ tool: 'stopwatch' } as never);
    expect(h.get('s1').session).toEqual(before);
  });
});
