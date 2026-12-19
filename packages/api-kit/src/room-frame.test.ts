import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  frameDepthWithin,
  parseRoomFrame,
  ROOM_FRAME_MAX_CHARS,
  ROOM_FRAME_MAX_DEPTH,
} from './room-frame';
import { ROOM_RELAY_MAX_CHARS } from '@liveworkspace/api-schema/tab-delta';

// One inbound room frame, read (each product's docs/specs/015-api/api.md "every inbound frame"). A frame nested far
// deeper than any real op parses, but writing it back out (the relay, every later catch-up) overflows the stack, so the
// room drops it before it is parsed.

const nest = (depth: number) => '['.repeat(depth) + ']'.repeat(depth);

describe('parseRoomFrame', () => {
  it('reads an ordinary frame as its record', () => {
    expect(parseRoomFrame('{"kind":"op","op":{"kind":"cursor","x":1}}')).toEqual({
      kind: 'op',
      op: { kind: 'cursor', x: 1 },
    });
  });

  it('drops a binary frame, one over the size cap, one that is no JSON, and one that is no record', () => {
    expect(parseRoomFrame(new ArrayBuffer(4))).toBeNull();
    expect(parseRoomFrame(`{"kind":"op","x":"${'x'.repeat(ROOM_FRAME_MAX_CHARS)}"}`)).toBeNull();
    expect(parseRoomFrame('{"kind":"op"', 64)).toBeNull();
    expect(parseRoomFrame('{"kind":"op","x":"abcdef"}', 10)).toBeNull();
    for (const raw of ['', 'not json', 'null', '5', '"op"', '[{"kind":"op"}]']) {
      expect(parseRoomFrame(raw), raw).toBeNull();
    }
  });

  it('drops a frame nested past the depth cap, which would overflow the stack written back out', () => {
    const deep = `{"kind":"op","op":{"kind":"tab-meta","tabId":"t","patch":{"x":${nest(20_000)}}}}`;
    expect(() => JSON.stringify(JSON.parse(deep))).toThrow(RangeError);
    expect(parseRoomFrame(deep)).toBeNull();
    expect(parseRoomFrame(`{"x":${nest(ROOM_FRAME_MAX_DEPTH)}}`)).toBeNull();
    const within = `{"x":${'{"a":'.repeat(ROOM_FRAME_MAX_DEPTH - 1)}1${'}'.repeat(ROOM_FRAME_MAX_DEPTH - 1)}}`;
    expect(parseRoomFrame(within)).toEqual({ x: expect.any(Object) });
  });
});

describe('frameDepthWithin', () => {
  it('counts objects and arrays alike, and never a bracket inside a string', () => {
    expect(frameDepthWithin('[[{}]]', 3)).toBe(true);
    expect(frameDepthWithin('[[{}]]', 2)).toBe(false);
    expect(frameDepthWithin(`{"a":"${'['.repeat(50)}"}`, 1)).toBe(true);
    expect(frameDepthWithin('{"a":"\\"[[[[","b":[]}', 2)).toBe(true);
    expect(frameDepthWithin('{"a":"\\\\","b":[[]]}', 2)).toBe(false);
  });
});

// The depth scan is one more pass over every frame, as cheap as the parse after it (about 0.4 ms for a 150 KB tab op
// on a dev machine, against 1.8 to 3.2 ms to judge its elements); a cursor frame costs well under a microsecond.
describe('parseRoomFrame cost', () => {
  it('reads a frame-sized tab op and a burst of cursor frames within budget', () => {
    const elements = Array.from({ length: 1400 }, (_, i) => ({
      id: `e${i}`,
      type: 'shape',
      shape: 'square',
      x: i,
      y: i,
      width: 10,
      height: 10,
      label: `Step ${i}`,
    }));
    const tab = JSON.stringify({
      kind: 'op',
      op: { kind: 'tab', tabId: 't', tab: { id: 't', name: 'T', elements } },
    });
    expect(tab.length).toBeLessThan(ROOM_FRAME_MAX_CHARS);
    const cursor = '{"kind":"op","op":{"kind":"cursor","tabId":"t","x":1,"y":2}}';
    const whole = cpuMsOf(() => {
      for (let i = 0; i < 10; i++) parseRoomFrame(tab);
    });
    const burst = cpuMsOf(() => {
      for (let i = 0; i < 10_000; i++) parseRoomFrame(cursor);
    });
    expect(whole).toBeLessThan(cpuBudgetMs(100));
    expect(burst).toBeLessThan(cpuBudgetMs(100));
  });
});

describe('ROOM_RELAY_MAX_CHARS', () => {
  it('leaves an editor op room under the frame cap for the envelope (livedesign delta-saves.md "A save too large to relay")', () => {
    expect(ROOM_RELAY_MAX_CHARS).toBeLessThan(ROOM_FRAME_MAX_CHARS);
    expect(ROOM_FRAME_MAX_CHARS - ROOM_RELAY_MAX_CHARS).toBeGreaterThanOrEqual(512);
  });
});
