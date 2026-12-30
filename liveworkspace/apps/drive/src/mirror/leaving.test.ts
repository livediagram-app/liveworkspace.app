// The person whose Drive it is leaves the space or closes their account (liveworkspace/docs/specs/005-drive/drive.md
// "When it stops"): it stops before it answers, work already queued and a request already on its way included; the files
// stay; another admin connects their own; and a pass finds someone gone by a way that told no one.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GOOGLE_USER, harness, REDIRECT_URI, type Harness } from '../test-support';
import { spaceKey } from './team';

const SPACE = 'team_1';
const KEY = spaceKey(SPACE);
const ADA = { id: 'user_ada', name: 'Ada Lovelace' };
const BO = { id: 'user_bo', name: 'Bo Chen' };
const FOLDER = 'Acme (liveworkspace)';

let h: Harness;

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  h = harness();
  h.index.admins.set(SPACE, new Set([ADA.id, BO.id]));
});

afterEach(() => vi.restoreAllMocks());

const connectAs = (admin = ADA, user = GOOGLE_USER) =>
  h.mirror.connect(KEY, admin, h.google.consent(user), REDIRECT_URI, FOLDER);

async function connected() {
  expect(await connectAs()).toEqual({ outcome: 'connected' });
  await h.runDue();
}

const uploads = (from = 0) =>
  h.google.requests.slice(from).filter((r) => r.path.startsWith('/upload'));

describe('leaving', () => {
  it('forgets the token and every row, drops the queued pass, tells the index who and why, and leaves the files', async () => {
    const a = h.index.addItem({ name: 'A' });
    await connected();
    h.index.edit(a.id, { name: 'A2' });
    await h.mirror.signal(KEY);
    expect(h.alarm.at).not.toBeNull();
    const from = h.google.requests.length;
    expect(await h.mirror.leaving(KEY, ADA.id, 'left', BO.id)).toBe(FOLDER);
    expect(h.store.connection()).toBeNull();
    expect(h.store.team()).toBeNull();
    expect(h.store.rows()).toEqual([]);
    expect(h.alarm.at).toBeNull();
    expect(h.index.flags.get(SPACE)).toBe(false);
    expect(h.index.audit.at(-1)).toEqual({
      space: SPACE,
      change: 'stopped',
      actorId: BO.id,
      folderName: FOLDER,
      stopped: 'left',
    });
    // Whatever is still queued, or signalled after, sends nothing: not one request, the revoke of a grant that may
    // carry another space's sync included.
    await h.mirror.alarm();
    await h.mirror.signal(KEY);
    expect(await h.mirror.check(KEY)).toEqual({ refused: 'not_connected' });
    expect(h.alarm.at).toBeNull();
    expect(h.google.requests.length).toBe(from);
    expect(h.fileOf(a.id)).toMatchObject({ name: 'A.livediagram', trashed: false });
    // Its admins see that it stopped, and why, never whose it was.
    expect(await h.mirror.summary(KEY, BO.id, true)).toEqual({
      connected: false,
      included: true,
      stopped: 'left',
    });
    expect(await h.mirror.memberSummary(KEY, 'user_cy', true)).toEqual({
      view: 'member',
      connected: false,
    });
  });

  it('stops a pass in hand between files: none is sent after it answers', async () => {
    for (let i = 0; i < 10; i++) h.index.addItem({ name: `Item ${i}` });
    expect(await connectAs()).toEqual({ outcome: 'connected' });
    let stopped: Promise<string | null> | null = null;
    let sentAtAnswer = -1;
    const exportFile = h.doors.exportFile.bind(h.doors);
    h.doors.exportFile = async (app, id) => {
      const file = await exportFile(app, id);
      if (h.doors.exports.length === 3) {
        stopped = h.mirror.leaving(KEY, ADA.id, 'left', ADA.id);
        await stopped;
        sentAtAnswer = uploads().length;
      }
      return file;
    };
    await h.runDue();
    expect(await stopped).toBe(FOLDER);
    // Two were up when they left; the third, exported and ready, never went.
    expect(sentAtAnswer).toBe(2);
    expect(uploads()).toHaveLength(2);
    expect(h.store.connection()).toBeNull();
    expect(h.store.rows()).toEqual([]);
    expect(h.alarm.at).toBeNull();
  });

  it('waits for a request already on its way before it answers', async () => {
    h.index.addItem({ name: 'A' });
    let release!: () => void;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    let reached!: () => void;
    const uploading = new Promise<void>((resolve) => {
      reached = resolve;
    });
    h.holdGoogle(async (url) => {
      if (!url.includes('/upload')) return;
      reached();
      await held;
    });
    expect(await connectAs()).toEqual({ outcome: 'connected' });
    const pass = h.runDue();
    await uploading;
    let answered = false;
    const leaving = h.mirror.leaving(KEY, ADA.id, 'left', ADA.id).then((folder) => {
      answered = true;
      return folder;
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(answered).toBe(false);
    // The token is gone already: nothing new can begin.
    expect(h.store.connection()).toBeNull();
    release();
    expect(await leaving).toBe(FOLDER);
    await pass;
    expect(h.store.connection()).toBeNull();
    expect(h.store.rows()).toEqual([]);
  });

  it('drops a connect of theirs still in flight, storing nothing', async () => {
    const connecting = connectAs();
    expect(await h.mirror.leaving(KEY, ADA.id, 'left', ADA.id)).toBeNull();
    expect(await connecting).toEqual({ outcome: 'google_failed' });
    expect(h.store.connection()).toBeNull();
    expect(h.alarm.at).toBeNull();
    // And leaves another admin's alone.
    const bo = connectAs(BO, 'bo-google');
    expect(await h.mirror.leaving(KEY, ADA.id, 'left', ADA.id)).toBeNull();
    expect(await bo).toEqual({ outcome: 'connected' });
  });

  it('is nobody else’s: a sync of another admin’s goes on, and none at all is no error', async () => {
    expect(await h.mirror.leaving(KEY, ADA.id, 'left', ADA.id)).toBeNull();
    const a = h.index.addItem({ name: 'A' });
    await connected();
    expect(await h.mirror.leaving(KEY, BO.id, 'left', ADA.id)).toBeNull();
    h.index.edit(a.id, { name: 'A2' });
    await h.pass();
    expect(h.fileOf(a.id)!.name).toBe('A2.livediagram');
  });

  it('revokes the grant only for a closed account, which has no other sync left', async () => {
    await connected();
    await h.mirror.leaving(KEY, ADA.id, 'closed', ADA.id);
    expect(h.google.requests.filter((r) => r.path === '/revoke')).toHaveLength(1);
    expect(await h.mirror.summary(KEY, BO.id, true)).toMatchObject({ stopped: 'closed' });
  });

  it('stops even when the index can’t be told', async () => {
    await connected();
    h.index.flagsDown = true;
    expect(await h.mirror.leaving(KEY, ADA.id, 'left', ADA.id)).toBe(FOLDER);
    expect(h.store.connection()).toBeNull();
  });

  it('lets another admin connect their own Drive then, in a folder of its own, and the card stops saying it stopped', async () => {
    const a = h.index.addItem({ name: 'A' });
    await connected();
    await h.mirror.leaving(KEY, ADA.id, 'left', ADA.id);
    expect(await h.mirror.takenBy(KEY, BO.id)).toBe(false);
    expect(await connectAs(BO, 'bo-google')).toEqual({ outcome: 'connected' });
    await h.runDue();
    const theirs = h.google.appFiles('bo-google').filter((f) => f.appProperties.lwItemId === a.id);
    expect(theirs).toHaveLength(1);
    expect(h.files().filter((f) => f.appProperties.lwItemId === a.id)).toHaveLength(1);
    expect(await h.mirror.summary(KEY, BO.id, true)).toMatchObject({
      connected: true,
      connectedBy: { id: BO.id, you: true },
    });
    await h.mirror.disconnect(KEY, BO.id);
    expect(await h.mirror.summary(KEY, BO.id, true)).toEqual({ connected: false, included: true });
  });
});

// Accounts asks twice when an answer is lost, and its emails go out by what the answer names.
describe('a stop asked for again', () => {
  const FIRST = 'leaving-1';

  it('still names what it stopped, for that leaving alone', async () => {
    await connected();
    expect(await h.mirror.leaving(KEY, ADA.id, 'left', ADA.id, FIRST)).toBe(FOLDER);
    const from = h.index.audit.length;
    // The object may have restarted in between.
    h.wake();
    expect(await h.mirror.leaving(KEY, ADA.id, 'left', ADA.id, FIRST)).toBe(FOLDER);
    // Nothing is done twice: one audit row.
    expect(h.index.audit.length).toBe(from);
    // Another leaving, theirs a second time round or someone else's, stopped nothing.
    expect(await h.mirror.leaving(KEY, ADA.id, 'left', ADA.id, 'leaving-2')).toBeNull();
    expect(await h.mirror.leaving(KEY, BO.id, 'left', ADA.id, 'leaving-3')).toBeNull();
    expect(await h.mirror.leaving(KEY, ADA.id, 'left', ADA.id)).toBeNull();
  });

  it('names nothing once another sync is connected, or after a disconnect', async () => {
    await connected();
    await h.mirror.leaving(KEY, ADA.id, 'left', ADA.id, FIRST);
    expect(await connectAs(BO, 'bo-google')).toEqual({ outcome: 'connected' });
    expect(await h.mirror.leaving(KEY, ADA.id, 'left', ADA.id, FIRST)).toBeNull();
    await h.mirror.disconnect(KEY, BO.id);
    expect(await h.mirror.leaving(KEY, ADA.id, 'left', ADA.id, FIRST)).toBeNull();
  });

  it('waits, as the first does, for a request still on its way', async () => {
    h.index.addItem({ name: 'A' });
    let release!: () => void;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    let reached!: () => void;
    const uploading = new Promise<void>((resolve) => {
      reached = resolve;
    });
    h.holdGoogle(async (url) => {
      if (!url.includes('/upload')) return;
      reached();
      await held;
    });
    await connectAs();
    const pass = h.runDue();
    await uploading;
    const first = h.mirror.leaving(KEY, ADA.id, 'left', ADA.id, FIRST);
    let answered = false;
    const second = h.mirror.leaving(KEY, ADA.id, 'left', ADA.id, FIRST).then((folder) => {
      answered = true;
      return folder;
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(answered).toBe(false);
    release();
    expect(await Promise.all([first, second])).toEqual([FOLDER, FOLDER]);
    await pass;
  });
});

describe('someone gone by a way that told no one', () => {
  it('stops at the next pass, before anything is read or sent', async () => {
    const a = h.index.addItem({ name: 'A' });
    await connected();
    h.index.admins.set(SPACE, new Set([BO.id]));
    h.index.edit(a.id, { name: 'A2' });
    const from = h.google.requests.length;
    await h.pass();
    expect(h.google.requests.length).toBe(from);
    expect(h.store.connection()).toBeNull();
    expect(h.alarm.at).toBeNull();
    expect(h.index.audit.at(-1)).toMatchObject({ change: 'stopped', actorId: ADA.id });
    expect(await h.mirror.summary(KEY, BO.id, true)).toMatchObject({ stopped: 'left' });
  });
});
