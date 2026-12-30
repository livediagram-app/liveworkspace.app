// A My Work sync made before syncs belonged to spaces becomes its space's (liveworkspace/docs/specs/005-drive/drive.md
// "Moving a My Work sync"): the same Google folder and file ids, nothing made, uploaded, binned or deleted for it, nobody
// reconnecting; safe to repeat, whole or not at all, its pauses kept; and undone by the same relabelling.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { importDriveKey, openRefreshToken, sealRefreshToken } from '@liveworkspace/drive/server';
import {
  FOLDER,
  GOOGLE_USER,
  harness,
  KEY,
  ORIGIN,
  PERSON,
  REDIRECT_URI,
  SPACE,
  TOKEN_KEY,
  type Harness,
} from '../test-support';
import { relabel } from './move';

let h: Harness;
let a: { id: string };
let b: { id: string };
let folder: { id: string };

const sealedTo = async (key: string) =>
  openRefreshToken((await importDriveKey(TOKEN_KEY))!, key, h.store.connection()!.sealedRefresh);

const filesNow = () =>
  h
    .files()
    .map((f) => ({
      id: f.id,
      name: f.name,
      parents: f.parents,
      trashed: f.trashed,
      md5: f.content,
    }))
    .sort((x, y) => x.id.localeCompare(y.id));

const writesSince = (from: number) =>
  h.google.requests.slice(from).filter((r) => r.method !== 'GET' && r.path !== '/token');

beforeEach(async () => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  h = harness();
  folder = h.index.addFolder('Work');
  a = h.index.addItem({ name: 'A', folderId: folder.id });
  b = h.index.addItem({ name: 'B' });
  expect(await h.connect()).toEqual({ outcome: 'connected' });
  await h.runDue();
  h.clock.advance(60_000);
});

afterEach(() => vi.restoreAllMocks());

describe('moving a My Work sync to its space', () => {
  it('carries on in the same folder with the same files: nothing written to Drive for it, and no one reconnects', async () => {
    const root = h.store.connection()!.rootId;
    const before = filesNow();
    await h.asEarlier();
    expect(h.store.connection()!.key).toBe(PERSON);
    expect(await sealedTo(PERSON)).not.toBeNull();
    const from = h.google.requests.length;
    await h.pass();
    expect(writesSince(from)).toEqual([]);
    expect(filesNow()).toEqual(before);
    // It is the space's now: the key, the seal, who connected it, the folder's name and the index's flag.
    const connection = h.store.connection()!;
    expect(connection).toMatchObject({ key: KEY, rootId: root, status: 'ok' });
    expect(await sealedTo(KEY)).not.toBeNull();
    expect(await sealedTo(PERSON)).toBeNull();
    expect(h.store.team()).toEqual({
      teamId: SPACE,
      connectedBy: PERSON,
      connectedByName: 'Ada Lovelace',
      folderName: FOLDER,
      pausedReason: null,
    });
    expect(h.index.flags.get(SPACE)).toBe(true);
    expect(h.index.audit.map((x) => x.change)).toEqual(['noted']);
    // And it still syncs: a rename and a new item, in the same folder.
    h.index.edit(b.id, { name: 'B2' });
    const c = h.index.addItem({ name: 'C' });
    await h.pass();
    expect(h.fileOf(b.id)).toMatchObject({ name: 'B2.livediagram', parents: [root] });
    expect(h.fileOf(c.id)!.parents).toEqual([root]);
    expect(h.files().filter((f) => f.appProperties.lwItemId)).toHaveLength(3);
  });

  it('moves on whatever wakes it first: a signal, the card, the marks, Open with, or the alarm', async () => {
    const wakes: (() => Promise<unknown>)[] = [
      () => h.mirror.signal(KEY),
      () => h.mirror.check(KEY),
      () => h.mirror.summary(KEY, PERSON, true),
      () => h.mirror.memberSummary(KEY, PERSON, true),
      () => h.mirror.sync(KEY, PERSON, true),
      () => h.mirror.takenBy(KEY, PERSON),
      () => h.mirror.open(KEY, PERSON, { fileId: h.fileOf(a.id)!.id }),
      () => h.mirror.pause(KEY, PERSON, false),
      () => h.mirror.alarm(),
    ];
    for (const wake of wakes) {
      await h.asEarlier();
      await wake();
      expect(h.store.connection()!.key, String(wake)).toBe(KEY);
      expect(h.store.team()!.connectedBy).toBe(PERSON);
      expect(await sealedTo(KEY)).not.toBeNull();
    }
  });

  it('is done once by calls that land together, and changes nothing done again', async () => {
    await h.asEarlier();
    await Promise.all([
      h.mirror.signal(KEY),
      h.mirror.summary(KEY, PERSON, true),
      h.mirror.alarm(),
    ]);
    expect(h.index.audit.map((x) => x.change)).toEqual(['noted']);
    const { sealedRefresh } = h.store.connection()!;
    h.wake();
    await h.pass();
    expect(h.store.connection()!.sealedRefresh).toBe(sealedRefresh);
    expect(h.store.rows()).toHaveLength(3);
  });

  it('leaves everything as it was when cut short, runs no pass, and finishes on the next wake', async () => {
    await h.asEarlier();
    const access = h.index.spaceAccess.bind(h.index);
    h.index.spaceAccess = async () => {
      throw new Error('cut short');
    };
    const from = h.google.requests.length;
    h.alarm.at = h.clock.now();
    await h.runDue(1);
    expect(h.store.connection()!.key).toBe(PERSON);
    expect(await sealedTo(PERSON)).not.toBeNull();
    expect(h.store.team()).toBeNull();
    expect(h.google.requests.length).toBe(from);
    expect(h.alarm.at).toBeGreaterThan(h.clock.now());
    h.index.spaceAccess = access;
    h.wake();
    h.clock.advance(60_000);
    await h.runDue();
    expect(h.store.connection()!.key).toBe(KEY);
    expect(h.fileOf(a.id)!.trashed).toBe(false);
  });

  it('sets the space’s flag later when the index was down', async () => {
    await h.asEarlier();
    h.index.flagsDown = true;
    await h.mirror.signal(KEY);
    expect(h.store.connection()!.key).toBe(KEY);
    h.index.flagsDown = false;
    await h.pass();
    expect(h.index.flags.get(SPACE)).toBe(true);
  });

  it('keeps a pause for the plan, and one that needs reconnecting', async () => {
    h.index.included.set(SPACE, false);
    await h.asEarlier({ paused_reason: 'plan' });
    expect(await h.mirror.summary(KEY, PERSON, false)).toMatchObject({
      reason: 'plan',
      status: 'ok',
    });
    expect(h.store.team()!.pausedReason).toBe('plan');
    const from = h.google.requests.length;
    await h.pass();
    expect(h.google.requests.length).toBe(from);
    h.index.included.set(SPACE, true);
    await h.asEarlier({ status: 'needs_reconnect' });
    expect(await h.mirror.summary(KEY, PERSON, true)).toMatchObject({
      status: 'needs_reconnect',
      reason: 'revoked',
      connectedBy: { you: true },
    });
    // Reconnecting keeps the folder and the files.
    const root = h.store.connection()!.rootId;
    expect(await h.connect()).toEqual({ outcome: 'connected' });
    await h.runDue();
    expect(h.store.connection()).toMatchObject({ rootId: root, status: 'ok' });
    expect(h.files().filter((f) => f.appProperties.lwItemId)).toHaveLength(2);
  });

  it('says it needs reconnecting when the key can no longer open the token, losing nothing', async () => {
    await h.asEarlier({ sealed_refresh: 'v1.bad.bad' });
    await h.pass();
    expect(h.store.connection()).toMatchObject({ key: KEY, status: 'needs_reconnect' });
    expect(h.store.team()!.pausedReason).toBe('revoked');
    expect(h.store.rows()).toHaveLength(3);
  });

  it('clears what two-way sync left: its push channel, a switch nobody confirmed, a file put out of sight', async () => {
    h.google.channels.set('chan-1', {
      id: 'chan-1',
      type: 'web_hook',
      address: `${ORIGIN}/api/drive/push`,
      token: 't',
      expiration: '0',
      resourceId: 'res-1',
      user: GOOGLE_USER,
    });
    // Moved in Drive into a folder liveworkspace can't see, which the old sync left there with a notice.
    const hidden = h.google.userCreateFolder(GOOGLE_USER, 'Hidden');
    h.google.userMove(h.fileOf(b.id)!.id, hidden);
    const pending = await sealRefreshToken((await importDriveKey(TOKEN_KEY))!, PERSON, 'other');
    await h.asEarlier({
      channel_id: 'chan-1',
      channel_resource: 'res-1',
      pending_sealed: pending,
      pending_account: 'other-google',
    });
    const root = h.store.connection()!.rootId;
    await h.pass();
    expect(h.google.channels.size).toBe(0);
    // The unanswered switch's token is forgotten, never revoked: that Google account may carry another space's sync,
    // and a revoke ends them all.
    expect(h.google.requests.filter((r) => r.path === '/revoke')).toEqual([]);
    expect(h.store.takeLeftovers()).toBeNull();
    expect(h.fileOf(b.id)!.parents).toEqual([root]);
    expect(h.index.items.get(b.id)!.folderId).toBeNull();
    // Once: the next pass finds nothing to clear.
    const from = h.google.requests.length;
    await h.pass();
    expect(writesSince(from)).toEqual([]);
  });

  it('goes on past a channel Google no longer knows', async () => {
    await h.asEarlier({ channel_id: 'gone', channel_resource: 'gone' });
    await h.pass();
    expect(h.store.connection()!.status).toBe('ok');
  });

  it('is found again by a later connect of the same person’s, by the tag it always had, with no second copy', async () => {
    await h.asEarlier();
    await h.pass();
    const root = h.store.connection()!.rootId;
    const before = filesNow().map((f) => f.id);
    await h.mirror.disconnect(KEY, PERSON);
    expect(await h.connect()).toEqual({ outcome: 'connected' });
    await h.runDue();
    expect(h.store.connection()!.rootId).toBe(root);
    expect(filesNow().map((f) => f.id)).toEqual(before);
  });

  it('is never taken by another admin of that My Work, whose own earlier folder is not its either', async () => {
    await h.asEarlier();
    await h.pass();
    const root = h.store.connection()!.rootId;
    await h.mirror.disconnect(KEY, PERSON);
    h.index.admins.get(SPACE)!.add('user_bo');
    // The same Google account, connected by someone else: a folder that names no space is not this one's.
    const bo = { id: 'user_bo', name: 'Bo' };
    await h.mirror.connect(KEY, bo, h.google.consent(GOOGLE_USER), REDIRECT_URI, FOLDER);
    await h.runDue();
    expect(h.store.connection()!.rootId).not.toBe(root);
  });

  it('logs the move by ids alone, never a token', async () => {
    const info = vi.mocked(console.info);
    await h.asEarlier();
    info.mockClear();
    await h.mirror.signal(KEY);
    const root = h.store.connection()!.rootId;
    expect(info).toHaveBeenCalledWith('drive: moved-to-space', { space: SPACE, items: 3, root });
    const lines = JSON.stringify([...info.mock.calls, ...vi.mocked(console.warn).mock.calls]);
    expect(lines).not.toMatch(/refresh|ya29|v1\./);
  });
});

describe('undoing it', () => {
  it('is the same relabelling the other way: the account’s own token again, over the same rows', async () => {
    await h.asEarlier();
    const token = await sealedTo(PERSON);
    await h.mirror.signal(KEY);
    const back = await relabel(TOKEN_KEY, h.store.connection()!.sealedRefresh, KEY, PERSON);
    expect(await openRefreshToken((await importDriveKey(TOKEN_KEY))!, PERSON, back!)).toBe(token);
    // Sealed to one, it never opens as another's.
    expect(await relabel(TOKEN_KEY, back!, KEY, PERSON)).toBeNull();
    expect(await relabel('short', back!, PERSON, KEY)).toBeNull();
  });
});
