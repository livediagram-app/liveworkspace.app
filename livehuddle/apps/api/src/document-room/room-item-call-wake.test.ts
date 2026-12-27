import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ITEM_CALL_SETTLE_MS } from '@liveworkspace/index-client';

// A call's headcount across an eviction, on a real room and its storage (docs/specs/012-collaboration/
// calls-from-items.md "The room"): the last person left while the index was out of reach, the room was evicted, and
// nobody comes back. The room's own alarm is all that is left to end the call, and it must know its Space by then.

const callPeople = vi.fn(async (_id: string, _push: unknown) => {});
vi.mock('../index-service', async (original) => ({
  ...(await original<typeof import('../index-service')>()),
  indexAppClient: () => ({ callPeople }),
}));

const { DOC, roomWorld } = await import('./automations/test-automation-world');
const { DocumentRoom } = await import('./document-room');

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  callPeople.mockReset();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('tells the index the last person left, though the room was evicted before it could', async () => {
  const w = roomWorld();
  await w.create();
  await w.room.markItemCall(DOC, 'ic_1');
  const ada = await w.visit('ada', 't1', { name: 'Ada' });
  await vi.advanceTimersByTimeAsync(ITEM_CALL_SETTLE_MS);
  expect(callPeople).toHaveBeenLastCalledWith(DOC, { people: 1, names: ['Ada'] });

  callPeople.mockRejectedValue(new Error('down'));
  w.leave(ada);
  await vi.advanceTimersByTimeAsync(ITEM_CALL_SETTLE_MS);
  expect(callPeople).toHaveBeenCalledTimes(2);

  // Evicted: its timers and memory go, its storage and alarm stay. The alarm wakes a room nobody has spoken to.
  vi.clearAllTimers();
  callPeople.mockReset();
  const setAlarm = vi.spyOn(w.room.state.storage, 'setAlarm');
  const woken = new DocumentRoom(w.room.state, w.env);
  await vi.advanceTimersByTimeAsync(0);
  const due = await w.room.state.storage.get<number>('item-call-due');
  expect(due).toBeGreaterThan(Date.now());
  expect(setAlarm.mock.calls.some(([at]) => Number(at) <= due!)).toBe(true);
  vi.setSystemTime(due!);
  await woken.alarm();
  expect(callPeople).toHaveBeenLastCalledWith(DOC, { people: 0, names: [] });
  expect(await w.room.state.storage.get('item-call-due')).toBeUndefined();
});

it('puts right, at its next wake, a count left standing with nothing due', async () => {
  const w = roomWorld();
  await w.create();
  await w.room.state.storage.put('item-call', 'ic_2');
  const woken = new DocumentRoom(w.room.state, w.env);
  await vi.advanceTimersByTimeAsync(0);
  await vi.advanceTimersByTimeAsync(ITEM_CALL_SETTLE_MS);
  await woken.alarm();
  expect(callPeople).toHaveBeenCalledTimes(1);
  expect(callPeople).toHaveBeenLastCalledWith(DOC, { people: 0, names: [] });
  // Told: the alarm has nothing more to do for it.
  await vi.advanceTimersByTimeAsync(ITEM_CALL_SETTLE_MS * 10);
  await woken.alarm();
  expect(callPeople).toHaveBeenCalledTimes(1);
});
