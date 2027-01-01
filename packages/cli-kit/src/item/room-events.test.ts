// The room's events over a product of cli-kit's own, with an op and a comment only its room has.
import { describe, expect, it } from 'vitest';
import { EVENTS } from '../testing/livetest-item';
import { describeRoomEvents, NAMES } from '../testing/suites/room-events';
import { componentEvents, createRoomEvents, num, str } from './room-events';

describeRoomEvents({
  noun: 'item',
  events: EVENTS,
  tabOps: ['layers'],
  votes: true,
  otherDelta: 'sticky-text',
});

describe('a product’s own events', () => {
  it('reads and prints an op only its room has, on no tab and as a comment', () => {
    const [note] = EVENTS.classifyRoomOp({ kind: 'note', text: 'Hi' });
    expect(note).toEqual({ kind: 'note', text: 'Hi' });
    expect(EVENTS.watchLines(note!, NAMES)).toEqual(['note: Hi']);
    expect([EVENTS.onTab(note!, 't1'), EVENTS.isComment(note!)]).toEqual([true, true]);
    expect(EVENTS.isComment({ kind: 'tab', tabId: 't1' })).toBe(false);
  });

  it('reads a component’s main as every tab that shows it, passing over an id that is none', () => {
    expect(EVENTS.classifyRoomOp({ kind: 'component', tabIds: ['t1', 3, 't2'] })).toEqual([
      { kind: 'tab', tabId: 't1' },
      { kind: 'tab', tabId: 't2' },
    ]);
    expect(componentEvents({})).toEqual([]);
  });

  it('reads an op of no kind it knows as nothing, where a room has none of its own', () => {
    const plain = createRoomEvents<'item'>({
      noun: 'item',
      elementOps: [],
      tabOps: [],
      ownEvents: null,
      ownComments: [],
      ownLines: null,
    });
    expect(plain.classifyRoomOp({ kind: 'note', tabId: 't1' })).toEqual([]);
    expect(plain.classifyRoomOp({ tabId: 't1' })).toEqual([]);
    expect(plain.classifyRoomOp({ kind: 'tab', tabId: 't1' })).toEqual([
      { kind: 'tab', tabId: 't1' },
    ]);
  });

  it('reads a field as its type or as nothing', () => {
    expect([str({ a: 1 }, 'a'), num({ a: '1' }, 'a'), num({ a: 2 }, 'a')]).toEqual([null, 0, 2]);
  });
});
