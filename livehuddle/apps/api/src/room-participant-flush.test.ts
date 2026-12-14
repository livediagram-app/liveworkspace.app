import { describe, expect, it, vi } from 'vitest';

const written = vi.hoisted(() => ({
  calls: [] as { since?: number; playSince?: number }[],
  ok: true,
}));
vi.mock('./participant-write', async (actual) => ({
  ...(await actual<typeof import('./participant-write')>()),
  writeParticipantAnswers: vi.fn(
    async (_env: unknown, req: { since?: number; playSince?: number }) => {
      written.calls.push({ since: req.since, playSince: req.playSince });
      return written.ok ? { ok: true, changed: true } : { ok: false, status: 503 };
    },
  ),
}));

import { RoomParticipantWrites } from './room-participant';

// A Participant's answers are written into the stored tab by the room (docs/specs/013-workspace/share-roles.md
// "Integrity"): each write applies only what the room sequenced since the last one that landed, so a pin refused on a
// full board is never written later, once the board has room.
describe('RoomParticipantWrites.flushAnswers', () => {
  it('writes each answer once: from where the last write that landed went through, in this epoch', async () => {
    written.calls = [];
    written.ok = true;
    let at = { epoch: 'e1', seq: 5 };
    const writes = new RoomParticipantWrites({
      env: {} as never,
      enqueue: (fn) => fn(),
      sequence: () => 1,
      sendTo: vi.fn(),
      position: () => at,
      readLedger: async () => ({ elements: {} }),
    });
    await writes.flushAnswers('d1', 't1');
    at = { epoch: 'e1', seq: 9 };
    await writes.flushAnswers('d1', 't1');
    // A write that fails moves nothing on.
    written.ok = false;
    at = { epoch: 'e1', seq: 12 };
    await writes.flushAnswers('d1', 't1');
    written.ok = true;
    await writes.flushAnswers('d1', 't1');
    // Another tab has its own position; a new epoch starts again from the beginning.
    await writes.flushAnswers('d1', 't2');
    at = { epoch: 'e2', seq: 1 };
    await writes.flushAnswers('d1', 't1');
    expect(written.calls.map((c) => c.since)).toEqual([0, 5, 9, 9, 0, 0]);
  });

  it("writes a gathering piece's acts from where the room stood at the first answer since it woke", async () => {
    vi.useFakeTimers();
    try {
      written.calls = [];
      written.ok = true;
      let at = { epoch: 'e1', seq: 40 };
      const writes = new RoomParticipantWrites({
        env: {} as never,
        enqueue: (fn) => fn(),
        sequence: () => 1,
        sendTo: vi.fn(),
        position: () => at,
        readLedger: async () => ({ elements: {} }),
      });
      // The room woke at seq 40 and a Participant's act comes (scheduled before it is sequenced as 41).
      writes.scheduleAnswers('d1', 't1');
      at = { epoch: 'e1', seq: 41 };
      await vi.runAllTimersAsync();
      // Its answers from the start as before, its acts only past 40: the garden it already counted stays as it is.
      expect(written.calls).toEqual([{ since: 0, playSince: 40 }]);
      // The next write goes on from the last that landed.
      writes.scheduleAnswers('d1', 't1');
      at = { epoch: 'e1', seq: 42 };
      await vi.runAllTimersAsync();
      expect(written.calls[1]).toEqual({ since: 41, playSince: 41 });
    } finally {
      vi.useRealTimers();
    }
  });
});
