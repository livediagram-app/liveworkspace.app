// Passes (liveworkspace/docs/specs/005-drive/drive.md "Outbound", "Cadence"): the first copy, renames, moves and
// the bin, deleted folders, purges, batches and back-off, against the fake
// Google and an in-memory index.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DRIVE_FALLBACK_CHECK_MS,
  DRIVE_ITEM_MIN_WRITE_INTERVAL_MS,
  DRIVE_PASS_MAX_WRITES,
} from '@liveworkspace/drive';
import { ROOM_ALARM_FLOOR_MS } from '@liveworkspace/api-kit/room-alarm';
import {
  FOLDER,
  GOOGLE_USER,
  harness,
  KEY,
  ORIGIN,
  PERSON,
  SPACE,
  type Harness,
} from '../test-support';
import { nextPassAt } from './pass';

let h: Harness;

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  h = harness();
});

afterEach(() => vi.restoreAllMocks());

/** What the Explorer reads as the space's admin. */
const marks = async () => (await h.mirror.sync(KEY, PERSON, true))!.admin!;

async function connected() {
  expect(await h.connect()).toEqual({ outcome: 'connected' });
  await h.runDue();
}

describe('the first mirror', () => {
  it('makes the root, the folder tree and every item, in matching folders', async () => {
    const work = h.index.addFolder('Work');
    const plans = h.index.addFolder('Plans', work.id);
    const a = h.index.addItem({ name: 'Flow', folderId: work.id });
    const b = h.index.addItem({ name: 'Roadmap', app: 'liveplanner', folderId: plans.id });
    const c = h.index.addItem({ name: 'Loose', app: 'livedesign' });
    await connected();

    const root = h.files().find((f) => f.appProperties.lwTeamRoot === SPACE)!;
    expect(root.name).toBe(FOLDER);
    expect(h.folderFileOf(work.id)!.parents).toEqual([root.id]);
    expect(h.folderFileOf(plans.id)!.parents).toEqual([h.folderFileOf(work.id)!.id]);
    const fa = h.fileOf(a.id)!;
    expect(fa.name).toBe('Flow.livediagram');
    expect(fa.mimeType).toBe('application/vnd.livediagram+json');
    expect(fa.parents).toEqual([h.folderFileOf(work.id)!.id]);
    expect(fa.appProperties).toEqual({
      lwItemId: a.id,
      lwApp: 'livediagram',
      lwOrigin: ORIGIN,
      lwTeam: SPACE,
    });
    expect(fa.thumbnail).not.toBeNull();
    expect(h.fileOf(b.id)!.name).toBe('Roadmap.liveplanner');
    expect(h.fileOf(b.id)!.parents).toEqual([h.folderFileOf(plans.id)!.id]);
    expect(h.fileOf(c.id)!.parents).toEqual([root.id]);
    expect(h.folderFileOf(work.id)!.appProperties).toEqual({
      lwFolderId: work.id,
      lwOrigin: ORIGIN,
      lwTeam: SPACE,
    });
    // The index signals the space from here on.
    expect(h.index.flags.get(SPACE)).toBe(true);
    const summary = await h.mirror.summary(KEY, PERSON, true);
    expect(summary).toMatchObject({
      connected: true,
      status: 'ok',
      items: 3,
      syncing: false,
      progress: null,
    });
  });

  it('writes a livehuddle Space as its .livehuddle file, beside the other apps in the one folder tree', async () => {
    const work = h.index.addFolder('Work');
    const space = h.index.addItem({ name: 'Stand-up', app: 'livehuddle', folderId: work.id });
    await connected();

    const file = h.fileOf(space.id)!;
    expect(file.name).toBe('Stand-up.livehuddle');
    expect(file.mimeType).toBe('application/vnd.livehuddle+json');
    expect(file.parents).toEqual([h.folderFileOf(work.id)!.id]);
    expect(file.appProperties).toEqual({
      lwItemId: space.id,
      lwApp: 'livehuddle',
      lwOrigin: ORIGIN,
      lwTeam: SPACE,
    });
    expect((await marks()).marks.find((m) => m.id === space.id)!.state).toBe('synced');
  });

  it('writes in batches, with progress, and finishes in the next alarms', async () => {
    const total = DRIVE_PASS_MAX_WRITES + 5;
    for (let i = 0; i < total; i++) h.index.addItem({ name: `Item ${i}` });
    await h.connect();
    // The alarm fires (and is cleared, as the runtime clears it).
    h.alarm.at = null;
    await h.mirror.alarm();
    expect(h.files().filter((f) => f.appProperties.lwItemId)).toHaveLength(DRIVE_PASS_MAX_WRITES);
    expect(await h.mirror.summary(KEY, PERSON, true)).toMatchObject({
      syncing: true,
      progress: { done: DRIVE_PASS_MAX_WRITES, total },
    });
    expect(h.alarm.at).toBe(h.clock.now() + 1000);
    await h.runDue();
    expect(h.files().filter((f) => f.appProperties.lwItemId)).toHaveLength(total);
    expect(await h.mirror.summary(KEY, PERSON, true)).toMatchObject({
      syncing: false,
      progress: null,
    });
  });

  it('finds the root again on a reconnect, and adopts the files it made rather than making second ones', async () => {
    const a = h.index.addItem({ name: 'Flow' });
    await connected();
    const fileId = h.fileOf(a.id)!.id;
    await h.mirror.disconnect(KEY, PERSON);
    await connected();
    expect(
      h
        .files()
        .filter((f) => f.appProperties.lwItemId === a.id)
        .map((f) => f.id),
    ).toEqual([fileId]);
    expect(h.files().filter((f) => f.appProperties.lwTeamRoot)).toHaveLength(1);
  });
});

describe('the root', () => {
  it('is never a folder someone else owns, tagged as the space’s and shared with the admin', async () => {
    const theirs = h.google.otherUserFile({
      owner: 'mallory-google',
      name: 'liveworkspace (development)',
      mimeType: 'application/vnd.google-apps.folder',
      content: '',
      appProperties: { lwTeamRoot: SPACE, lwOrigin: ORIGIN },
      shareWith: GOOGLE_USER,
    });
    // Opened once with the app (the Picker, or Open with), so drive.file lists it.
    h.google.grantAccess(GOOGLE_USER, theirs);
    const a = h.index.addItem({ name: 'Flow' });
    await connected();
    const root = h.store.connection()!.rootId;
    expect(root).not.toBe(theirs);
    expect(h.fileOf(a.id)!.parents).toEqual([root]);
  });
});

describe('outbound', () => {
  it('follows renames, moves, the Trash and a restore', async () => {
    const folder = h.index.addFolder('Work');
    const a = h.index.addItem({ name: 'Flow' });
    await connected();
    h.clock.advance(1000);
    h.index.edit(a.id, { name: 'Flow 2', folderId: folder.id });
    await h.pass();
    expect(h.fileOf(a.id)).toMatchObject({
      name: 'Flow 2.livediagram',
      parents: [h.folderFileOf(folder.id)!.id],
    });
    h.index.edit(a.id, { trashedAt: h.clock.now() });
    await h.pass();
    expect(h.fileOf(a.id)!.trashed).toBe(true);
    h.index.edit(a.id, { trashedAt: null });
    await h.pass();
    expect(h.fileOf(a.id)!.trashed).toBe(false);
  });

  it('rewrites contents at most once per interval, the later edit when it ends', async () => {
    const a = h.index.addItem({ name: 'Flow' });
    await connected();
    h.doors.exports = [];
    h.clock.advance(1000);
    h.index.edit(a.id, {});
    await h.pass();
    expect(h.doors.exports).toEqual([]);
    // Waiting for the interval, and scheduled for when it ends.
    expect((await marks()).marks.find((m) => m.id === a.id)!.state).toBe('waiting');
    expect(h.alarm.at).toBeLessThanOrEqual(h.clock.now() + DRIVE_ITEM_MIN_WRITE_INTERVAL_MS);
    h.clock.advance(DRIVE_ITEM_MIN_WRITE_INTERVAL_MS);
    await h.runDue();
    expect(h.doors.exports).toEqual([a.id]);
    expect((await marks()).marks.find((m) => m.id === a.id)!.state).toBe('synced');
  });

  it('bins a purged item’s file, never deleting it', async () => {
    const a = h.index.addItem({ name: 'Flow' });
    await connected();
    h.index.items.delete(a.id);
    // Deleted straight from the live list, it leaves no trace a read of what changed can see: the index's signal
    // names it, and the pass after reads it on its own.
    await h.mirror.signal(KEY, { itemIds: [a.id] });
    await h.pass();
    const file = h.fileOf(a.id)!;
    expect(file.trashed).toBe(true);
    expect(h.google.requests.some((r) => r.method === 'DELETE')).toBe(false);
  });

  it('bins the Drive folder of a folder deleted here, after its contents move up', async () => {
    const folder = h.index.addFolder('Work');
    const a = h.index.addItem({ name: 'Flow', folderId: folder.id });
    await connected();
    const folderFile = h.folderFileOf(folder.id)!.id;
    h.index.deleteFolderHere(folder.id);
    await h.pass();
    expect(h.google.get(folderFile)!.trashed).toBe(true);
    const root = h.files().find((f) => f.appProperties.lwTeamRoot)!;
    expect(h.fileOf(a.id)).toMatchObject({ trashed: false, parents: [root.id] });
    // Nothing brings it back on the next pass.
    await h.pass();
    expect(h.index.folders.has(folder.id)).toBe(false);
  });

  it('skips an item its app no longer has, and marks a failed write', async () => {
    const a = h.index.addItem({ name: 'Gone' });
    h.doors.missing.add(a.id);
    const b = h.index.addItem({ name: 'Broken' });
    h.google.fail({ status: 500, match: (r) => r.path.startsWith('/upload') });
    await connected();
    expect(h.fileOf(a.id)).toBeUndefined();
    const shown = (await marks()).marks;
    expect(shown.filter((m) => m.state === 'failed').map((m) => m.id)).toHaveLength(1);
    await h.pass();
    expect(h.fileOf(b.id)).toBeDefined();
    expect((await marks()).marks.find((m) => m.id === b.id)!.state).toBe('synced');
  });
});

describe('cadence', () => {
  // liveworkspace/docs/specs/002-architecture/architecture.md "A Durable Object's alarm".
  it('sets a pass already due a second from now, never at once', async () => {
    await connected();
    const connection = h.store.connection()!;
    const now = h.clock.now();
    const done = { kind: 'done', more: false, nextDueAt: now - 60_000 } as const;
    expect(nextPassAt(connection, done, now)).toBe(now + ROOM_ALARM_FLOOR_MS);
    expect(nextPassAt(connection, { kind: 'failed', retryAt: now }, now)).toBe(
      now + ROOM_ALARM_FLOOR_MS,
    );
  });

  it('debounces signals into one pass, and keeps the fallback check', async () => {
    h.index.addItem({ name: 'Flow' });
    await connected();
    const fallback = h.alarm.at!;
    expect(fallback).toBeLessThanOrEqual(h.clock.now() + DRIVE_FALLBACK_CHECK_MS);
    await h.mirror.signal(KEY);
    const first = h.alarm.at!;
    expect(first).toBe(h.clock.now() + 30_000);
    h.clock.advance(10_000);
    await h.mirror.signal(KEY);
    expect(h.alarm.at).toBe(first);
  });

  it('turns Needs reconnecting on a refused grant, and stops scheduling', async () => {
    h.index.addItem({ name: 'Flow' });
    await connected();
    h.google.revokeGrant(GOOGLE_USER);
    h.clock.advance(2 * 3600_000);
    await h.pass();
    expect(await h.mirror.summary(KEY, PERSON, true)).toMatchObject({
      status: 'needs_reconnect',
      syncing: false,
    });
    expect(h.alarm.at).toBeNull();
    await h.mirror.signal(KEY);
    expect(h.alarm.at).toBeNull();
    // A new consent by the same account brings it back.
    expect(await h.connect()).toEqual({ outcome: 'connected' });
    expect(await h.mirror.summary(KEY, PERSON, true)).toMatchObject({ status: 'ok' });
  });

  it('backs off on a rate limit', async () => {
    h.index.addItem({ name: 'Flow' });
    await h.connect();
    h.google.fail({
      status: 429,
      reason: 'rateLimitExceeded',
      match: (r) => r.path.startsWith('/upload'),
    });
    await h.runDue();
    expect(await h.mirror.summary(KEY, PERSON, true)).toMatchObject({ status: 'error' });
    expect(h.alarm.at).toBe(h.clock.now() + 2 * DRIVE_ITEM_MIN_WRITE_INTERVAL_MS);
  });
});
