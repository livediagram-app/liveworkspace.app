import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  openRoom,
  PARTICIPANT_ROOM_WAIT_MS,
  PARTICIPANT_STEP_MAX,
  relayInSteps,
} from './participant-relay';

const ops = (n: number) => Array.from({ length: n }, (_, i) => i);

describe('relayInSteps', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('never has more than a step waiting on the room, and sends every op in order', async () => {
    const sent: number[] = [];
    let waiting = 0;
    let most = 0;
    const room = {
      cursor: () => ({}),
      sequence: async (op: number) => {
        sent.push(op);
        most = Math.max(most, ++waiting);
        await Promise.resolve();
        waiting--;
        return true;
      },
    };
    await relayInSteps(ops(300), () => room);
    expect(sent).toEqual(ops(300));
    expect(most).toBe(PARTICIPANT_STEP_MAX);
  });

  it('fails, sending nothing, while the socket stays down', async () => {
    const sequence = vi.fn(async () => true);
    const failed = expect(
      relayInSteps(ops(2), () => ({ cursor: () => null, sequence })),
    ).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(PARTICIPANT_ROOM_WAIT_MS + 200);
    await failed;
    expect(sequence).not.toHaveBeenCalled();
  });

  it('waits for a room still connecting', async () => {
    let at: object | null = null;
    const sequence = vi.fn(async () => true);
    const done = relayInSteps(ops(2), () => ({ cursor: () => at, sequence }));
    await vi.advanceTimersByTimeAsync(500);
    expect(sequence).not.toHaveBeenCalled();
    at = {};
    await vi.advanceTimersByTimeAsync(200);
    await done;
    expect(sequence).toHaveBeenCalledTimes(2);
  });

  it('fails when the room leaves an op unanswered, and sends no step after it', async () => {
    const sequence = vi.fn(async (op: number) => op !== 3);
    await expect(relayInSteps(ops(40), () => ({ cursor: () => ({}), sequence }))).rejects.toThrow();
    expect(sequence).toHaveBeenCalledTimes(PARTICIPANT_STEP_MAX);
  });

  it('fails at once where there is no room', async () => {
    await expect(relayInSteps(ops(1), () => null)).rejects.toThrow();
    expect(() => openRoom(null)).toThrow();
  });
});
