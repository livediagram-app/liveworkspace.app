// @vitest-environment jsdom
// How many each space's Trash holds, as the page knows it (data/trash-count.ts, Work Tracker 1716): a read says it, a
// move made on the page moves it at once and is taken back on a refusal, and a read keeps only the moves made after it
// started.
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  moveTrashCount,
  noteTrashCount,
  trashCountOf,
  trashDueTaken,
  trashKeyOfItem,
  trashStamp,
  useTrashCount,
} from './trash-count';

describe('trash-count', () => {
  it('is unknown until a read says, unless something has gone in', () => {
    const client = {};
    expect(trashCountOf(client, '')).toBeNull();
    const undo = moveTrashCount(client, '', 1);
    expect(trashCountOf(client, '')).toBe(1);
    undo();
    expect(trashCountOf(client, '')).toBeNull();
    // A restore with nothing known says nothing.
    moveTrashCount(client, 't1', -1);
    expect(trashCountOf(client, 't1')).toBeNull();
  });

  it('adds the moves made after the read started, and drops the ones it already holds', () => {
    const client = {};
    const before = trashStamp(client);
    moveTrashCount(client, '', 1);
    // A read that started before the move lands after it: the move still counts.
    noteTrashCount(client, '', 2, before);
    expect(trashCountOf(client, '')).toBe(3);
    // A read made after it holds it.
    noteTrashCount(client, '', 3);
    expect(trashCountOf(client, '')).toBe(3);
    moveTrashCount(client, '', -1);
    moveTrashCount(client, '', -1);
    moveTrashCount(client, '', -1);
    expect(trashCountOf(client, '')).toBe(0);
    moveTrashCount(client, '', -1);
    expect(trashCountOf(client, '')).toBe(0);
    // An older read than the one kept says nothing newer.
    noteTrashCount(client, '', 7, before);
    expect(trashCountOf(client, '')).toBe(0);
  });

  it('keeps each client and each space apart, and is heard as it changes', () => {
    const a = {};
    const b = {};
    noteTrashCount(a, 't1', 4);
    expect(trashCountOf(b, 't1')).toBeNull();
    expect(trashCountOf(a, '')).toBeNull();
    const { result } = renderHook(() => useTrashCount(a, 't1'));
    expect(result.current).toBe(4);
    act(() => void moveTrashCount(a, 't1', 1));
    expect(result.current).toBe(5);
    expect(renderHook(() => useTrashCount(a, null)).result.current).toBeNull();
    expect(trashKeyOfItem({ teamId: 't1' })).toBe('t1');
    expect(trashKeyOfItem({ teamId: null })).toBe('');
  });
});

// Work Tracker 2090: the due items this page took out of a Trash since an answer was asked for.
describe('trashDueTaken', () => {
  it('counts the due ones taken since, by space and app, less those a refusal put back', () => {
    const client = {};
    const before = trashStamp(client);
    moveTrashCount(client, '', -1, { app: 'liveplanner' });
    const undo = moveTrashCount(client, '', -1, { app: 'livediagram' });
    moveTrashCount(client, 't1', -1, { app: 'liveplanner' });
    // Not due: it moves the count alone.
    moveTrashCount(client, '', -1);
    expect(trashDueTaken(client, '', before)).toBe(2);
    expect(trashDueTaken(client, '', before, 'liveplanner')).toBe(1);
    expect(trashDueTaken(client, 't1', before)).toBe(1);
    undo();
    expect(trashDueTaken(client, '', before)).toBe(1);
    // A Trash list read whole says how many it holds, not how many of them the Dashboard's answer counted.
    noteTrashCount(client, '', 9);
    expect(trashDueTaken(client, '', before)).toBe(1);
    expect(trashDueTaken(client, '', trashStamp(client))).toBe(0);
  });
});
