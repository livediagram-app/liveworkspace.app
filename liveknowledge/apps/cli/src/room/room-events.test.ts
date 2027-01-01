// What a room op means to `wait` and `watch` (docs/specs/015-api/blueprints/cli.md "The room stream", CLI33): the suite every product CLI
// runs, over this CLI's room, and the ops only its room has.
import { describe, expect, it } from 'vitest';
import { describeRoomEvents } from '@liveworkspace/cli-kit/testing/suites/room-events';
import { EVENTS } from './room-events';

describeRoomEvents({
  noun: 'document',
  events: EVENTS,
  tabOps: ['article'],
  votes: false,
  otherDelta: 'sticky-text',
});

describe('classifyRoomOp, this room’s own ops', () => {
  it('reads a page thread as a comment only when a comment is what it last did', () => {
    const page = (thread: unknown) =>
      EVENTS.classifyRoomOp({ kind: 'page-thread', tabId: 't1', thread });
    expect(page({ updatedAt: 2, comments: [{ id: 'c1', createdAt: 2 }] })).toEqual([
      { kind: 'page-comment', tabId: 't1', commentId: 'c1', authorName: 'someone', text: '' },
    ]);
    expect(page({ updatedAt: 3, comments: [{ id: 'c1', createdAt: 2 }] })).toEqual([]);
    expect(page({ updatedAt: 2, comments: [{ createdAt: 2 }] })).toEqual([]);
    expect(page({ updatedAt: 2 })).toEqual([]);
    expect(EVENTS.classifyRoomOp({ kind: 'page-thread', tabId: 't1', removed: true })).toEqual([]);
  });
});
