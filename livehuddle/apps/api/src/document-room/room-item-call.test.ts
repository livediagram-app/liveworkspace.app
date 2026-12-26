import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IndexError, ITEM_CALL_SETTLE_MS } from '@liveworkspace/index-client';
import type { DocumentRoom } from './document-room';

// A call's Space tells the index who is in it (docs/specs/012-collaboration/calls-from-items.md "The room"): once it
// settles, each person once, only when something moved, and never in a Space that is no call.

const callPeople = vi.fn(async (_id: string, _push: unknown) => {});
let client: { callPeople: typeof callPeople } | null = { callPeople };
vi.mock('../index-service', () => ({ indexAppClient: () => client }));

const { markItemCall, noteItemCall, peopleHere, forgetItemCall, ...call } =
  await import('./room-item-call');

type Session = { presence: { key?: string; name: string } | null; verifiedName?: string };

function fakeRoom(stored: string | null = null) {
  const storage = new Map<string, unknown>(stored ? [['item-call', stored]] : []);
  const sockets: { ws: WebSocket; session: Session }[] = [];
  const room = {
    documentId: 'space1' as string | null,
    roomEnv: { INDEX_ORIGIN: 'https://x', INDEX_KEY: 'k' } as unknown,
    bindDocument: vi.fn(),
    state: {
      storage: {
        get: async (k: string) => storage.get(k),
        put: async (k: string, v: unknown) => void storage.set(k, v),
        delete: async (k: string) => storage.delete(k),
      },
      getWebSockets: () => sockets.map((s) => s.ws),
    },
    readSession: (ws: WebSocket) => sockets.find((s) => s.ws === ws)?.session ?? null,
    broadcast: vi.fn(),
    // The room's one alarm, as room-lifecycle.ts keeps it.
    armAlarm: vi.fn(),
  };
  const join = (session: Session, readyState = 1) => {
    const ws = { readyState } as unknown as WebSocket;
    sockets.push({ ws, session });
    return ws;
  };
  const leave = (ws: WebSocket) =>
    sockets.splice(
      sockets.findIndex((s) => s.ws === ws),
      1,
    );
  return { room: room as unknown as DocumentRoom, storage, join, leave, broadcast: room.broadcast };
}

let rooms: DocumentRoom[] = [];
const made = (stored: string | null = null) => {
  const r = fakeRoom(stored);
  rooms.push(r.room);
  return r;
};

beforeEach(() => {
  vi.useFakeTimers();
  callPeople.mockClear();
  client = { callPeople };
});
afterEach(() => {
  for (const r of rooms) forgetItemCall(r);
  rooms = [];
  vi.useRealTimers();
});

const settle = async () => {
  await vi.advanceTimersByTimeAsync(ITEM_CALL_SETTLE_MS);
};

describe('peopleHere', () => {
  it('counts each person once, by key, with the name they show, and not a socket leaving', () => {
    const { room, join } = made();
    join({ presence: { key: 'a', name: 'Ada' }, verifiedName: 'Ada L' });
    join({ presence: { key: 'a', name: 'Ada' } });
    const leaving = join({ presence: { key: 'b', name: 'Ben' } });
    join({ presence: { key: 'c', name: 'Cy' } }, 3);
    join({ presence: null });
    join({ presence: { name: 'No key' } });
    expect(peopleHere(room)).toEqual({ people: 2, names: ['Ada L', 'Ben'] });
    expect(peopleHere(room, leaving)).toEqual({ people: 1, names: ['Ada L'] });
  });
});

describe('a call Space', () => {
  it('keeps the id, then tells the index who is here once it settles, and only when it moved', async () => {
    const { room, storage, join, leave } = made();
    const ada = join({ presence: { key: 'a', name: 'Ada' } });
    await markItemCall(room, 'space1', 'ic_1');
    expect(storage.get('item-call')).toBe('ic_1');
    expect(callPeople).not.toHaveBeenCalled();
    await settle();
    expect(callPeople).toHaveBeenCalledWith('space1', { people: 1, names: ['Ada'] });

    // Joins within one settle are one push.
    join({ presence: { key: 'b', name: 'Ben' } });
    noteItemCall(room);
    join({ presence: { key: 'c', name: 'Cy' } });
    noteItemCall(room);
    await settle();
    expect(callPeople).toHaveBeenCalledTimes(2);
    expect(callPeople).toHaveBeenLastCalledWith('space1', {
      people: 3,
      names: ['Ada', 'Ben', 'Cy'],
    });

    // Nothing moved: nobody told.
    noteItemCall(room);
    await settle();
    expect(callPeople).toHaveBeenCalledTimes(2);

    leave(ada);
    noteItemCall(room);
    await settle();
    expect(callPeople).toHaveBeenLastCalledWith('space1', { people: 2, names: ['Ben', 'Cy'] });
  });

  it('reads the id from storage after an eviction', async () => {
    const { room, join } = made('ic_2');
    join({ presence: { key: 'a', name: 'Ada' } });
    noteItemCall(room);
    await settle();
    expect(callPeople).toHaveBeenCalledWith('space1', { people: 1, names: ['Ada'] });
  });

  it('tells again on the next change after a failed push', async () => {
    const { room, join } = made('ic_3');
    join({ presence: { key: 'a', name: 'Ada' } });
    callPeople.mockRejectedValueOnce(new Error('down'));
    noteItemCall(room);
    await settle();
    noteItemCall(room);
    await settle();
    expect(callPeople).toHaveBeenCalledTimes(2);
  });
});

// docs/specs/012-collaboration/blueprints/calls-from-items.md: the count comes right by itself, on the room's alarm
// and from its storage, though the room was evicted in between.
describe('the count without a next change', () => {
  // Runs the alarm at each time it is due until `ms` have passed.
  const alarms = async (room: DocumentRoom, ms: number) => {
    const end = Date.now() + ms;
    for (
      let due = call.itemCallDue(room);
      due !== null && due <= end;
      due = call.itemCallDue(room)
    ) {
      await vi.advanceTimersByTimeAsync(Math.max(0, due - Date.now()));
      await call.itemCallAlarm(room, Date.now());
    }
    await vi.advanceTimersByTimeAsync(Math.max(0, end - Date.now()));
  };
  const last = { people: 0, names: [] };

  it('is told again when a push fails, so the last person leaving still ends the call', async () => {
    const { room, storage, join, leave } = made('ic_5');
    const ada = join({ presence: { key: 'a', name: 'Ada' } });
    noteItemCall(room);
    await settle();
    callPeople.mockRejectedValueOnce(new Error('down')).mockRejectedValueOnce(new Error('down'));
    leave(ada);
    noteItemCall(room);
    await settle();
    await alarms(room, ITEM_CALL_SETTLE_MS * 6);
    expect(callPeople).toHaveBeenLastCalledWith('space1', last);
    expect(callPeople).toHaveBeenCalledTimes(4);
    // Taken, with nobody here: nothing is due any more.
    expect(call.itemCallDue(room)).toBeNull();
    expect(storage.has('item-call-due')).toBe(false);
  });

  it('is told by the room that wakes, when the one that owed it was evicted', async () => {
    const { room, join, leave } = made('ic_6');
    const ada = join({ presence: { key: 'a', name: 'Ada' } });
    noteItemCall(room);
    await settle();
    callPeople.mockRejectedValueOnce(new Error('down'));
    leave(ada);
    noteItemCall(room);
    await settle();
    // Evicted: its memory and timers go, its storage and alarm stay.
    forgetItemCall(room);
    await call.restoreItemCall(room);
    await alarms(room, ITEM_CALL_SETTLE_MS * 2);
    expect(callPeople).toHaveBeenCalledTimes(3);
    expect(callPeople).toHaveBeenLastCalledWith('space1', last);
  });

  it('is checked while someone is here, so a restart that dropped them unheard ends the call', async () => {
    const { room, join, leave } = made('ic_7');
    const ada = join({ presence: { key: 'a', name: 'Ada' } });
    noteItemCall(room);
    await settle();
    // Unchanged: looked at, not told.
    await alarms(room, call.ITEM_CALL_CHECK_MS * 3);
    expect(callPeople).toHaveBeenCalledTimes(1);
    leave(ada);
    forgetItemCall(room);
    await call.restoreItemCall(room);
    await alarms(room, call.ITEM_CALL_CHECK_MS);
    expect(callPeople).toHaveBeenLastCalledWith('space1', last);
    expect(call.itemCallDue(room)).toBeNull();
  });

  it('waits longer after each failure, at most an hour, and never gives up', async () => {
    const { room, join } = made('ic_8');
    join({ presence: { key: 'a', name: 'Ada' } });
    callPeople.mockRejectedValue(new Error('down'));
    noteItemCall(room);
    await settle();
    await alarms(room, 48 * 60 * 60 * 1000);
    const wait = call.itemCallDue(room)! - Date.now();
    expect(wait).toBeGreaterThan(0);
    expect(wait).toBeLessThanOrEqual(call.ITEM_CALL_RETRY_MAX_MS);
    expect(callPeople.mock.calls.length).toBeLessThan(70);
    callPeople.mockReset();
    callPeople.mockResolvedValue(undefined);
    await alarms(room, call.ITEM_CALL_RETRY_MAX_MS);
    expect(callPeople).toHaveBeenCalledTimes(1);
  });

  it('is not due in a Space whose call ended, nor with no index to tell', async () => {
    const { room, join, storage } = made('ic_9');
    join({ presence: { key: 'a', name: 'Ada' } });
    noteItemCall(room);
    await settle();
    expect(storage.has('item-call-due')).toBe(true);
    await markItemCall(room, 'space1', null);
    expect(storage.has('item-call-due')).toBe(false);
    storage.set('item-call-due', 1);
    storage.set('item-call', 'ic_9');
    forgetItemCall(room);
    await call.restoreItemCall(room);
    client = null;
    await call.itemCallAlarm(room, Date.now());
    expect(call.itemCallDue(room)).toBeNull();
  });
});

describe('a Space that is no call', () => {
  it('reads storage once and tells nobody', async () => {
    const { room, join } = made();
    join({ presence: { key: 'a', name: 'Ada' } });
    noteItemCall(room);
    await settle();
    noteItemCall(room);
    await settle();
    expect(callPeople).not.toHaveBeenCalled();
  });

  it('tells nobody without an index, or a room not yet bound', async () => {
    client = null;
    const { room, join } = made('ic_4');
    join({ presence: { key: 'a', name: 'Ada' } });
    noteItemCall(room);
    await settle();
    expect(callPeople).not.toHaveBeenCalled();
    client = { callPeople };
    const other = made('ic_5');
    (other.room as unknown as { documentId: string | null }).documentId = null;
    noteItemCall(other.room);
    await settle();
    expect(callPeople).not.toHaveBeenCalled();
  });
});

// Work Tracker 1544: the call there ended, so the room drops the call's id and the sessions read the call again.
describe('a call that ended', () => {
  const callsFrame = {
    kind: 'source-changed',
    app: 'livehuddle',
    itemId: 'space1',
    sheetIds: [],
    calls: true,
  };

  it('tells the sessions to read the call again when the index marks the Space', async () => {
    const { room, broadcast } = made();
    await markItemCall(room, 'space1', 'ic_6');
    expect(broadcast).toHaveBeenCalledWith(callsFrame);
  });

  it('drops the mark when the index clears it, pushing nothing after, and tells the sessions', async () => {
    const { room, storage, join, broadcast } = made('ic_7');
    join({ presence: { key: 'a', name: 'Ada' } });
    noteItemCall(room);
    await markItemCall(room, 'space1', null);
    expect(storage.has('item-call')).toBe(false);
    expect(broadcast).toHaveBeenCalledWith(callsFrame);
    // The push armed before the clear never goes, nor any after.
    await settle();
    noteItemCall(room);
    await settle();
    expect(callPeople).not.toHaveBeenCalled();
  });

  it('drops the mark when the index answers the count with 404, and only then', async () => {
    const { room, storage, join, broadcast } = made('ic_8');
    join({ presence: { key: 'a', name: 'Ada' } });
    callPeople.mockRejectedValueOnce(new IndexError(500, 'internal'));
    noteItemCall(room);
    await settle();
    expect(storage.get('item-call')).toBe('ic_8');
    callPeople.mockRejectedValueOnce(new IndexError(404, 'call_ended'));
    noteItemCall(room);
    await settle();
    expect(storage.has('item-call')).toBe(false);
    expect(broadcast).toHaveBeenCalledWith(callsFrame);
    noteItemCall(room);
    await settle();
    expect(callPeople).toHaveBeenCalledTimes(2);
  });
});
