// @vitest-environment jsdom
// Whether a space holds files, as the page's own reads say it (data/space-filled.ts, Work Tracker 1756).
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  filledStamp,
  noteSpaceFilled,
  noteSpaceFilledFailed,
  rootSaysFilled,
  spaceFilledOf,
  useSpaceFilled,
} from './space-filled';

describe('a space’s files, as the page knows them', () => {
  it('is unknown until a read says, and each space and client is its own', () => {
    const client = {};
    expect(spaceFilledOf(client, '')).toBeNull();
    noteSpaceFilled(client, '', false);
    expect(spaceFilledOf(client, '')).toBe(false);
    expect(spaceFilledOf(client, 't1')).toBeNull();
    expect(spaceFilledOf({}, '')).toBeNull();
  });

  it('never lets an older read override a newer one', () => {
    const client = {};
    const older = filledStamp(client);
    const newer = filledStamp(client);
    noteSpaceFilled(client, 't1', true, newer);
    noteSpaceFilled(client, 't1', false, older);
    expect(spaceFilledOf(client, 't1')).toBe(true);
    // The same answer from a newer read keeps its stamp, so an answer between them can't override it.
    const between = filledStamp(client);
    noteSpaceFilled(client, 't1', true, filledStamp(client));
    noteSpaceFilled(client, 't1', false, between);
    expect(spaceFilledOf(client, 't1')).toBe(true);
    noteSpaceFilled(client, 't1', false);
    expect(spaceFilledOf(client, 't1')).toBe(false);
  });

  it('takes a failed read as files, only until a read says, and never over one', () => {
    const client = {};
    noteSpaceFilledFailed(client, '');
    expect(spaceFilledOf(client, '')).toBe(true);
    noteSpaceFilled(client, '', false);
    expect(spaceFilledOf(client, '')).toBe(false);
    noteSpaceFilledFailed(client, '');
    expect(spaceFilledOf(client, '')).toBe(false);
  });

  it('is heard as it changes, and says nothing for Offline', () => {
    const client = {};
    const { result } = renderHook(() => useSpaceFilled(client, 't1'));
    expect(result.current).toBeNull();
    act(() => noteSpaceFilled(client, 't1', true));
    expect(result.current).toBe(true);
    const offline = renderHook(() => useSpaceFilled(client, null));
    expect(offline.result.current).toBeNull();
  });

  it('reads a root list: any item says yes, nothing at all says no, folders alone say nothing', () => {
    expect(rootSaysFilled(2, 0)).toBe(true);
    expect(rootSaysFilled(1, 3)).toBe(true);
    expect(rootSaysFilled(0, 0)).toBe(false);
    expect(rootSaysFilled(0, 2)).toBeNull();
  });
});
