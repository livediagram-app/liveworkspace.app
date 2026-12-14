import { describe, expect, it } from 'vitest';
import {
  frameDepthWithin,
  parseRoomFrame,
  ROOM_FRAME_MAX_CHARS,
  ROOM_FRAME_MAX_DEPTH,
} from './room-frame';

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
