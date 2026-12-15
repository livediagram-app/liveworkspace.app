// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  TrashDropTarget,
  TrashSegment,
  useCloseEmptiedTrash,
  useTrashSegmentShown,
} from './TrashClusterButton';

// docs/specs/026-plan/items.md "Trash": the Trash's button carries its count; while a card is dragged a drop target shows
// beside the cluster that lights from the pointer's place, so a captured touch pointer (which never fires
// pointerenter on it) still sees "Let go to trash it".
const plan = {
  draggingItemId: null as string | null,
  canEdit: true,
  types: [{ id: 'task' }] as unknown[],
  items: new Map([['a', { id: 'a', fields: { status: 'trash' } }]]) as Map<string, unknown>,
};
vi.mock('@/components/plan/PlanContext', () => ({ usePlan: () => plan }));

afterEach(cleanup);

function move(x: number, y: number) {
  const e = new Event('pointermove') as PointerEvent;
  Object.assign(e, { clientX: x, clientY: y });
  act(() => {
    window.dispatchEvent(e);
  });
}

describe('the Trash in Plan’s strip', () => {
  it('names its count', () => {
    plan.draggingItemId = null;
    render(<TrashSegment popoverOpen={false} onTogglePopover={() => {}} />);
    expect(screen.getByRole('button', { name: 'Open the Trash, 1 card' })).toBeTruthy();
  });

  // Work Tracker 1845: pinned, the Trash's own button turns into the target in place, and says so, so the cluster
  // draws no second, standalone target (items.md "Trash").
  it('turns the pinned button into the one drop target while a card is dragged', () => {
    function Shown() {
      return <i data-testid="shown">{String(useTrashSegmentShown())}</i>;
    }
    plan.draggingItemId = null;
    const { rerender, unmount } = render(
      <>
        <Shown />
        <TrashSegment popoverOpen={false} onTogglePopover={() => {}} />
      </>,
    );
    expect(screen.getByTestId('shown').textContent).toBe('true');
    expect(screen.getByRole('button', { name: /Open the Trash/ })).toBeTruthy();
    plan.draggingItemId = 'item0001';
    rerender(
      <>
        <Shown />
        <TrashSegment popoverOpen={false} onTogglePopover={() => {}} />
      </>,
    );
    expect(screen.queryByRole('button', { name: /Trash/ })).toBeNull();
    expect(screen.getAllByRole('status')).toHaveLength(1);
    expect(screen.getByRole('status').textContent).toContain('Drop to Trash');
    expect(document.querySelectorAll('[data-plan-trash]')).toHaveLength(1);
    unmount();
    render(<Shown />);
    expect(screen.getByTestId('shown').textContent).toBe('false');
    plan.draggingItemId = null;
  });

  it('lights while the dragged card is over it, wherever the pointer is captured', () => {
    plan.draggingItemId = 'item0001';
    render(<TrashDropTarget />);
    const target = screen.getByRole('status');
    target.getBoundingClientRect = () => ({ left: 10, right: 110, top: 10, bottom: 60 }) as DOMRect;
    expect(target.textContent).toContain('Drop to Trash');
    move(50, 30);
    expect(target.textContent).toContain('Let go to trash it');
    move(300, 300);
    expect(target.textContent).toContain('Drop to Trash');
  });
});

// items.md "Trash": an open Trash panel closes when the Trash empties, focus moving to Card Types.
describe('closing the Trash panel when it empties', () => {
  function Harness({ open, close }: { open: boolean; close: () => void }) {
    useCloseEmptiedTrash(open, close);
    return <button data-tour-id="card-types">Types</button>;
  }
  const withItems = (items: Map<string, unknown>) => {
    plan.items = items;
  };
  it('closes once emptied and focuses Card Types', async () => {
    const close = vi.fn();
    const full = new Map([['a', { id: 'a', fields: { status: 'trash' } }]]);
    withItems(full);
    const { rerender } = render(<Harness open close={close} />);
    expect(close).not.toHaveBeenCalled();
    withItems(new Map());
    rerender(<Harness open close={close} />);
    expect(close).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(document.activeElement?.textContent).toBe('Types'));
    withItems(full);
  });
  it('does nothing while the panel is shut', () => {
    const close = vi.fn();
    withItems(new Map());
    render(<Harness open={false} close={close} />);
    expect(close).not.toHaveBeenCalled();
    withItems(new Map([['a', { id: 'a', fields: { status: 'trash' } }]]));
  });
});
