// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ITEM_TYPES, STATUS_SINCE_FIELD, type Item } from '@liveplanner/items';
import { StatusTrack } from './StatusTrack';

// docs/specs/026-plan/plan-board.md "The card layouts": a move on the status track has an Undo, which puts the card
// back in its old status with when it entered it, so the step reads its old day count, never Today.

type Action = { actions: { label: string; onSelect: () => void }[] };
const toasts = vi.hoisted(() => ({ list: [] as Action[] }));
vi.mock('@/hooks/ui/useToast', () => ({
  useToast: () => ({ action: (a: Action) => toasts.list.push(a), dismissAction: () => {} }),
}));
vi.mock('@liveworkspace/workbench/lib/haptics', () => ({ haptic: () => {} }));

afterEach(() => {
  cleanup();
  toasts.list = [];
});

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 15, 12);
const BY = { id: 'p', name: 'Maya', color: '#2563eb' };
const card = (fields: Item['fields']): Item => ({
  id: 'c',
  type: 'task',
  key: 1,
  rank: 'r',
  fields: { title: 'Card', ...fields },
  rev: 1,
  createdAt: 0,
  updatedAt: NOW,
  createdBy: BY,
  updatedBy: BY,
});
const STATUSES = [
  { status: 'todo', name: 'To Do' },
  { status: 'doing', name: 'In Progress' },
  { status: 'done', name: 'Done' },
];

function track(item: Item, onPatch?: (p: unknown) => void) {
  const onSave = vi.fn();
  render(
    <StatusTrack
      item={item}
      type={ITEM_TYPES[1]}
      statuses={STATUSES}
      canEdit
      onSave={onSave}
      {...(onPatch ? { onPatch } : {})}
      now={NOW}
      compact={false}
    />,
  );
  return onSave;
}

describe('the status track’s Undo', () => {
  it('puts the old status back with its stamp, in one write', () => {
    const since = NOW - 5 * DAY;
    const onPatch = vi.fn();
    const onSave = track(card({ status: 'doing', [STATUS_SINCE_FIELD]: since }), onPatch);
    const list = screen.getByRole('list', { name: 'Status' });
    expect(within(list).getByText(/In Progress, current, 5 days/)).toBeTruthy();
    fireEvent.click(within(list).getByRole('button', { name: 'Done, move here' }));
    expect(onSave).toHaveBeenCalledWith('status', 'done');
    toasts.list[0]!.actions[0]!.onSelect();
    expect(onPatch).toHaveBeenCalledWith({ set: { status: 'doing', [STATUS_SINCE_FIELD]: since } });
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('clears the status for a card that had none, keeping its stamp', () => {
    const onPatch = vi.fn();
    track(card({ [STATUS_SINCE_FIELD]: NOW - DAY }), onPatch);
    fireEvent.click(screen.getByRole('button', { name: 'To Do, move here' }));
    toasts.list[0]!.actions[0]!.onSelect();
    expect(onPatch).toHaveBeenCalledWith({
      set: { [STATUS_SINCE_FIELD]: NOW - DAY },
      clear: ['status'],
    });
  });

  it('falls back to the status alone where no patch is offered', () => {
    const onSave = track(card({ status: 'doing' }));
    fireEvent.click(screen.getByRole('button', { name: 'Done, move here' }));
    toasts.list[0]!.actions[0]!.onSelect();
    expect(onSave).toHaveBeenLastCalledWith('status', 'doing');
  });
});
