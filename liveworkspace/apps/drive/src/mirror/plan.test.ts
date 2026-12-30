// My Work's plan (liveworkspace/docs/specs/005-drive/drive.md "Pro"): a mirror on Free pauses with Drive left exactly
// as it is, says why, and catches up by itself once on Pro; an unreadable tier changes nothing. Against the fake Google
// and an in-memory index.
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GOOGLE_USER, harness, nodeSql, PERSON, type Harness } from '../test-support';
import { MirrorStore } from './store';

const FALLBACK_MS = 30 * 60 * 1000;

let h: Harness;

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  h = harness();
});

afterEach(() => vi.restoreAllMocks());

const summary = (included: boolean | null) => h.mirror.connectionSummary(PERSON, included);
const drive = () =>
  h.files().map((f) => ({ id: f.id, name: f.name, parents: f.parents, trashed: f.trashed }));

async function connected() {
  expect(await h.connect()).toEqual({ outcome: 'connected' });
  await h.runDue();
}

/** The index's signal, and the pass it brings. */
async function signalled(itemIds?: string[]) {
  await h.mirror.signal(PERSON, itemIds ? { itemIds } : {});
  h.clock.advance(60 * 1000);
  await h.runDue();
}

describe('My Work on Free', () => {
  it('pauses one already syncing before touching Google, and keeps the connection and every file', async () => {
    const a = h.index.addItem({ name: 'A' });
    const b = h.index.addItem({ name: 'B' });
    await connected();
    const rows = h.store.rows();
    h.index.included.set(PERSON, false);
    h.index.edit(a.id, { name: 'A2' });
    h.index.edit(b.id, { trashedAt: h.clock.now() });
    h.index.addItem({ name: 'C' });
    // And a change made in Drive, which is not read back either.
    h.google.userRename(h.fileOf(a.id)!.id, 'Renamed in Drive.livediagram');
    const before = drive();
    expect(before).toHaveLength(3);
    const googleBefore = h.google.requests.length;
    const writesBefore = h.index.writes.length;
    await signalled([b.id]);
    expect(h.google.requests.length).toBe(googleBefore);
    expect(drive()).toEqual(before);
    expect(h.index.writes.length).toBe(writesBefore);
    expect(h.index.items.get(a.id)!.name).toBe('A2');
    const connection = h.store.connection()!;
    expect(connection).toMatchObject({ status: 'ok', syncing: false, pausedReason: 'plan' });
    expect(connection.rootId).not.toBeNull();
    expect(connection.sealedRefresh.startsWith('v1.')).toBe(true);
    expect(h.store.rows()).toEqual(rows);
    expect(h.index.mirrored.has(PERSON)).toBe(true);
    expect(summary(false)).toMatchObject({
      connected: true,
      included: false,
      reason: 'plan',
      status: 'ok',
      items: 2,
    });
    // Asked again at the fallback interval, and still nothing done.
    expect(h.alarm.at).toBe(h.clock.now() + FALLBACK_MS);
    h.clock.advance(FALLBACK_MS);
    await h.runDue();
    expect(h.google.requests.length).toBe(googleBefore);
    expect(h.alarm.at).toBe(h.clock.now() + FALLBACK_MS);
  });

  it('resumes by itself on Pro and writes every change made while paused', async () => {
    const a = h.index.addItem({ name: 'A' });
    const b = h.index.addItem({ name: 'B' });
    await connected();
    h.index.included.set(PERSON, false);
    await signalled();
    h.index.edit(a.id, { name: 'A2' });
    h.index.edit(b.id, { trashedAt: h.clock.now() });
    const c = h.index.addItem({ name: 'C' });
    await signalled();
    expect(h.fileOf(c.id)).toBeUndefined();
    h.index.included.set(PERSON, true);
    h.clock.advance(FALLBACK_MS);
    await h.runDue();
    expect(h.store.connection()!.pausedReason).toBeNull();
    expect(h.fileOf(a.id)!.name).toBe('A2.livediagram');
    expect(h.fileOf(b.id)!.trashed).toBe(true);
    expect(h.fileOf(c.id)!.name).toBe('C.livediagram');
    expect(summary(true)).toMatchObject({ included: true, reason: null, status: 'ok' });
  });

  it('resumes at once on Check now', async () => {
    const a = h.index.addItem({ name: 'A' });
    await connected();
    h.index.included.set(PERSON, false);
    h.index.edit(a.id, { name: 'A2' });
    await signalled();
    h.index.included.set(PERSON, true);
    await h.mirror.check(PERSON);
    await h.runDue();
    expect(h.fileOf(a.id)!.name).toBe('A2.livediagram');
  });

  it('refuses to adopt a folder, which writes to Drive, and disconnects as ever', async () => {
    await connected();
    h.index.included.set(PERSON, false);
    const googleBefore = h.google.requests.length;
    expect(await h.mirror.adopt(PERSON, 'folder_x', null)).toEqual({ refused: 'needs_pro' });
    await signalled();
    h.index.included.set(PERSON, null);
    expect(await h.mirror.adopt(PERSON, 'folder_x', null)).toEqual({ refused: 'plan_unavailable' });
    expect(h.google.requests.length).toBe(googleBefore);
    expect(await h.mirror.disconnect(PERSON)).toBe(true);
    expect(h.store.connection()).toBeNull();
  });
});

describe('a tier that can’t be learnt', () => {
  it('leaves a running mirror running and a paused one paused', async () => {
    const a = h.index.addItem({ name: 'A' });
    await connected();
    h.index.included.set(PERSON, null);
    h.index.edit(a.id, { name: 'A2' });
    await signalled();
    expect(h.fileOf(a.id)!.name).toBe('A2.livediagram');
    expect(summary(null)).toMatchObject({ included: true, reason: null });
    h.index.included.set(PERSON, false);
    h.index.edit(a.id, { name: 'A3' });
    await signalled();
    h.index.included.set(PERSON, null);
    h.clock.advance(FALLBACK_MS);
    await h.runDue();
    expect(h.store.connection()).toMatchObject({ pausedReason: 'plan', status: 'ok' });
    expect(h.fileOf(a.id)!.name).toBe('A2.livediagram');
    expect(summary(null)).toMatchObject({ connected: true, included: false, reason: 'plan' });
  });
});

describe('what Cloud Sync reads', () => {
  it('says whether My Work has it before anyone connects, and a downgrade before any pass', async () => {
    expect(summary(false)).toEqual({ connected: false, included: false });
    expect(summary(true)).toEqual({ connected: false, included: true });
    expect(summary(null)).toEqual({ connected: false, included: true });
    await connected();
    expect(summary(false)).toMatchObject({ connected: true, included: false, reason: 'plan' });
  });

  it('lets a grant that needs reconnecting win over the plan', async () => {
    await connected();
    h.store.updateConnection({ status: 'needs_reconnect' });
    expect(summary(false)).toMatchObject({
      status: 'needs_reconnect',
      included: false,
      reason: null,
    });
  });
});

describe('an object made before the pause had a column', () => {
  it('gains it, keeping its connection', async () => {
    const db = new DatabaseSync(':memory:');
    const first = new MirrorStore(nodeSql(db));
    first.createConnection({
      personId: PERSON,
      sealedRefresh: 'v1.a.b',
      googleAccount: GOOGLE_USER,
      connectedAt: 5,
    });
    db.exec('ALTER TABLE drive_connection DROP COLUMN paused_reason');
    const store = new MirrorStore(nodeSql(db));
    expect(store.connection()).toMatchObject({ connectedAt: 5, pausedReason: null });
    store.updateConnection({ pausedReason: 'plan' });
    expect(new MirrorStore(nodeSql(db)).connection()!.pausedReason).toBe('plan');
  });
});
