// My Work's sync outside its passes, a space's like any other (liveworkspace/docs/specs/005-drive/drive.md "Connecting",
// "The Explorer shows each item's sync", "Pausing", "Open with"): consent, the marks, Check now, an admin's pause, and what
// Open with does with a file.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DRIVE_IMPORT_MAX_BYTES } from '@liveworkspace/drive';
import { IMPORT_MAX_BYTES } from '@liveworkspace/index-app';
import {
  envelopeOf,
  FOLDER,
  GOOGLE_USER,
  harness,
  KEY,
  PERSON,
  REDIRECT_URI,
  SPACE,
  type Harness,
} from '../test-support';

let h: Harness;

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  h = harness();
});

afterEach(() => vi.restoreAllMocks());

async function connected() {
  expect(await h.connect()).toEqual({ outcome: 'connected' });
  await h.runDue();
}

/** What the Explorer reads as the space's admin. */
const marks = async () => (await h.mirror.sync(KEY, PERSON, true))!.admin!;

describe('connecting', () => {
  it('stores the grant sealed, sets the space’s flag, opens no channel and schedules the first pass now', async () => {
    expect(await h.connect()).toEqual({ outcome: 'connected' });
    expect(h.index.flags.get(SPACE)).toBe(true);
    expect(h.google.channels.size).toBe(0);
    expect(h.alarm.at).toBe(h.clock.now());
    const sealed = h.store.connection()!.sealedRefresh;
    expect(sealed.startsWith('v1.')).toBe(true);
    expect(sealed).not.toContain('refresh');
  });

  it('refuses a consent without a refresh token when nothing is stored', async () => {
    h.google.omitRefreshToken = true;
    expect(await h.connect()).toEqual({ outcome: 'no_refresh_token' });
    expect(h.store.connection()).toBeNull();
  });

  it('answers google_failed for a code Google refuses', async () => {
    expect(
      await h.mirror.connect(KEY, { id: PERSON, name: 'Ada' }, 'bogus', REDIRECT_URI, FOLDER),
    ).toEqual({
      outcome: 'google_failed',
    });
  });
});

describe('Check now', () => {
  it('runs a pass now, writing every changed item, unless one finished in the last 30 s', async () => {
    await connected();
    h.alarm.at = null;
    await h.mirror.check(KEY);
    expect(h.alarm.at).toBeNull();
    h.clock.advance(31_000);
    await h.mirror.check(KEY);
    expect(h.alarm.at).toBe(h.clock.now());
    expect(h.store.connection()!.flushNext).toBe(true);
  });

  it('refuses a space not connected', async () => {
    expect(await h.mirror.check(KEY)).toEqual({ refused: 'not_connected' });
  });
});

describe('marks', () => {
  it('says synced, waiting and failed from the rows alone, and nothing for a space not connected', async () => {
    expect(await h.mirror.sync(KEY, PERSON, true)).toBeNull();
    const a = h.index.addItem({ name: 'A' });
    const folder = h.index.addFolder('F');
    await connected();
    expect((await marks()).marks).toEqual(
      expect.arrayContaining([
        {
          id: a.id,
          kind: 'item',
          state: 'synced',
          uploadedAt: h.index.items.get(a.id)!.updatedAt,
        },
        { id: folder.id, kind: 'folder', state: 'synced' },
      ]),
    );
    const settled = await marks();
    expect(settled).toMatchObject({ syncing: false, pending: [], pendingTotal: 0 });
    expect(settled.lastSyncedAt).not.toBeNull();
    h.clock.advance(1000);
    h.index.edit(a.id, {});
    await h.pass();
    const behind = await marks();
    expect(behind.marks.find((m) => m.id === a.id)!.state).toBe('waiting');
    // Saved inside the write interval: the next pass writes it, and the answer says when that is due.
    expect(behind.pending).toEqual([{ id: a.id, app: a.app, name: 'A', change: 'saved' }]);
    expect(behind.nextPassAt).toBe(h.alarm.at);
  });

  it('says whose Drive it is to a member, and nothing of what is in it', async () => {
    h.index.addItem({ name: 'A' });
    await connected();
    expect(await h.mirror.sync(KEY, 'user_bo', false)).toEqual({
      space: SPACE,
      connectedBy: { name: 'Ada Lovelace', you: false },
      paused: false,
      admin: null,
    });
  });

  it('lists what the next pass will write: new, renamed, moved and trashed', async () => {
    const a = h.index.addItem({ name: 'A' });
    const b = h.index.addItem({ name: 'B' });
    const c = h.index.addItem({ name: 'C' });
    const folder = h.index.addFolder('F');
    await connected();
    // The kept picture says what the index holds; the rows what Drive was last written with.
    const rows = new Map(h.store.rows().map((r) => [r.id, r]));
    h.store.putRow({ ...rows.get(a.id)!, localName: 'Old' });
    h.store.putRow({ ...rows.get(b.id)!, parentId: rows.get(folder.id)!.driveFileId });
    const kept = h.store.keptPicture();
    const items = [...kept.items.values()].filter((i) => i.id !== c.id);
    items.push({ ...kept.items.get(a.id)!, id: 'fresh', name: 'Fresh' });
    const trash = [{ id: c.id, app: c.app, name: 'C', trashedAt: 1 }];
    h.store.keepPicture({ items, trash }, h.store.pictureState()!);
    const answer = await marks();
    expect(new Map(answer.pending!.map((p) => [p.id, p.change]))).toEqual(
      new Map([
        [a.id, 'renamed'],
        [b.id, 'moved'],
        [c.id, 'trashed'],
        ['fresh', 'new'],
      ]),
    );
    // The new one carries a mark already, before its first write.
    expect(answer.marks.find((m) => m.id === 'fresh')).toEqual({
      id: 'fresh',
      kind: 'item',
      state: 'waiting',
      uploadedAt: null,
    });
  });
});

describe('an admin’s pause', () => {
  it('sends nothing until it is resumed, then catches up every change, and logs both', async () => {
    const a = h.index.addItem({ name: 'A' });
    await connected();
    expect(await h.mirror.pause(KEY, 'user_bo', true)).toBe(true);
    expect(h.alarm.at).toBeNull();
    expect(await h.mirror.summary(KEY, PERSON, true)).toMatchObject({
      connected: true,
      status: 'ok',
      reason: 'admin',
    });
    expect(await h.mirror.memberSummary(KEY, 'user_cy', true)).toEqual({
      view: 'member',
      connected: true,
      paused: true,
      connectedBy: { name: 'Ada Lovelace', you: false },
    });
    // No signal, check or stray alarm starts it.
    h.index.edit(a.id, { name: 'A2' });
    const b = h.index.addItem({ name: 'B' });
    const before = h.google.requests.length;
    h.clock.advance(60_000);
    await h.mirror.signal(KEY, { itemIds: [a.id] });
    await h.mirror.check(KEY);
    expect(h.alarm.at).toBeNull();
    await h.pass();
    expect(h.google.requests.length).toBe(before);
    expect(h.alarm.at).toBeNull();
    // Paused again, nothing changes and nothing more is logged.
    expect(await h.mirror.pause(KEY, PERSON, true)).toBe(true);
    expect(await h.mirror.pause(KEY, PERSON, false)).toBe(true);
    await h.runDue();
    expect(h.fileOf(a.id)!.name).toBe('A2.livediagram');
    expect(h.fileOf(b.id)).toBeDefined();
    expect(h.index.audit.map((x) => [x.change, x.actorId])).toEqual([
      ['connected', PERSON],
      ['paused', 'user_bo'],
      ['resumed', PERSON],
    ]);
  });

  it('lets the file in hand finish, recorded, so a resume makes no second copy of it', async () => {
    for (const name of ['A', 'B', 'C']) h.index.addItem({ name });
    await h.connect();
    const exportFile = h.doors.exportFile.bind(h.doors);
    h.doors.exportFile = async (app, id) => {
      if (h.doors.exports.length === 0) await h.mirror.pause(KEY, PERSON, true);
      return exportFile(app, id);
    };
    await h.runDue();
    expect(h.files().filter((f) => f.appProperties.lwItemId)).toHaveLength(1);
    await h.mirror.pause(KEY, PERSON, false);
    await h.runDue();
    expect(h.files().filter((f) => f.appProperties.lwItemId)).toHaveLength(3);
  });

  it('keeps the plan’s pause under it, and changes nothing where there is no sync or a reconnect waits', async () => {
    expect(await h.mirror.pause(KEY, PERSON, true)).toBe(false);
    await connected();
    await h.mirror.pause(KEY, PERSON, true);
    h.index.included.set(SPACE, false);
    await h.mirror.pause(KEY, PERSON, false);
    await h.runDue();
    expect(h.store.team()!.pausedReason).toBe('plan');
    h.index.included.set(SPACE, true);
    h.google.revokeGrant(GOOGLE_USER);
    h.clock.advance(2 * 3600_000);
    await h.pass();
    expect(await h.mirror.pause(KEY, PERSON, true)).toBe(true);
    expect(h.store.team()!.pausedReason).toBe('revoked');
  });

  it('still pauses when the index can’t be told', async () => {
    await connected();
    h.index.flagsDown = true;
    expect(await h.mirror.pause(KEY, PERSON, true)).toBe(true);
    expect(h.store.team()!.pausedReason).toBe('admin');
  });
});

describe('Open with', () => {
  let a: { id: string };

  beforeEach(async () => {
    a = h.index.addItem({ name: 'Flow' });
    await connected();
  });

  it('opens the item its file mirrors', async () => {
    expect(await h.mirror.open(KEY, PERSON, { fileId: h.fileOf(a.id)!.id })).toEqual({
      action: 'open',
      app: 'livediagram',
      itemId: a.id,
      url: `https://livediagram.test/item/${a.id}`,
    });
  });

  it('offers a copy of a mirrored file as an import, and imports it into its app', async () => {
    const copy = h.google.userCopy(h.fileOf(a.id)!.id, { visibleToApp: true });
    expect(await h.mirror.open(KEY, PERSON, { fileId: copy })).toEqual({
      action: 'import',
      app: 'livediagram',
      name: 'Copy of Flow',
      reason: 'copy',
    });
    const imported = await h.mirror.importFile(KEY, PERSON, { fileId: copy });
    expect(imported).toMatchObject({
      app: 'livediagram',
      url: expect.stringContaining('https://livediagram.test/'),
    });
    expect(h.doors.imports).toEqual([
      expect.objectContaining({ app: 'livediagram', owner: PERSON, name: 'Copy of Flow' }),
    ]);
  });

  it('offers a file from another environment, or shared by someone, as an import', async () => {
    const other = h.google.otherUserFile({
      owner: 'carol-google',
      name: 'Plan.liveplanner',
      mimeType: 'application/vnd.liveplanner+json',
      content: envelopeOf({ app: 'liveplanner', name: 'Plan' }, 1),
      appProperties: {
        lwItemId: 'theirs',
        lwApp: 'liveplanner',
        lwOrigin: 'https://elsewhere.test',
      },
      shareWith: GOOGLE_USER,
    });
    h.google.grantAccess(GOOGLE_USER, other);
    expect(await h.mirror.open(KEY, PERSON, { fileId: other })).toMatchObject({
      action: 'import',
      app: 'liveplanner',
      reason: 'other_environment',
    });
  });

  it('says not ours for another kind of file, and allow access for one it can’t reach', async () => {
    const pdf = h.google.otherUserFile({
      owner: GOOGLE_USER,
      name: 'notes.pdf',
      mimeType: 'application/pdf',
      content: '%PDF',
      appProperties: {},
    });
    expect(await h.mirror.open(KEY, PERSON, { fileId: pdf })).toEqual({ action: 'not_ours' });
    const hidden = h.google.userCreateFolder(GOOGLE_USER, 'Hidden');
    expect(await h.mirror.open(KEY, PERSON, { fileId: hidden })).toEqual({
      action: 'allow_access',
    });
    // Never with the grant of whoever connected it: another admin of the space is not answered.
    expect(await h.mirror.open(KEY, 'user_other', { fileId: pdf })).toEqual({
      action: 'allow_access',
    });
    expect(await h.mirror.importFile(KEY, 'user_other', { fileId: pdf })).toEqual({
      refused: 'not_connected',
    });
  });

  it('refuses to import a file larger than an app’s import door takes, without reading all of it', async () => {
    expect(DRIVE_IMPORT_MAX_BYTES).toBe(IMPORT_MAX_BYTES);
    const big = h.google.otherUserFile({
      owner: GOOGLE_USER,
      name: 'Huge.livediagram',
      mimeType: 'application/vnd.livediagram+json',
      content: `{"kind":"livediagram.document","pad":"${'x'.repeat(DRIVE_IMPORT_MAX_BYTES)}"}`,
      appProperties: {},
    });
    expect(await h.mirror.importFile(KEY, PERSON, { fileId: big })).toEqual({
      refused: 'file_too_large',
    });
  });

  it('refuses to import a file that isn’t an app’s envelope', async () => {
    const junk = h.google.otherUserFile({
      owner: GOOGLE_USER,
      name: 'Junk.livediagram',
      mimeType: 'application/vnd.livediagram+json',
      content: '{"kind":"something.else"}',
      appProperties: {},
    });
    expect(await h.mirror.importFile(KEY, PERSON, { fileId: junk })).toEqual({
      refused: 'invalid_request',
    });
  });
});
