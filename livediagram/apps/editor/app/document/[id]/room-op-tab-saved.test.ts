import { describe, expect, it, vi } from 'vitest';
import type { Tab } from '@livediagram/document';
import type { RoomOp } from '@livediagram/api-schema';
import type { PresenceCoalescer } from '@liveworkspace/workbench/lib/presence-coalescer';
import { receiveRoomOp } from './room-op-receive';
import { roomOpIsWellFormed } from './room-op-shape';
import { createRemoteOpJournal } from './save-baseline';
import type { RoomConnectionOptions } from './useRoomConnection.types';

const stored: Tab = { id: 't1', name: 'Board', elements: [] };
const saved: RoomOp = { kind: 'tab-saved', tabId: 't1', rev: 4, digest: 'c'.repeat(64) };

// A save too large to relay (livedesign's delta-saves.md "A save too large to relay"): its ops never came, so its
// tab-saved carries refetch and a session with the tab loaded reads that tab again rather than adopting the save.
describe('a received tab-saved asking for a refetch', () => {
  it('reads the tab again, or the list for one not loaded, without adopting the save', () => {
    vi.useFakeTimers();
    const resyncFromServer = vi.fn(async () => {});
    const onSaved = vi.fn();
    const opts = (loaded: string[]) =>
      ({
        markSeen: vi.fn(),
        loadedTabIdsRef: { current: new Set(loaded) },
        saveBaseline: {
          tabs: { current: [stored] },
          name: { current: 'Board' },
          journal: { current: createRemoteOpJournal() },
        },
        receiveTabSaved: onSaved,
        resyncFromServer,
      }) as unknown as RoomConnectionOptions;
    const op: RoomOp = { ...saved, digest: '0'.repeat(64), refetch: true };
    expect(roomOpIsWellFormed(op)).toBe(true);
    receiveRoomOp('peer', op, {} as PresenceCoalescer, opts(['t1']), new Map(), new Map());
    receiveRoomOp('peer', op, {} as PresenceCoalescer, opts([]), new Map(), new Map());
    expect(resyncFromServer).toHaveBeenCalledTimes(1);
    expect(resyncFromServer).toHaveBeenCalledWith({ tabIds: ['t1'] });
    // Its name is all it shows, and that is in the list (resync-without-reload.md "A save the room never heard of").
    vi.runAllTimers();
    vi.useRealTimers();
    expect(resyncFromServer).toHaveBeenCalledTimes(2);
    expect(resyncFromServer).toHaveBeenLastCalledWith({ joined: true });
    expect(onSaved).not.toHaveBeenCalled();
  });
});
