// What a room op means to `wait` and `watch` (docs/specs/015-api/blueprints/cli.md "The room stream", CLI33): the suite every product CLI
// runs, over this CLI's room, and the ops only its room has.
import { describe, expect, it } from 'vitest';
import { describeRoomEvents } from '@liveworkspace/cli-kit/testing/suites/room-events';
import { EVENTS } from './room-events';

describeRoomEvents({
  noun: 'document',
  events: EVENTS,
  tabOps: [],
  votes: true,
  otherDelta: 'response',
});

describe('classifyRoomOp, this room’s own ops', () => {
  it('reads a dot and a Q&A board’s notes as their element changing', () => {
    for (const kind of ['vote', 'qa'])
      expect(EVENTS.classifyRoomOp({ kind, tabId: 't1', elementId: 'a' })).toEqual([
        { kind: 'element', tabId: 't1', elementId: 'a', change: 'changed' },
      ]);
  });
});
