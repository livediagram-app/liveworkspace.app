// What a room op means to `wait` and `watch` (docs/specs/015-api/blueprints/cli.md "The room stream", CLI33): the suite every product CLI
// runs, over this CLI's room, and the ops only its room has.
import { describe, expect, it } from 'vitest';
import { describeRoomEvents } from '@liveworkspace/cli-kit/testing/suites/room-events';
import { EVENTS } from './room-events';

describeRoomEvents({
  noun: 'design',
  events: EVENTS,
  tabOps: [],
  votes: false,
  otherDelta: 'sticky-text',
});

describe('classifyRoomOp, this room’s own ops', () => {
  it('reads a photo, a model and a component’s main as their tabs changing', () => {
    for (const kind of ['photo', 'model'])
      expect(EVENTS.classifyRoomOp({ kind, tabId: 't1', pageId: 'p1', ops: [] })).toEqual([
        { kind: 'tab', tabId: 't1' },
      ]);
    expect(
      EVENTS.classifyRoomOp({ kind: 'component', component: {}, tabIds: ['t1', 't2', 3] }),
    ).toEqual([
      { kind: 'tab', tabId: 't1' },
      { kind: 'tab', tabId: 't2' },
    ]);
    expect(EVENTS.classifyRoomOp({ kind: 'component' })).toEqual([]);
  });
});
