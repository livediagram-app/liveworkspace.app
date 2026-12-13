import { describe, expect, it } from 'vitest';
import type { Item } from '@liveworkspace/index-client';
import {
  DRIVE_AFTER_PASS_MS,
  DRIVE_AFTER_SIGNAL_MS,
  DRIVE_IDLE_READS_MAX,
  DRIVE_OFF,
  DRIVE_SYNCING_PATIENCE,
  DRIVE_SYNCING_READ_MS,
  DRIVE_SYNCING_SLOW_READ_MS,
  DRIVE_UNMARKED_GRACE_MS,
  itemDriveState,
  mirrorsItem,
  nextReadIn,
  stillSeen,
  type DriveMark,
  type DriveSeenItem,
  type DriveSyncState,
} from './sync-state';
import { pendingCount, pendingRows, syncPhase } from './sync-summary';

const ME = 'user_me';
const item = (over: Partial<Item> = {}): Item =>
  ({
    id: 'i1',
    app: 'livediagram',
    title: 'Flow',
    ownerId: ME,
    teamId: null,
    trashedAt: null,
    sharedVia: null,
    archivedAt: null,
    updatedAt: 1_000,
    ...over,
  }) as Item;

const mark = (over: Partial<DriveMark> = {}): DriveMark => ({
  id: 'i1',
  kind: 'item',
  state: 'synced',
  notice: null,
  uploadedAt: 1_000,
  ...over,
});

const on = (over: Partial<DriveSyncState> = {}, marks: DriveMark[] = []): DriveSyncState => ({
  ...DRIVE_OFF,
  on: true,
  status: 'ok',
  byId: new Map(marks.map((m) => [m.id, m])),
  ...over,
});

const seenItem = (over: Partial<DriveSeenItem> = {}): DriveSeenItem => ({
  id: 'i1',
  app: 'livediagram',
  name: 'Flow',
  change: 'new',
  updatedAt: 1_000,
  seenAt: 2_000,
  ...over,
});

describe('mirrorsItem', () => {
  it('takes only the person’s own live items, in no team, not reached by a link, not archived', () => {
    expect(mirrorsItem(item(), ME)).toBe(true);
    expect(mirrorsItem(item(), null)).toBe(false);
    expect(mirrorsItem(item({ ownerId: 'someone' }), ME)).toBe(false);
    expect(mirrorsItem(item({ teamId: 't1' }), ME)).toBe(false);
    expect(mirrorsItem(item({ trashedAt: 5 }), ME)).toBe(false);
    expect(mirrorsItem(item({ sharedVia: 'code' }), ME)).toBe(false);
    expect(mirrorsItem(item({ archivedAt: 5 }), ME)).toBe(false);
  });
});

describe('itemDriveState', () => {
  it('draws nothing for someone not connected', () => {
    expect(itemDriveState(item(), DRIVE_OFF, ME)).toBeNull();
  });

  it('marks a new own item waiting at once, syncing while a pass runs, and notes it as seen', () => {
    expect(itemDriveState(item(), on(), ME)).toEqual({
      state: 'waiting',
      seen: { id: 'i1', app: 'livediagram', name: 'Flow', change: 'new', updatedAt: 1_000 },
    });
    expect(itemDriveState(item(), on({ syncing: true }), ME)?.state).toBe('syncing');
  });

  it('draws nothing for a team or shared item the service doesn’t mark', () => {
    expect(itemDriveState(item({ teamId: 't1' }), on(), ME)).toBeNull();
    expect(itemDriveState(item({ ownerId: 'other' }), on(), ME)).toBeNull();
  });

  it('shows the service’s mark, and waiting again once saved past its last upload', () => {
    expect(itemDriveState(item(), on({}, [mark()]), ME)).toEqual({ state: 'synced', seen: null });
    expect(itemDriveState(item({ updatedAt: 1_500 }), on({}, [mark()]), ME)).toMatchObject({
      state: 'waiting',
      seen: { change: 'saved', updatedAt: 1_500 },
    });
    // An older service sends no uploadedAt: its word stands.
    expect(
      itemDriveState(item({ updatedAt: 1_500 }), on({}, [mark({ uploadedAt: undefined })]), ME),
    ).toEqual({ state: 'synced', seen: null });
    expect(itemDriveState(item(), on({}, [mark({ state: 'failed' })]), ME)?.state).toBe('failed');
    expect(itemDriveState(item(), on({}, [mark({ state: 'syncing' })]), ME)?.state).toBe('syncing');
  });

  it('gives way to the unseen-folder notice', () => {
    expect(itemDriveState(item(), on({}, [mark({ notice: 'unseen_folder' })]), ME)).toBeNull();
  });

  it('stops waiting for an item a whole pass has read past without marking it', () => {
    const late = on({ lastSyncedAt: 1_000 + DRIVE_UNMARKED_GRACE_MS + 1 });
    expect(itemDriveState(item(), late, ME)).toBeNull();
    const soon = on({ lastSyncedAt: 1_000 + DRIVE_UNMARKED_GRACE_MS });
    expect(itemDriveState(item(), soon, ME)?.state).toBe('waiting');
  });
});

describe('stillSeen', () => {
  it('keeps a new item until the service marks it or a pass finishes after it was seen', () => {
    expect(stillSeen(seenItem(), on())).toBe(true);
    expect(stillSeen(seenItem(), on({ lastSyncedAt: 1_999 }))).toBe(true);
    expect(stillSeen(seenItem(), on({ lastSyncedAt: 2_001 }))).toBe(false);
    expect(stillSeen(seenItem(), on({}, [mark()]))).toBe(false);
  });

  it('keeps a saved item while its mark’s upload is older than the save', () => {
    const saved = seenItem({ change: 'saved', updatedAt: 1_500 });
    expect(stillSeen(saved, on({}, [mark()]))).toBe(true);
    expect(stillSeen(saved, on({}, [mark({ uploadedAt: 1_500 })]))).toBe(false);
    // The service lists it itself now.
    expect(stillSeen(saved, on({}, [mark({ state: 'waiting' })]))).toBe(false);
  });
});

describe('pendingRows and pendingCount', () => {
  it('lists failed items first, then the service’s list, then what the Explorer saw, once each', () => {
    const sync = on(
      {
        pending: [
          { id: 'a', app: 'liveplanner', name: 'A', change: 'saved' },
          { id: 'b', app: 'livediagram', name: 'B', change: 'renamed' },
        ],
        pendingTotal: 60,
      },
      [mark({ id: 'b', state: 'failed' })],
    );
    const rows = pendingRows(sync, [seenItem({ id: 'a' }), seenItem({ id: 'c', name: 'C' })]);
    expect(rows.map((r) => [r.id, r.change, r.failed])).toEqual([
      ['b', 'renamed', true],
      ['a', 'saved', false],
      ['c', 'new', false],
    ]);
    // The service's whole count, and the one only the Explorer knows of.
    expect(pendingCount(sync, rows)).toBe(61);
  });

  it('drops a seen item the service has caught up with', () => {
    expect(pendingRows(on({}, [mark()]), [seenItem()])).toEqual([]);
  });
});

describe('syncPhase', () => {
  it('says attention for a reconnect, a failing pass or a failed item, before anything else', () => {
    expect(syncPhase(on({ needsReconnect: true, syncing: true }), 3)).toBe('attention');
    expect(syncPhase(on({ status: 'error' }), 0)).toBe('attention');
    expect(syncPhase(on({}, [mark({ state: 'failed' })]), 0)).toBe('attention');
  });

  it('says syncing while a pass runs, waiting with changes, synced otherwise', () => {
    expect(syncPhase(on({ syncing: true }), 0)).toBe('syncing');
    expect(syncPhase(on(), 2)).toBe('waiting');
    expect(syncPhase(on(), 0)).toBe('synced');
  });
});

describe('nextReadIn', () => {
  const fresh = { syncing: 0, idle: 0 };

  it('reads nothing more for someone not connected, reconnecting, or all synced', () => {
    expect(nextReadIn(DRIVE_OFF, 1, 0, fresh)).toBeNull();
    expect(nextReadIn(on({ needsReconnect: true, pendingTotal: 1 }), 0, 0, fresh)).toBeNull();
    expect(nextReadIn(on({}, [mark()]), 0, 0, fresh)).toBeNull();
  });

  it('reads every few seconds while a pass runs, slower once it has run for long', () => {
    expect(nextReadIn(on({ syncing: true }), 0, 0, fresh)).toBe(DRIVE_SYNCING_READ_MS);
    expect(
      nextReadIn(on({ syncing: true }), 0, 0, { syncing: DRIVE_SYNCING_PATIENCE, idle: 0 }),
    ).toBe(DRIVE_SYNCING_SLOW_READ_MS);
  });

  it('reads just after the next pass is due while anything waits', () => {
    expect(nextReadIn(on({ pendingTotal: 1, nextPassAt: 10_000 }), 0, 4_000, fresh)).toBe(
      6_000 + DRIVE_AFTER_PASS_MS,
    );
    expect(nextReadIn(on({ nextPassAt: 10_000 }, [mark({ state: 'waiting' })]), 0, 0, fresh)).toBe(
      10_000 + DRIVE_AFTER_PASS_MS,
    );
  });

  it('gives a change the service may not have heard of time to arrive and pass', () => {
    expect(nextReadIn(on(), 1, 0, fresh)).toBe(DRIVE_AFTER_SIGNAL_MS);
    // A pass due in the past is no guide.
    expect(nextReadIn(on({ nextPassAt: 5 }), 1, 10, fresh)).toBe(DRIVE_AFTER_SIGNAL_MS);
  });

  it('stops after reads in a row that found nothing moved on', () => {
    expect(
      nextReadIn(on({ pendingTotal: 1 }), 0, 0, { syncing: 0, idle: DRIVE_IDLE_READS_MAX }),
    ).toBeNull();
  });
});
