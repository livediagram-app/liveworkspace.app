// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createShape, type ShapeElement } from '@liveplanner/project';
import { ITEM_TYPES, presetSetup, projectBoard } from '@liveplanner/items';
import type { PlanContextValue } from '@/components/plan/PlanContext';
import { usePlanBoardDrop } from './usePlanBoardDrop';
import { usePlanCardDrag } from './usePlanCardDrag';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('./usePlanCardDrag', () => ({ usePlanCardDrag: vi.fn(() => ({ dragging: null })) }));

// docs/specs/026-plan/plan-board.md "Moving cards": a card let go off the board leaves a Plan card on the canvas, for
// an Editor and where there is a canvas to leave it on.
const setup = presetSetup('kanban');

function letGoOutside(canEdit: boolean, onCanvas: boolean) {
  const plan = {
    types: ITEM_TYPES,
    canEdit,
    statusNames: new Map(),
    announce: vi.fn(),
    placeCardOut: vi.fn(),
  };
  const boardRef = { current: document.createElement('div') };
  const hook = renderHook(() =>
    usePlanBoardDrop({
      element: { ...createShape('plan-board', 0, 0), id: 'b1' } as ShapeElement,
      boardRef,
      plan: plan as unknown as PlanContextValue,
      setup,
      projection: projectBoard(setup, new Map(), undefined, ITEM_TYPES),
      items: new Map(),
      interactive: true,
      canEdit,
      canEditCards: true,
      onCanvas,
    }),
  );
  vi.mocked(usePlanCardDrag).mock.lastCall![0].onDropOutside('a', 900, 40);
  hook.unmount();
  return plan;
}

describe('a card let go outside its board', () => {
  it('leaves an Editor’s Plan card on the canvas', () => {
    const plan = letGoOutside(true, true);
    expect(plan.placeCardOut).toHaveBeenCalledTimes(1);
    expect(plan.announce).toHaveBeenCalledWith('Card placed on the canvas');
  });

  it.each([
    ['a Participant’s', false, true],
    ['a board filling its tab', true, false],
  ])('adds nothing: %s', (_name, canEdit, onCanvas) => {
    const plan = letGoOutside(canEdit, onCanvas);
    expect(plan.placeCardOut).not.toHaveBeenCalled();
    expect(plan.announce).not.toHaveBeenCalled();
  });
});
