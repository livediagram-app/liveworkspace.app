// What a room op means to `wait` and `watch` (docs/specs/015-api/blueprints/cli.md "The room stream", CLI33): the suite every product CLI
// runs, over this CLI's room, and the ops only its room has.
import { describe, expect, it } from 'vitest';
import {
  describeRoomEvents,
  NAMES as names,
} from '@liveworkspace/cli-kit/testing/suites/room-events';
import { EVENTS, newCardComments } from './room-events';

describeRoomEvents({
  noun: 'project',
  events: EVENTS,
  tabOps: ['dashboard-delta'],
  votes: true,
  otherDelta: 'response',
});

describe('classifyRoomOp, this room’s own ops', () => {
  it('reads cards written and deleted, a count past ten, and says so when it is told neither', () => {
    const lines = (upserts?: unknown, removed?: unknown) =>
      EVENTS.classifyRoomOp({ kind: 'items', upserts, removed }).flatMap((e) =>
        EVENTS.watchLines(e, names),
      );
    const card = (key: number) => ({ key, fields: { title: `Card ${key}` } });
    expect(lines([card(1), { key: 2 }, { key: 3, fields: {} }, 'nope'], ['x'])).toEqual([
      'card #1 "Card 1" changed',
      'card #2 "" changed',
      'card #3 "" changed',
      '1 card deleted',
    ]);
    expect(lines(Array.from({ length: 11 }, (_, i) => card(i)))).toEqual(['11 cards changed']);
    expect(lines(undefined)).toEqual(['cards changed']);
    expect(lines([], ['x', 'y'])).toEqual(['2 cards deleted']);
    expect(
      EVENTS.classifyRoomOp({ kind: 'item-types' }).flatMap((e) => EVENTS.watchLines(e, names)),
    ).toEqual(['card types changed']);
  });

  it('reads a card comment once, by the id nobody saw', () => {
    const seen = new Set(['c1']);
    const sent = (...upserts: unknown[]) => newCardComments({ kind: 'threads', upserts }, seen);
    const thread = { id: 'th-1', comments: [{ id: 'c1' }, { id: 'c2' }] };
    const [event] = sent(thread);
    expect(EVENTS.watchLines(event!, names)).toEqual([
      'comment on card thread th-1 by someone: ""',
    ]);
    expect(sent(thread)).toEqual([]);
    expect(sent({ comments: [{ id: 'c3' }] }, { id: 'th-2' }, 'nope')).toEqual([]);
    expect(sent({ id: 'th-3', comments: ['nope', { id: 'c4' }, {}] })).toEqual([]);
    expect(newCardComments({ kind: 'items' }, seen)).toEqual([]);
    expect(newCardComments('nope', seen)).toEqual([]);
    expect(newCardComments({ kind: 'threads' }, seen)).toEqual([]);
  });
});
