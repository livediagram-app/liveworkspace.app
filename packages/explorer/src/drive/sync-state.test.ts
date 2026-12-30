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
  driveStateOf,
  itemDriveState,
  mirrorsItem,
  nextReadIn,
  spaceOfItem,
  stillSeen,
  toReconnect,
  type DriveMark,
  type DriveSeenItem,
} from './sync-state';
import {
  canSyncNow,
  needsAdmin,
  pendingCount,
  pendingRows,
  syncPhase,
  syncTimes,
  troubleOf,
} from './sync-summary';
import { ME, MY_WORK, spaceState, stateOf, type SpaceOver } from './test-support';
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
  uploadedAt: 1_000,
  ...over,
});

const on = (run: SpaceOver['run'] = {}, marks: DriveMark[] = []) => stateOf({ run, marks });

const seenItem = (over: Partial<DriveSeenItem> = {}): DriveSeenItem => ({
  id: 'i1',
  app: 'livediagram',
  name: 'Flow',
  change: 'new',
  space: MY_WORK,
  updatedAt: 1_000,
  seenAt: 2_000,
  ...over,
});

describe('driveStateOf', () => {
  it('keeps each space by its id, marks by item for those the person runs, and none as off', () => {
    expect(driveStateOf([])).toBe(DRIVE_OFF);
    const state = driveStateOf([
      {
        space: 't1',
        connectedBy: { name: 'Ann', you: false },
        paused: false,
        admin: {
          status: 'ok',
          reason: null,
          marks: [mark()],
          syncing: true,
          nextPassAt: 5,
          lastSyncedAt: 4,
          pending: [],
          pendingTotal: 0,
        },
      },
      { space: 't2', connectedBy: { name: 'Bo', you: false }, paused: true, admin: null },
    ]);
    expect(state.spaces.get('t1')?.run?.byId.get('i1')).toEqual(mark());
    expect(state.spaces.get('t2')).toEqual({
      space: 't2',
      connectedBy: { name: 'Bo', you: false },
      paused: true,
      run: null,
    });
  });
});

describe('mirrorsItem', () => {
  it('takes live items, not reached by a link, not archived', () => {
    expect(mirrorsItem(item())).toBe(true);
    expect(mirrorsItem(item({ teamId: 't1' }))).toBe(true);
    expect(mirrorsItem(item({ trashedAt: 5 }))).toBe(false);
    expect(mirrorsItem(item({ sharedVia: 'code' }))).toBe(false);
    expect(mirrorsItem(item({ archivedAt: 5 }))).toBe(false);
  });

  it('puts an item in its team, else in its owner’s My Work', () => {
    expect(spaceOfItem(item())).toBe(MY_WORK);
    expect(spaceOfItem(item({ ownerId: 'user_ada' }))).toBe('my_user_ada');
    expect(spaceOfItem(item({ teamId: 't1' }))).toBe('t1');
  });
});

describe('itemDriveState', () => {
  it('draws nothing for someone in no space with a sync', () => {
    expect(itemDriveState(item(), DRIVE_OFF)).toBeNull();
  });

  it('marks a new item waiting at once, syncing while a pass runs, and notes it as seen', () => {
    expect(itemDriveState(item(), on())).toEqual({
      state: 'waiting',
      seen: {
        id: 'i1',
        app: 'livediagram',
        name: 'Flow',
        change: 'new',
        space: MY_WORK,
        updatedAt: 1_000,
      },
    });
    expect(itemDriveState(item(), on({ syncing: true }))?.state).toBe('syncing');
  });

  it('marks a space’s items only where the person runs a sync that isn’t paused', () => {
    const team = item({ teamId: 't1' });
    // My Work has a sync and the team doesn't.
    expect(itemDriveState(team, on())).toBeNull();
    // An admin of the team; then a member of it, who is told only whose Drive it is.
    expect(itemDriveState(team, stateOf({ space: 't1' }))?.state).toBe('waiting');
    expect(itemDriveState(team, stateOf({ space: 't1', run: null }))).toBeNull();
    for (const reason of ['admin', 'plan', 'admin_left', 'revoked'] as const)
      expect(itemDriveState(item(), on({ reason }, [mark()]))).toBeNull();
    // Someone else's item reached by a link isn't one of the space's.
    expect(itemDriveState(item({ sharedVia: 'code' }), on({}, [mark()]))).toBeNull();
  });

  it('shows the service’s mark, and waiting again once saved past its last upload', () => {
    expect(itemDriveState(item(), on({}, [mark()]))).toEqual({ state: 'synced', seen: null });
    expect(itemDriveState(item({ updatedAt: 1_500 }), on({}, [mark()]))).toMatchObject({
      state: 'waiting',
      seen: { change: 'saved', updatedAt: 1_500 },
    });
    // An older service sends no uploadedAt: its word stands.
    expect(
      itemDriveState(item({ updatedAt: 1_500 }), on({}, [mark({ uploadedAt: undefined })])),
    ).toEqual({ state: 'synced', seen: null });
    expect(itemDriveState(item(), on({}, [mark({ state: 'failed' })]))?.state).toBe('failed');
    expect(itemDriveState(item(), on({}, [mark({ state: 'syncing' })]))?.state).toBe('syncing');
  });

  it('stops waiting for an item a whole pass has read past without marking it', () => {
    const late = on({ lastSyncedAt: 1_000 + DRIVE_UNMARKED_GRACE_MS + 1 });
    expect(itemDriveState(item(), late)).toBeNull();
    const soon = on({ lastSyncedAt: 1_000 + DRIVE_UNMARKED_GRACE_MS });
    expect(itemDriveState(item(), soon)?.state).toBe('waiting');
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

  it('forgets what was seen in a space whose sync is paused, gone or not theirs to run', () => {
    expect(stillSeen(seenItem(), on({ reason: 'admin' }))).toBe(false);
    expect(stillSeen(seenItem(), stateOf({ run: null }))).toBe(false);
    expect(stillSeen(seenItem({ space: 't9' }), on())).toBe(false);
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

  it('adds up every space the person runs, and none they are a member of', () => {
    const a = { id: 'a', app: 'liveplanner', name: 'A', change: 'saved' } as const;
    const b = { id: 'b', app: 'liveplanner', name: 'B', change: 'new' } as const;
    const sync = stateOf(
      { run: { pending: [a], pendingTotal: 1 } },
      { space: 't1', run: { pending: [b], pendingTotal: 3 } },
      { space: 't2', run: null },
    );
    const rows = pendingRows(sync, []);
    expect(rows.map((r) => r.id)).toEqual(['a', 'b']);
    expect(pendingCount(sync, rows)).toBe(4);
  });

  it('drops a seen item the service has caught up with', () => {
    expect(pendingRows(on({}, [mark()]), [seenItem()])).toEqual([]);
  });
});

describe('an item pending in two spaces, or in a paused one', () => {
  const at = (change: 'new' | 'trashed') =>
    ({ id: 'a', app: 'liveplanner', name: 'A', change }) as const;
  const of = (change: 'new' | 'trashed') => ({ pending: [at(change)], pendingTotal: 1 });

  it('is one row and one change while it moves between two, shown as arriving', () => {
    for (const sync of [
      stateOf({ run: of('trashed') }, { space: 't1', run: of('new') }),
      stateOf({ run: of('new') }, { space: 't1', run: of('trashed') }),
    ]) {
      const rows = pendingRows(sync, []);
      expect(rows.map((r) => [r.id, r.change])).toEqual([['a', 'new']]);
      expect(pendingCount(sync, rows)).toBe(1);
    }
  });

  it('isn’t on its way while its space is paused', () => {
    const sync = on({ ...of('new'), reason: 'admin' });
    expect(pendingRows(sync, [])).toEqual([]);
    expect(pendingCount(sync, [])).toBe(0);
  });
});

describe('syncPhase', () => {
  it('says attention for a reconnect, a failing pass or a failed item, before anything else', () => {
    expect(syncPhase(on({ status: 'needs_reconnect', reason: 'revoked' }), 3)).toBe('attention');
    expect(syncPhase(on({ status: 'error' }), 0)).toBe('attention');
    expect(syncPhase(on({}, [mark({ state: 'failed' })]), 0)).toBe('attention');
  });

  it('says syncing while a pass runs, waiting with changes, synced otherwise', () => {
    expect(syncPhase(on({ syncing: true }), 0)).toBe('syncing');
    expect(syncPhase(on(), 2)).toBe('waiting');
    expect(syncPhase(on(), 0)).toBe('synced');
  });

  it('is paused only when an admin paused every sync they run', () => {
    const paused = { space: 't1', run: { reason: 'admin' as const } };
    expect(syncPhase(stateOf(paused), 0)).toBe('paused');
    expect(canSyncNow(stateOf(paused))).toBe(false);
    expect(syncPhase(stateOf({}, paused), 0)).toBe('synced');
    expect(canSyncNow(stateOf({}, paused))).toBe(true);
  });
});

describe('what needs an admin', () => {
  it('names each trouble, and none for a sync that runs or one they only belong to', () => {
    expect(troubleOf(spaceState())).toBeNull();
    expect(troubleOf(spaceState({ run: null }))).toBeNull();
    expect(troubleOf(spaceState({ run: { status: 'needs_reconnect' } }))).toBe('revoked');
    expect(troubleOf(spaceState({ run: { status: 'error' } }))).toBe('error');
    expect(troubleOf(spaceState({ marks: [mark({ state: 'failed' })] }))).toBe('failed');
    expect(troubleOf(spaceState({ run: { reason: 'plan' } }))).toBe('plan');
  });

  it('puts what only an admin can right before what tries again by itself, and an admin’s pause nowhere', () => {
    const sync = stateOf(
      { run: { reason: 'admin' } },
      { space: 't1', run: { status: 'error' } },
      { space: 't2', run: { reason: 'admin_left', status: 'needs_reconnect' } },
      { space: 't3', run: { reason: 'plan' } },
    );
    expect(needsAdmin(sync)).toMatchObject({ space: { space: 't2' }, trouble: 'admin_left' });
    expect(needsAdmin(on({ reason: 'admin' }))).toBeNull();
  });

  it('asks only the person whose grant Google refused to reconnect', () => {
    const revoked = { status: 'needs_reconnect' as const, reason: 'revoked' as const };
    expect(toReconnect(on(revoked))).toBe(MY_WORK);
    expect(
      toReconnect(stateOf({ connectedBy: { name: 'Ann', you: false }, run: revoked })),
    ).toBeNull();
    expect(toReconnect(on({ status: 'needs_reconnect', reason: 'admin_left' }))).toBeNull();
    expect(toReconnect(DRIVE_OFF)).toBeNull();
  });
});

describe('syncTimes', () => {
  it('takes the soonest pass due and the last done, of the syncs that run', () => {
    expect(
      syncTimes(
        stateOf(
          { run: { nextPassAt: 30, lastSyncedAt: 5 } },
          { space: 't1', run: { nextPassAt: 20, lastSyncedAt: 9, syncing: true } },
          { space: 't2', run: { nextPassAt: 1, lastSyncedAt: 99, reason: 'admin' } },
        ),
      ),
    ).toEqual({ syncing: true, nextPassAt: 20, lastSyncedAt: 9 });
    expect(syncTimes(DRIVE_OFF)).toEqual({ syncing: false, nextPassAt: null, lastSyncedAt: null });
  });
});

describe('nextReadIn', () => {
  const fresh = { syncing: 0, idle: 0 };

  it('reads nothing more with no sync, while paused, or all synced', () => {
    expect(nextReadIn(DRIVE_OFF, 1, 0, fresh)).toBeNull();
    expect(nextReadIn(on({ reason: 'revoked', pendingTotal: 1 }), 0, 0, fresh)).toBeNull();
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

  it('waits for the pass of the space that has something waiting', () => {
    const sync = stateOf(
      { run: { nextPassAt: 1_000 } },
      { space: 't1', run: { nextPassAt: 9_000, pendingTotal: 1 } },
    );
    expect(nextReadIn(sync, 0, 0, fresh)).toBe(9_000 + DRIVE_AFTER_PASS_MS);
    // What was just seen may be in either.
    expect(nextReadIn(sync, 1, 0, fresh)).toBe(1_000 + DRIVE_AFTER_PASS_MS);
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
