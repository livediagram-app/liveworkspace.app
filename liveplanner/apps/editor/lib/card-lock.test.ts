import { describe, expect, it } from 'vitest';
import { cardLocksOf, holdLocks, keepsWriteHold, ownHold, WRITE_HOLD_MAX_MS } from './card-lock';

// docs/specs/012-collaboration/README.md "The card lock".
const alex = { id: 'a', name: 'Alex', color: '#f00' };
const sam = { id: 's', name: 'Sam', color: '#0f0' };
const kim = { id: 'k', name: 'Kim', color: '#00f' };

describe('the card lock (lib/card-lock.ts)', () => {
  it('locks a card being edited or dragged, never one being read', () => {
    expect(holdLocks('edit')).toBe(true);
    expect(holdLocks('drag')).toBe(true);
    expect(holdLocks('view')).toBe(false);
  });

  it('lists who holds each locked card on this tab', () => {
    const holds = new Map([
      ['a', { tabId: 't', itemId: 'c1', state: 'edit' as const }],
      ['s', { tabId: 't', itemId: 'c1', state: 'drag' as const }],
      ['k', { tabId: 't', itemId: 'c2', state: 'view' as const }],
    ]);
    const locks = cardLocksOf(holds, [alex, sam, kim], 't');
    expect(locks.get('c1')).toEqual([alex, sam]);
    expect(locks.has('c2')).toBe(false);
    // Another tab's holds lock nothing here; a peer who left holds nothing.
    expect(cardLocksOf(holds, [alex, sam], 'other').size).toBe(0);
    expect(cardLocksOf(holds, [kim], 't').size).toBe(0);
  });

  it('says what we hold: a drag first, then the open card, then the one still writing', () => {
    const none = { draggingId: null, openId: null, editing: false, writingId: null };
    expect(ownHold(none)).toBeNull();
    expect(ownHold({ ...none, openId: 'c1', editing: true })).toEqual({
      itemId: 'c1',
      state: 'edit',
    });
    // Open to read: we may not change it, or someone else held it first.
    expect(ownHold({ ...none, openId: 'c1' })).toEqual({ itemId: 'c1', state: 'view' });
    expect(ownHold({ ...none, openId: 'c1', draggingId: 'c2' })).toEqual({
      itemId: 'c2',
      state: 'drag',
    });
    expect(ownHold({ ...none, writingId: 'c3' })).toEqual({ itemId: 'c3', state: 'edit' });
    expect(ownHold({ ...none, openId: 'c1', editing: true, writingId: 'c3' })).toEqual({
      itemId: 'c1',
      state: 'edit',
    });
  });

  it('keeps a closed card held while its change is on the way, and never past the cap', () => {
    expect(keepsWriteHold(1000, 1500, true)).toBe(true);
    expect(keepsWriteHold(1000, 1500, false)).toBe(false);
    expect(keepsWriteHold(1000, 1000 + WRITE_HOLD_MAX_MS, true)).toBe(false);
  });
});
