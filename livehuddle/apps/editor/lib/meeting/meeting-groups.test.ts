import { describe, expect, it } from 'vitest';
import {
  gridColumns,
  meetingSharer,
  MEETING_PAGE_SIZE,
  MEETING_PAGE_SIZE_PHONE,
  orderMembers,
  pageCount,
  pageOf,
  pageSizeFor,
} from './meeting-groups';

// docs/specs/012-collaboration/meetings.md "The Meeting view", "Large meetings", "One screen at a time".
describe('the grid', () => {
  it('is 1, 2 or 3 across on a desktop, 1 or 2 on a phone', () => {
    expect([1, 2, 4, 5, 9, 30].map((n) => gridColumns(n, false))).toEqual([1, 2, 2, 3, 3, 3]);
    expect([1, 2, 3, 6].map((n) => gridColumns(n, true))).toEqual([1, 1, 2, 2]);
  });

  it('pages past 9 tiles, 6 on a phone', () => {
    expect(pageSizeFor(false)).toBe(MEETING_PAGE_SIZE);
    expect(pageSizeFor(true)).toBe(MEETING_PAGE_SIZE_PHONE);
    expect(pageCount(0, 9)).toBe(1);
    expect(pageCount(9, 9)).toBe(1);
    expect(pageCount(10, 9)).toBe(2);
    expect(pageCount(13, 6)).toBe(3);
  });
});

describe('pageOf', () => {
  const ids = Array.from({ length: 12 }, (_, i) => `p${String(i).padStart(2, '0')}`);

  it('shows the page asked for, clamped', () => {
    expect(pageOf(ids, 0, 9, null)).toEqual(ids.slice(0, 9));
    expect(pageOf(ids, 1, 9, null)).toEqual(ids.slice(9));
    expect(pageOf(ids, 7, 9, null)).toEqual(ids.slice(9));
    expect(pageOf(ids, -1, 9, null)).toEqual(ids.slice(0, 9));
  });

  it('keeps the speaker on the page: in the last place of a full one, added to a short one', () => {
    const full = pageOf(ids, 0, 9, 'p11');
    expect(full).toHaveLength(9);
    expect(full[8]).toBe('p11');
    expect(pageOf(ids, 1, 9, 'p00')).toEqual([...ids.slice(9), 'p00']);
    // Already shown, or nobody in the meeting: nothing changes.
    expect(pageOf(ids, 0, 9, 'p03')).toEqual(ids.slice(0, 9));
    expect(pageOf(ids, 0, 9, 'stranger')).toEqual(ids.slice(0, 9));
  });
});

describe('orderMembers', () => {
  it('puts you first, then everyone by name, a tie by id', () => {
    const order = orderMembers({ id: 'me', name: 'Zed' }, [
      { id: 'b', name: 'Sam' },
      { id: 'a', name: 'Sam' },
      { id: 'c', name: 'Ann' },
    ]);
    expect(order.map((p) => p.id)).toEqual(['me', 'c', 'a', 'b']);
    expect(orderMembers(null, [{ id: 'x', name: 'X' }]).map((p) => p.id)).toEqual(['x']);
  });
});

describe('meetingSharer', () => {
  it('is the other sharer of the lowest call session, else you while you share', () => {
    expect(meetingSharer('me', false, [])).toBeNull();
    expect(meetingSharer('me', true, [])).toBe('me');
    expect(
      meetingSharer('me', true, [
        { id: 'z', sessionId: 'S2' },
        { id: 'b', sessionId: 'S9' },
      ]),
    ).toBe('z');
  });
});
