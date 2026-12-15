import { describe, expect, it, vi } from 'vitest';
import { STATUS_SINCE_FIELD, type Item } from '@liveplanner/items';
import { statusUndoPatch, undoStatusMove } from './status-undo';

// docs/specs/026-plan/items.md "Undo": a status move's Undo puts the old status back with when the card entered it.

const at = (fields: Item['fields'], updatedAt = 5): Pick<Item, 'fields' | 'updatedAt'> => ({
  fields,
  updatedAt,
});

describe('a status move’s Undo', () => {
  it('sets the old status and stamp, or clears the status keeping the stamp', () => {
    expect(statusUndoPatch('doing', 9)).toEqual({
      set: { status: 'doing', [STATUS_SINCE_FIELD]: 9 },
    });
    expect(statusUndoPatch(undefined, 9)).toEqual({
      set: { [STATUS_SINCE_FIELD]: 9 },
      clear: ['status'],
    });
  });

  it('reads the stamp before the move, the last change for a card without one', () => {
    const onPatch = vi.fn();
    const onSave = vi.fn();
    const item = at({ status: 'doing', [STATUS_SINCE_FIELD]: 3 });
    const undo = undoStatusMove(item, 'doing', onSave, onPatch);
    item.fields = { status: 'done', [STATUS_SINCE_FIELD]: 99 };
    undo();
    expect(onPatch).toHaveBeenCalledWith({ set: { status: 'doing', [STATUS_SINCE_FIELD]: 3 } });
    undoStatusMove(at({ status: 'todo' }, 7), 'todo', onSave, onPatch)();
    expect(onPatch).toHaveBeenLastCalledWith({ set: { status: 'todo', [STATUS_SINCE_FIELD]: 7 } });
    expect(onSave).not.toHaveBeenCalled();
  });

  it('saves the status alone where no patch is offered', () => {
    const onSave = vi.fn();
    undoStatusMove(at({ status: 'doing' }), 'doing', onSave)();
    expect(onSave).toHaveBeenCalledWith('status', 'doing');
  });
});
