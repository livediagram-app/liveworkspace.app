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
  it('reads an article’s writing as its tab changing', () => {
    expect(EVENTS.classifyRoomOp({ kind: 'article', tabId: 't1', flow: 'f1', ops: [] })).toEqual([
      { kind: 'tab', tabId: 't1' },
    ]);
  });
});
