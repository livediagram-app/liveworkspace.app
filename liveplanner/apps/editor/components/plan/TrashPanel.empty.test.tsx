// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ITEM_TYPES, TRASH_STATUS, type Item } from '@liveplanner/items';
import { TrashPanel } from './TrashPanel';

// docs/specs/026-plan/items.md "Trash": Empty Trash deletes them all at once, unasked, and closes the panel.
const plan: Record<string, unknown> = {};
vi.mock('./PlanContext', () => ({ usePlan: () => plan }));
const confirm = vi.fn(async () => true);
vi.mock('@liveworkspace/workbench/hooks/ui/useConfirm', () => ({ useConfirm: () => confirm }));
vi.mock('@/components/primitives/MovablePanel', () => ({
  MovablePanel: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
afterEach(cleanup);

const PERSON = { id: 'p', name: 'A', color: '#000' };
const card: Item = {
  id: 'item0001',
  type: 'task',
  key: 1,
  rank: 'a',
  fields: { title: 'Old', status: TRASH_STATUS },
  rev: 1,
  createdAt: 0,
  updatedAt: 0,
  createdBy: PERSON,
  updatedBy: PERSON,
};

describe('emptying the Trash', () => {
  it.each([
    ['said once they are gone', true, [['Trash emptied']]],
    ['never said when one was not deleted', false, []],
  ])('deletes every card and closes the panel, %s', async (_, all, said) => {
    let land = (_: boolean) => {};
    const emptyTrash = vi.fn(() => new Promise<boolean>((done) => (land = done)));
    const announce = vi.fn();
    const onClose = vi.fn();
    Object.assign(plan, {
      items: new Map([[card.id, card]]),
      types: ITEM_TYPES,
      statusNames: new Map(),
      canEdit: true,
      emptyTrash,
      announce,
    });
    render(<TrashPanel onPopoverClose={onClose} />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Empty Trash/ }));
    });
    expect(emptyTrash).toHaveBeenCalled();
    expect(confirm).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
    expect(announce).not.toHaveBeenCalled();
    await act(async () => land(all));
    expect(announce.mock.calls).toEqual(said);
  });
});
