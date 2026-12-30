// A space's sync (liveworkspace/docs/specs/005-drive/drive.md), here a team's: one connection per space, two admins
// connecting at once, the folder the admin names, one way to Drive, the connecting admin leaving or revoking, the
// folder gone in Drive, renaming it, disconnecting it, a reconnect finding its files again, and Pro (paused
// on Free with nothing deleted, caught up on an upgrade), against the fake Google and an in-memory index.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GOOGLE_USER, harness, ORIGIN, REDIRECT_URI, type Harness } from '../test-support';
import { driveFolderUrl, mirrorObjectName, spaceKey, spaceOfKey } from './team';

const TEAM = 'team_1';
const KEY = spaceKey(TEAM);
const ADA = { id: 'user_ada', name: 'Ada Lovelace' };
const BO = { id: 'user_bo', name: 'Bo Chen' };
const FOLDER = 'Acme (liveworkspace)';

let h: Harness;

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  h = harness();
  h.index.admins.set(TEAM, new Set([ADA.id, BO.id]));
});

afterEach(() => vi.restoreAllMocks());

const connectAs = (admin = ADA, user = GOOGLE_USER, folder = FOLDER) =>
  h.mirror.connect(KEY, admin, h.google.consent(user), REDIRECT_URI, folder);

async function connected() {
  expect(await connectAs()).toEqual({ outcome: 'connected' });
  await h.runDue();
}

const teamRoot = (user = GOOGLE_USER) =>
  h.google.appFiles(user).find((f) => f.appProperties.lwTeamRoot === TEAM);

describe('keys', () => {
  it('names a space’s sync apart from any account’s, and its object, My Work’s by its owner', () => {
    expect(KEY).toBe('team:team_1');
    expect(spaceOfKey(KEY)).toBe(TEAM);
    expect(spaceOfKey('user_ada')).toBeNull();
    expect(mirrorObjectName(TEAM)).toBe('team:team_1');
    // Where it always was, so that moving it copied nothing between objects.
    expect(mirrorObjectName('my_user_ada')).toBe('user_ada');
    expect(driveFolderUrl('abc')).toBe('https://drive.google.com/drive/folders/abc');
  });
});

describe('connecting a team', () => {
  it('stores the grant under the team, records who connected it, flags the team with its audit row, and opens no channel', async () => {
    expect(await connectAs()).toEqual({ outcome: 'connected' });
    const connection = h.store.connection()!;
    expect(connection.key).toBe(KEY);
    expect(connection.sealedRefresh.startsWith('v1.')).toBe(true);
    expect(h.store.team()).toEqual({
      teamId: TEAM,
      connectedBy: ADA.id,
      connectedByName: ADA.name,
      folderName: FOLDER,
      pausedReason: null,
    });
    expect(h.index.flags.get(TEAM)).toBe(true);
    expect(h.index.audit).toEqual([
      { space: TEAM, change: 'connected', actorId: ADA.id, folderName: FOLDER },
    ]);
    // No push channel: nothing done in Drive is read back but to be put right.
    expect(h.google.channels.size).toBe(0);
    expect(h.alarm.at).toBe(h.clock.now());
  });

  it('refuses a key that is not a team’s, and a consent without a refresh token', async () => {
    expect(
      await h.mirror.connect('user_ada', ADA, h.google.consent(GOOGLE_USER), REDIRECT_URI, FOLDER),
    ).toEqual({ outcome: 'google_failed' });
    h.google.omitRefreshToken = true;
    expect(await connectAs()).toEqual({ outcome: 'no_refresh_token' });
    expect(h.store.connection()).toBeNull();
    expect(h.store.team()).toBeNull();
  });

  it('answers google_failed for a code Google refuses, and keeps nothing', async () => {
    expect(await h.mirror.connect(KEY, ADA, 'bogus', REDIRECT_URI, FOLDER)).toEqual({
      outcome: 'google_failed',
    });
    expect(h.store.connection()).toBeNull();
    // The claim went with the failed connect: another admin may connect now.
    expect(await connectAs(BO)).toEqual({ outcome: 'connected' });
  });
});

describe('one connection per team', () => {
  it('refuses a second admin once connected, without a call to Google, and says who has it', async () => {
    await connected();
    const before = h.google.requests.length;
    expect(await h.mirror.takenBy(KEY, BO.id)).toBe(true);
    expect(await h.mirror.takenBy(KEY, ADA.id)).toBe(false);
    expect(await connectAs(BO, 'bo-google')).toEqual({ outcome: 'team_already_connected' });
    // Only the consent's own code was minted; no token exchange for Bo.
    expect(h.google.requests.slice(before).filter((r) => r.path === '/token')).toEqual([]);
    expect(h.store.team()!.connectedBy).toBe(ADA.id);
  });

  it('lets exactly one of two admins connecting at once win', async () => {
    const [ada, bo] = await Promise.all([connectAs(ADA), connectAs(BO, 'bo-google')]);
    expect([ada.outcome, bo.outcome].sort()).toEqual(['connected', 'team_already_connected']);
    expect(h.store.team()!.connectedBy).toBe(ada.outcome === 'connected' ? ADA.id : BO.id);
    expect(h.index.audit.filter((a) => a.change === 'connected')).toHaveLength(1);
  });

  it('holds the claim only while a connect is in flight', async () => {
    const first = connectAs(ADA);
    expect(await h.mirror.takenBy(KEY, BO.id)).toBe(true);
    expect(await first).toEqual({ outcome: 'connected' });
    expect(await h.mirror.takenBy(KEY, BO.id)).toBe(true);
    await h.mirror.disconnect(KEY, BO.id);
    expect(await h.mirror.takenBy(KEY, BO.id)).toBe(false);
  });

  it('lets the same admin connect again (a reconnect) and keeps the mirror', async () => {
    const item = h.index.addItem({ name: 'Plan' });
    await connected();
    const fileId = h.fileOf(item.id)!.id;
    expect(await connectAs()).toEqual({ outcome: 'connected' });
    await h.runDue();
    expect(h.fileOf(item.id)!.id).toBe(fileId);
    expect(h.files().filter((f) => f.appProperties.lwItemId === item.id)).toHaveLength(1);
  });
});

describe('the team’s folder', () => {
  it('is made in the admin’s My Drive with the name they chose, and holds the team’s tree, each file tagged', async () => {
    const work = h.index.addFolder('Work');
    const plan = h.index.addItem({ name: 'Plan', app: 'liveplanner', folderId: work.id });
    const loose = h.index.addItem({ name: 'Loose' });
    await connected();
    const root = teamRoot()!;
    expect(root.name).toBe(FOLDER);
    expect(root.appProperties).toEqual({ lwTeamRoot: TEAM, lwOrigin: ORIGIN });
    // Never the tag a My Work sync's folder had before syncs belonged to spaces.
    expect(root.appProperties.lwRoot).toBeUndefined();
    expect(h.folderFileOf(work.id)!.parents).toEqual([root.id]);
    expect(h.folderFileOf(work.id)!.appProperties).toEqual({
      lwFolderId: work.id,
      lwOrigin: ORIGIN,
      lwTeam: TEAM,
    });
    expect(h.fileOf(plan.id)!.parents).toEqual([h.folderFileOf(work.id)!.id]);
    expect(h.fileOf(plan.id)!.appProperties).toEqual({
      lwItemId: plan.id,
      lwApp: 'liveplanner',
      lwOrigin: ORIGIN,
      lwTeam: TEAM,
    });
    expect(h.fileOf(loose.id)!.parents).toEqual([root.id]);
    // It read the team's work as the admin who connected it.
    expect(h.index.readsAs.every((r) => r.space === TEAM && r.adminId === ADA.id)).toBe(true);
    expect(h.index.readsAs.length).toBeGreaterThan(0);
  });

  it('keeps new, renamed, moved and binned team items in step', async () => {
    const a = h.index.addItem({ name: 'A' });
    const folder = h.index.addFolder('F');
    await connected();
    const b = h.index.addItem({ name: 'B' });
    h.index.edit(a.id, { name: 'A2', folderId: folder.id });
    await h.pass();
    expect(h.fileOf(b.id)!.name).toBe('B.livediagram');
    expect(h.fileOf(a.id)!.name).toBe('A2.livediagram');
    expect(h.fileOf(a.id)!.parents).toEqual([h.folderFileOf(folder.id)!.id]);
    h.index.edit(b.id, { trashedAt: h.clock.now() });
    await h.pass();
    expect(h.fileOf(b.id)!.trashed).toBe(true);
    h.index.edit(b.id, { trashedAt: null });
    await h.pass();
    expect(h.fileOf(b.id)!.trashed).toBe(false);
  });

  it('is made again, with the same name, when it is binned or deleted in Drive', async () => {
    const a = h.index.addItem({ name: 'A' });
    await connected();
    const first = teamRoot()!;
    h.google.userTrash(first.id);
    await h.pass();
    await h.runDue();
    const second = h.google
      .appFiles(GOOGLE_USER)
      .find((f) => f.appProperties.lwTeamRoot === TEAM && !f.trashed)!;
    expect(second.id).not.toBe(first.id);
    expect(second.name).toBe(FOLDER);
    expect(h.files().filter((f) => f.appProperties.lwItemId === a.id && !f.trashed)).toHaveLength(
      1,
    );
    h.google.userDeleteForever(second.id);
    await h.pass();
    await h.runDue();
    const third = h.google
      .appFiles(GOOGLE_USER)
      .find((f) => f.appProperties.lwTeamRoot === TEAM && !f.trashed)!;
    expect(third.id).not.toBe(second.id);
  });

  it('is renamed in Drive at once, and the rename is audited', async () => {
    await connected();
    expect(await h.mirror.rename(KEY, BO.id, 'Acme Drive')).toBe('ok');
    expect(teamRoot()!.name).toBe('Acme Drive');
    expect(h.store.team()!.folderName).toBe('Acme Drive');
    expect(h.index.audit.at(-1)).toEqual({
      space: TEAM,
      change: 'renamed',
      actorId: BO.id,
      folderName: 'Acme Drive',
      from: FOLDER,
    });
    // The same name again changes nothing.
    const audits = h.index.audit.length;
    expect(await h.mirror.rename(KEY, BO.id, 'Acme Drive')).toBe('ok');
    expect(h.index.audit).toHaveLength(audits);
  });

  it('takes a rename before the folder exists as the name the first pass makes', async () => {
    expect(await connectAs()).toEqual({ outcome: 'connected' });
    expect(await h.mirror.rename(KEY, ADA.id, 'Renamed')).toBe('ok');
    await h.runDue();
    expect(teamRoot()!.name).toBe('Renamed');
  });

  it('refuses a rename with no connection, or while paused, and says when Google fails', async () => {
    expect(await h.mirror.rename(KEY, ADA.id, 'X')).toBe('not_connected');
    await connected();
    h.google.fail({ status: 500, times: 10, match: (r) => r.path.includes('/files/') });
    expect(await h.mirror.rename(KEY, ADA.id, 'X')).toBe('google_failed');
    h.google.revokeGrant(GOOGLE_USER);
    h.google.expireAccessTokens();
    h.clock.advance(2 * 60 * 60 * 1000);
    expect(await h.mirror.rename(KEY, ADA.id, 'Y')).toBe('needs_reconnect');
    expect(await h.mirror.rename(KEY, ADA.id, 'Z')).toBe('needs_reconnect');
  });
});

describe('one way', () => {
  it('applies nothing done in Drive to liveworkspace, and puts each file back at the next pass', async () => {
    const a = h.index.addItem({ name: 'A' });
    const b = h.index.addItem({ name: 'B' });
    const c = h.index.addItem({ name: 'C' });
    const folder = h.index.addFolder('F');
    const d = h.index.addItem({ name: 'D', folderId: folder.id });
    await connected();
    h.google.userRename(h.fileOf(a.id)!.id, 'Renamed in Drive.livediagram');
    h.google.userTrash(h.fileOf(b.id)!.id);
    h.google.userEditContent(h.fileOf(c.id)!.id, '{"edited":true}');
    h.google.userMove(h.fileOf(d.id)!.id, teamRoot()!.id);
    const deleted = h.fileOf(a.id)!.id;
    await h.pass();
    // Nothing reached liveworkspace.
    expect(h.index.items.get(a.id)!.name).toBe('A');
    expect(h.index.items.get(b.id)!.trashedAt).toBeNull();
    expect(h.index.items.get(d.id)!.folderId).toBe(folder.id);
    // Drive is liveworkspace's again.
    expect(h.fileOf(a.id)!.name).toBe('A.livediagram');
    expect(h.fileOf(b.id)!.trashed).toBe(false);
    expect(h.fileOf(c.id)!.content).not.toContain('edited');
    expect(h.fileOf(d.id)!.parents).toEqual([h.folderFileOf(folder.id)!.id]);
    // A file deleted for good is made again.
    h.google.userDeleteForever(deleted);
    await h.pass();
    const again = h.fileOf(a.id)!;
    expect(again.id).not.toBe(deleted);
    expect(again.parents).toEqual([teamRoot()!.id]);
  });

  it('puts the folder’s name back after a rename in Drive, wherever it was moved', async () => {
    await connected();
    const root = teamRoot()!;
    const elsewhere = h.google.userCreateFolder(GOOGLE_USER, 'Shared drives');
    h.google.userMove(root.id, elsewhere);
    h.google.userRename(root.id, 'Something else');
    await h.pass();
    expect(teamRoot()!.name).toBe(FOLDER);
    expect(teamRoot()!.parents).toEqual([elsewhere]);
    expect(h.store.connection()!.rootId).toBe(root.id);
  });

  it('starts the change feed afresh when Drive no longer takes its page token', async () => {
    await connected();
    h.store.updateConnection({ pageToken: '999999' });
    h.google.userRename(teamRoot()!.id, 'X');
    await h.pass();
    expect(h.store.connection()!.status).toBe('ok');
    expect(h.store.connection()!.pageToken).not.toBe('999999');
  });
});

describe('when the connecting admin is made a member or revokes access', () => {
  it('pauses when they are only a member now, keeping every file, and syncs nothing more', async () => {
    const a = h.index.addItem({ name: 'A' });
    await connected();
    h.index.admins.set(TEAM, new Set([BO.id]));
    h.index.members.set(TEAM, new Set([ADA.id]));
    h.index.edit(a.id, { name: 'A2' });
    await h.pass();
    expect(h.store.connection()!.status).toBe('needs_reconnect');
    expect(h.store.team()!.pausedReason).toBe('admin_left');
    expect(h.alarm.at).toBeNull();
    expect(h.fileOf(a.id)!.name).toBe('A.livediagram');
    expect(h.fileOf(a.id)!.trashed).toBe(false);
    expect(await h.mirror.summary(KEY, BO.id, true)).toMatchObject({
      connected: true,
      status: 'needs_reconnect',
      reason: 'admin_left',
      connectedBy: { id: ADA.id, name: ADA.name, you: false },
    });
    // A signal while paused schedules nothing.
    await h.mirror.signal(KEY);
    expect(h.alarm.at).toBeNull();
  });

  it('fails the pass (and tries again) when it can’t tell who runs the team', async () => {
    await connected();
    h.index.adminsUnknown = true;
    await h.pass();
    expect(h.store.connection()!.status).toBe('error');
    expect(h.store.team()!.pausedReason).toBeNull();
    expect(h.alarm.at).not.toBeNull();
    h.index.adminsUnknown = false;
    h.clock.advance(60 * 60 * 1000);
    await h.runDue();
    expect(h.store.connection()!.status).toBe('ok');
  });

  it('pauses as revoked when Google refuses the grant, and the same admin’s reconnect resumes it', async () => {
    const a = h.index.addItem({ name: 'A' });
    await connected();
    h.google.revokeGrant(GOOGLE_USER);
    h.google.expireAccessTokens();
    h.clock.advance(2 * 60 * 60 * 1000);
    await h.pass();
    expect(h.store.connection()!.status).toBe('needs_reconnect');
    expect(h.store.team()!.pausedReason).toBe('revoked');
    expect(await h.mirror.summary(KEY, ADA.id, true)).toMatchObject({
      reason: 'revoked',
      connectedBy: { you: true },
    });
    // Another admin can't reconnect over it; the one who connected it can.
    expect(await connectAs(BO, 'bo-google')).toEqual({ outcome: 'team_already_connected' });
    expect(await connectAs()).toEqual({ outcome: 'connected' });
    expect(h.store.team()!.pausedReason).toBeNull();
    h.index.edit(a.id, { name: 'A2' });
    await h.runDue();
    expect(h.fileOf(a.id)!.name).toBe('A2.livediagram');
  });

  it('starts a fresh folder in another Google account the same admin reconnects with, leaving the old one', async () => {
    const a = h.index.addItem({ name: 'A' });
    await connected();
    const oldRoot = teamRoot()!;
    expect(await connectAs(ADA, 'ada-other')).toEqual({ outcome: 'connected' });
    await h.runDue();
    const newRoot = teamRoot('ada-other')!;
    expect(newRoot.id).not.toBe(oldRoot.id);
    expect(h.google.get(oldRoot.id)!.trashed).toBe(false);
    expect(
      h.google.appFiles('ada-other').find((f) => f.appProperties.lwItemId === a.id)!.parents,
    ).toEqual([newRoot.id]);
  });
});

describe('disconnecting', () => {
  it('lets any admin disconnect, keeping the folder and files, revoking nothing, and auditing who', async () => {
    const a = h.index.addItem({ name: 'A' });
    await connected();
    const revokesBefore = h.google.requests.filter((r) => r.path === '/revoke').length;
    expect(await h.mirror.disconnect(KEY, BO.id)).toBe(true);
    expect(h.store.connection()).toBeNull();
    expect(h.store.team()).toBeNull();
    expect(h.store.rows()).toEqual([]);
    expect(h.alarm.at).toBeNull();
    expect(h.google.requests.filter((r) => r.path === '/revoke').length).toBe(revokesBefore);
    expect(h.fileOf(a.id)!.trashed).toBe(false);
    expect(teamRoot()!.trashed).toBe(false);
    expect(h.index.flags.get(TEAM)).toBe(false);
    expect(h.index.audit.at(-1)).toEqual({
      space: TEAM,
      change: 'disconnected',
      actorId: BO.id,
      folderName: FOLDER,
    });
    expect(await h.mirror.summary(KEY, BO.id, true)).toEqual({ connected: false, included: true });
    expect(await h.mirror.disconnect(KEY, BO.id)).toBe(false);
  });

  it('then lets that admin connect their own, and a reconnect by the first finds its folder and files again', async () => {
    const a = h.index.addItem({ name: 'A' });
    await connected();
    const root = teamRoot()!;
    const fileId = h.fileOf(a.id)!.id;
    await h.mirror.disconnect(KEY, BO.id);
    expect(await connectAs()).toEqual({ outcome: 'connected' });
    await h.runDue();
    expect(h.store.connection()!.rootId).toBe(root.id);
    expect(h.files().filter((f) => f.appProperties.lwItemId === a.id)).toHaveLength(1);
    expect(h.fileOf(a.id)!.id).toBe(fileId);
  });

  it('never adopts files an earlier My Work sync made, which name no space', async () => {
    const a = h.index.addItem({ name: 'A' });
    await connected();
    const earlier = h.fileOf(a.id)!;
    delete earlier.appProperties.lwTeam;
    await h.mirror.disconnect(KEY, ADA.id);
    await connected();
    const own = h
      .files()
      .filter((f) => f.appProperties.lwTeam === TEAM && f.appProperties.lwItemId);
    expect(own).toHaveLength(1);
    expect(own[0]!.id).not.toBe(earlier.id);
  });
});

describe('what admins read', () => {
  it('answers the connection, who made it, the folder and its link, and the sync', async () => {
    expect(await h.mirror.summary(KEY, ADA.id, true)).toEqual({ connected: false, included: true });
    h.index.addItem({ name: 'A' });
    await connected();
    const root = teamRoot()!;
    expect(await h.mirror.summary(KEY, ADA.id, true)).toEqual({
      connected: true,
      included: true,
      status: 'ok',
      reason: null,
      connectedBy: { id: ADA.id, name: ADA.name, you: true },
      rootFolderName: FOLDER,
      rootFolderUrl: driveFolderUrl(root.id),
      connectedAt: expect.any(Number),
      lastSyncedAt: expect.any(Number),
      syncing: false,
      progress: null,
      items: 1,
    });
  });

  it('runs a pass on Check now for the team', async () => {
    await connected();
    h.clock.advance(60_000);
    h.alarm.at = null;
    expect(await h.mirror.check(KEY)).toEqual({ ok: true });
    expect(h.alarm.at).toBe(h.clock.now());
  });
});

describe('the index’s flag and the name', () => {
  it('sets a flag the connect couldn’t, and asks a name nobody had, at the next pass, logging nothing', async () => {
    h.index.flagsDown = true;
    h.index.names.set(ADA.id, ADA.name);
    expect(await connectAs({ id: ADA.id, name: '' })).toEqual({ outcome: 'connected' });
    expect(h.index.flags.get(TEAM)).toBeUndefined();
    await h.runDue();
    // Still down: the pass goes on without it.
    expect(h.store.connection()!.status).toBe('ok');
    h.index.flagsDown = false;
    await h.pass();
    expect(h.index.flags.get(TEAM)).toBe(true);
    expect(h.index.audit.map((x) => x.change)).toEqual(['noted']);
    expect(h.store.team()!.connectedByName).toBe(ADA.name);
  });
});

// Work Tracker 1973 (drive.md "Pro"): the mirror is Pro's. A team that drops to Free keeps its
// connection and folder, writes nothing more and deletes nothing, and catches up when it is back on Pro.
describe('Pro', () => {
  const FALLBACK_MS = 30 * 60 * 1000;

  it('pauses on Free before touching Google: nothing written, binned or deleted, the connection and folder kept', async () => {
    const a = h.index.addItem({ name: 'A' });
    const b = h.index.addItem({ name: 'B' });
    await connected();
    const root = teamRoot()!;
    const before = h.files().map((f) => ({ id: f.id, name: f.name, trashed: f.trashed }));
    h.index.included.set(TEAM, false);
    h.index.edit(a.id, { name: 'A2' });
    h.index.edit(b.id, { trashedAt: h.clock.now() });
    h.index.addItem({ name: 'C' });
    const googleBefore = h.google.requests.length;
    await h.mirror.signal(KEY, { itemIds: [b.id] });
    h.clock.advance(60 * 1000);
    await h.runDue();
    // Not one call to Google, and every file exactly as it was.
    expect(h.google.requests.length).toBe(googleBefore);
    expect(h.files().map((f) => ({ id: f.id, name: f.name, trashed: f.trashed }))).toEqual(before);
    expect(h.google.get(root.id)!.trashed).toBe(false);
    // Kept: the connection, its token, its folder, its rows and the index's flag. Its status is left as it was.
    const connection = h.store.connection()!;
    expect(connection.status).toBe('ok');
    expect(connection.syncing).toBe(false);
    expect(connection.rootId).toBe(root.id);
    expect(connection.sealedRefresh.startsWith('v1.')).toBe(true);
    expect(h.store.rows().length).toBeGreaterThan(0);
    expect(h.store.team()!.pausedReason).toBe('plan');
    expect(h.index.flags.get(TEAM)).toBe(true);
    // Checked again at the fallback interval, from now.
    expect(h.alarm.at).toBe(h.clock.now() + FALLBACK_MS);
    // Its admins see the plan's pause, with the folder still linked.
    expect(await h.mirror.summary(KEY, BO.id, false)).toMatchObject({
      connected: true,
      included: false,
      status: 'ok',
      reason: 'plan',
      rootFolderUrl: driveFolderUrl(root.id),
    });
    // And again at the fallback check, still on Free: still nothing.
    h.clock.advance(FALLBACK_MS);
    await h.runDue();
    expect(h.google.requests.length).toBe(googleBefore);
    expect(h.alarm.at).toBe(h.clock.now() + FALLBACK_MS);
  });

  it('resumes on Pro again and catches up every change made while paused', async () => {
    const a = h.index.addItem({ name: 'A' });
    const b = h.index.addItem({ name: 'B' });
    await connected();
    h.index.included.set(TEAM, false);
    await h.mirror.signal(KEY);
    h.clock.advance(60 * 1000);
    await h.runDue();
    expect(h.store.team()!.pausedReason).toBe('plan');
    h.index.edit(a.id, { name: 'A2' });
    h.index.edit(b.id, { trashedAt: h.clock.now() });
    const c = h.index.addItem({ name: 'C' });
    h.clock.advance(60 * 1000);
    await h.runDue();
    expect(h.fileOf(c.id)).toBeUndefined();
    // Back on Pro: the next check (here the fallback's) resumes it and reads the whole picture.
    h.index.included.set(TEAM, true);
    h.clock.advance(FALLBACK_MS);
    await h.runDue();
    expect(h.store.team()!.pausedReason).toBeNull();
    expect(h.fileOf(a.id)!.name).toBe('A2.livediagram');
    expect(h.fileOf(b.id)!.trashed).toBe(true);
    expect(h.fileOf(c.id)!.name).toBe('C.livediagram');
    expect(await h.mirror.summary(KEY, ADA.id, true)).toMatchObject({
      included: true,
      status: 'ok',
      reason: null,
    });
  });

  it('changes nothing while the tier can’t be learnt: a running mirror runs, a paused one stays paused', async () => {
    const a = h.index.addItem({ name: 'A' });
    await connected();
    h.index.included.set(TEAM, null);
    h.index.edit(a.id, { name: 'A2' });
    await h.mirror.signal(KEY);
    h.clock.advance(60 * 1000);
    await h.runDue();
    expect(h.fileOf(a.id)!.name).toBe('A2.livediagram');
    h.index.included.set(TEAM, false);
    h.index.edit(a.id, { name: 'A3' });
    await h.mirror.signal(KEY);
    h.clock.advance(60 * 1000);
    await h.runDue();
    h.index.included.set(TEAM, null);
    h.clock.advance(FALLBACK_MS);
    await h.runDue();
    expect(h.store.team()!.pausedReason).toBe('plan');
    expect(h.fileOf(a.id)!.name).toBe('A2.livediagram');
    // What admins read while it can't be learnt: as it was last.
    expect(await h.mirror.summary(KEY, ADA.id, null)).toMatchObject({
      included: false,
      reason: 'plan',
    });
  });

  it('says whether the team has it before anyone connects, and a reconnect still wins over the plan', async () => {
    expect(await h.mirror.summary(KEY, ADA.id, false)).toEqual({
      connected: false,
      included: false,
    });
    expect(await h.mirror.summary(KEY, ADA.id, null)).toEqual({ connected: false, included: true });
    await connected();
    h.index.admins.set(TEAM, new Set([BO.id]));
    h.index.members.set(TEAM, new Set([ADA.id]));
    h.index.included.set(TEAM, false);
    h.clock.advance(60 * 1000);
    await h.mirror.check(KEY);
    await h.runDue();
    expect(await h.mirror.summary(KEY, BO.id, false)).toMatchObject({
      included: false,
      status: 'needs_reconnect',
      reason: 'admin_left',
    });
  });
});
