// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PlanCardsClusterStrip } from './PlanCardsClusterStrip';
import { useCloseEmptiedTrash } from './TrashClusterButton';

// docs/specs/026-plan/items.md "Trash": the Trash leads Plan's strip with its count; while a card is dragged it
// becomes a drop target that lights from the pointer's place, so a captured touch pointer (which never fires
// pointerenter on it) still sees "Let go to trash it".
const plan = {
  draggingItemId: null as string | null,
  canEdit: true,
  types: [{ id: 'task' }] as unknown[],
  items: new Map([['a', { id: 'a', fields: { status: 'trash' } }]]) as Map<string, unknown>,
};
vi.mock('@/components/plan/PlanContext', () => ({ usePlan: () => plan }));

afterEach(cleanup);

const strip = (withTrash = true) =>
  render(
    <PlanCardsClusterStrip
      types={{ open: false, onToggle: () => {} }}
      trash={withTrash ? { open: false, onToggle: () => {} } : undefined}
    />,
  );

function move(x: number, y: number) {
  const e = new Event('pointermove') as PointerEvent;
  Object.assign(e, { clientX: x, clientY: y });
  act(() => {
    window.dispatchEvent(e);
  });
}

describe('the Trash in Plan’s strip', () => {
  it('comes first, with its count, and not at all without it', () => {
    plan.draggingItemId = null;
    strip();
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual([
      'Open the Trash, 1 card',
      'Open Card Types',
    ]);
    cleanup();
    strip(false);
    expect(screen.queryByRole('button', { name: /Trash/ })).toBeNull();
  });

  // docs/specs/026-plan/item-types.md "The type catalogue": with no card types there is nothing to
  // type; the Trash stays only while it holds cards to restore.
  it('shows only Card Types with no card types, and the Trash while it holds cards', () => {
    plan.draggingItemId = null;
    plan.types = [];
    const labels = () => screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'));
    const withTrash = () =>
      render(
        <PlanCardsClusterStrip
          types={{ open: false, onToggle: () => {} }}
          trash={{ open: false, onToggle: () => {} }}
        />,
      );
    withTrash();
    expect(labels()).toEqual(['Open the Trash, 1 card', 'Open Card Types']);
    cleanup();
    const held = plan.items;
    plan.items = new Map();
    withTrash();
    expect(labels()).toEqual(['Open Card Types']);
    plan.items = held;
    plan.types = [{ id: 'task' }];
  });

  it('lights while the dragged card is over it, wherever the pointer is captured', () => {
    plan.draggingItemId = 'item0001';
    strip();
    expect(screen.queryByRole('button', { name: /Trash/ })).toBeNull();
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
