import { describe, expect, it } from 'vitest';
import {
  frameCapFor,
  frameChars,
  PARTICIPANT_PENDING_MAX,
  PARTICIPANT_PENDING_MAX_CHARS,
  PendingWrites,
} from './participant-pending';

const socket = () => ({}) as WebSocket;

describe('PendingWrites', () => {
  it('takes a whole burst from one socket, refuses the one past it, and frees a place as each is done', () => {
    const pending = new PendingWrites();
    const ws = socket();
    const releases = Array.from({ length: PARTICIPANT_PENDING_MAX }, () => pending.take(ws, 200));
    expect(releases).not.toContain(null);
    expect(pending.take(ws, 200)).toBeNull();
    expect(pending.take(socket(), 200)).not.toBeNull();
    releases[0]!();
    expect(pending.take(ws, 200)).not.toBeNull();
    expect(pending.take(ws, 200)).toBeNull();
  });

  it('refuses a socket whose waiting writes hold too much, however few', () => {
    const pending = new PendingWrites();
    const ws = socket();
    const release = pending.take(ws, PARTICIPANT_PENDING_MAX_CHARS - 10);
    expect(pending.take(ws, 11)).toBeNull();
    expect(pending.take(ws, 10)).not.toBeNull();
    release!();
    expect(pending.take(ws, 11)).not.toBeNull();
  });
});

describe('frameChars', () => {
  it('counts a frame of either kind', () => {
    expect(frameChars('abcd')).toBe(4);
    expect(frameChars(new ArrayBuffer(7))).toBe(7);
  });
});

describe('frameCapFor', () => {
  it("makes room for a Participant's burst of content, and for nothing else", () => {
    const el = { kind: 'op', op: { kind: 'el' } };
    expect(frameCapFor(240, 'participate', el)).toBe(240 + PARTICIPANT_PENDING_MAX);
    expect(frameCapFor(240, 'participate', { kind: 'op', op: { kind: 'article' } })).toBe(
      240 + PARTICIPANT_PENDING_MAX,
    );
    for (const role of ['edit', 'view', undefined, null])
      expect(frameCapFor(240, role, el)).toBe(240);
    for (const frame of [
      { kind: 'hello' },
      { kind: 'op' },
      { kind: 'op', op: null },
      { kind: 'op', op: { kind: 'cursor' } },
    ])
      expect(frameCapFor(240, 'participate', frame)).toBe(240);
  });
});
