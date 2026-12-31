// The Google Drive sync's side of the index (liveworkspace/docs/specs/005-drive/drive.md "Contracts > The index"): its key
// reading one space, a team's or a My Work, in every app; each space's flag and audit rows; and the change signal.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Folder, Item, ShareLink } from '@liveworkspace/index-client';
import { forgetEntitlementsForTests } from '@liveworkspace/subscription';
import { fakeSubscription } from '@liveworkspace/subscription/testing';
import { describe, expect, it } from 'vitest';
import {
  driveIncluded,
  DRIVE_SIGNAL_ITEMS_MAX,
  DRIVE_SPACES_MAX,
  handleTeamDriveFlag,
  sendDriveSignals,
} from './drive';
import { accountsAccount } from './accounts-access';
import { sweep } from './purge';
import { body, call, h, makeItem, person, settle, useHarness } from './test-support';

type DriveCall = {
  url: string;
  headers: Headers;
  body: { teamId: string; at: number; itemIds?: string[]; full?: boolean };
};

const driveCalls: DriveCall[] = [];
let driveAnswer = () => new Response(null, { status: 202 });

const DRIVE = {
  fetch: async (input: RequestInfo | URL, init: RequestInit = {}) => {
    driveCalls.push({
      url: String(input),
      headers: new Headers(init.headers),
      body: JSON.parse(init.body as string) as DriveCall['body'],
    });
    return driveAnswer();
  },
} as unknown as Fetcher;

useHarness({ INDEX_KEY_DRIVE: 'drive-key', DRIVE_KEY_INDEX: 'drive-index-key', DRIVE });

const asDrive = (
  path: string,
  options: {
    method?: string;
    body?: unknown;
    personId?: string;
    key?: string;
    headers?: Record<string, string>;
  } = {},
) =>
  call(path, {
    method: options.method ?? 'GET',
    auth: options.key ?? 'drive-key',
    headers: {
      'X-Index-App': 'drive',
      'X-Index-Person': options.personId ?? 'user_a',
      ...options.headers,
    },
    ...(options.body !== undefined ? { body: options.body } : {}),
  });

/** Ada's My Work, and its flag set as a connect sets it. */
const MINE = 'my_user_a';
const flagSpace = (space: string) =>
  call(`/app/teams/${space}/drive`, {
    method: 'PUT',
    auth: 'drive-key',
    body: { actorId: 'user_a', folderName: 'F' },
  });

// Every signal so far, after the responses' waitUntil work; cleared for the next step.
async function signalled(): Promise<string[]> {
  await settle();
  const spaces = driveCalls.map((c) => c.body.teamId);
  driveCalls.length = 0;
  return spaces;
}

// Acting for a My Work, read as `personId`: its owner, or another admin of it.
const asMine = (path: string, options: Parameters<typeof asDrive>[1] = {}) =>
  asDrive(path, { ...options, headers: { 'X-Index-Drive-Team': MINE, ...options.headers } });

describe('the Drive sync of a My Work', () => {
  it('lists its items in every app and its folders, the same to its owner and to another admin of it', async () => {
    const ada = await person('user_a', { teams: [{ id: 'team_1' }] });
    const eve = await person('user_e');
    const plan = await makeItem(ada.auth, { title: 'Plan' });
    const canvas = await makeItem(ada.auth, { app: 'livediagram', title: 'Canvas' });
    const team = await makeItem(ada.auth, { teamId: 'team_1', title: 'Team plan' });
    const archived = await makeItem(ada.auth, { title: 'Old' });
    await call(`/items/${archived.id}/archive`, { method: 'POST', auth: ada.auth });
    await call('/folders', { method: 'POST', auth: ada.auth, body: { name: 'Mine' } });
    await call('/folders', {
      method: 'POST',
      auth: ada.auth,
      body: { name: 'T', teamId: 'team_1' },
    });
    // An item shared with them, opened through its link: never the space's.
    const theirs = await makeItem(eve.auth);
    const link = await body<{ link: ShareLink }>(
      await call(`/items/${theirs.id}/share`, { method: 'POST', auth: eve.auth, body: {} }),
    );
    expect((await call(`/share/${link.link.code}`, { auth: ada.auth })).status).toBe(200);
    for (const personId of ['user_a', 'user_b']) {
      for (const path of [`/items?team=${MINE}`, '/items', '/items?view=search']) {
        const { items } = await body<{ items: Item[] }>(await asMine(path, { personId }));
        expect(items.map((i) => i.id).sort(), path).toEqual([plan.id, canvas.id].sort());
        // What the service keeps by: its own id, or none, and no link.
        expect(items.every((i) => i.sharedVia === null)).toBe(true);
        expect(items.every((i) => i.teamId === null || i.teamId === MINE)).toBe(true);
      }
      const { folders } = await body<{ folders: Folder[] }>(await asMine('/folders', { personId }));
      expect(folders.map((f) => f.name)).toEqual(['Mine']);
      expect((await asMine(`/items/${plan.id}`, { personId })).status).toBe(200);
      // Another space's, a link's and an archived one are none of its.
      for (const other of [team, theirs, archived])
        expect((await asMine(`/items/${other.id}`, { personId })).status).toBe(404);
      expect((await asMine('/shared', { personId })).status).toBe(404);
    }
  });

  it('never writes, and names a space always: without one, a guest or its key it is refused', async () => {
    const ada = await person('user_a');
    const item = await makeItem(ada.auth);
    const rename = { method: 'PATCH', body: { title: 'x' } };
    expect((await asMine(`/items/${item.id}`, rename)).status).toBe(404);
    expect((await asMine('/folders', { method: 'POST', body: { name: 'N' } })).status).toBe(404);
    expect((await asDrive('/items')).status).toBe(401);
    expect((await asMine('/items', { personId: 'guest_123' })).status).toBe(403);
    expect((await asMine('/items', { key: 'wrong' })).status).toBe(401);
    // An app's key is not the sync's.
    expect((await asMine('/items', { key: 'lp-key' })).status).toBe(401);
    expect((await asMine('/items', { personId: 'link:ABCD' })).status).toBe(401);
    // Its key opens no other /app route, the individual sync's old one among them.
    const push = await call(`/app/items/${item.id}/summary`, {
      method: 'PUT',
      auth: 'drive-key',
      headers: { 'X-Index-App': 'drive' },
      body: { summary: {}, updatedAt: 1 },
    });
    expect(push.status).toBe(401);
    expect((await call('/app/people/user_a/drive', { auth: 'drive-key' })).status).toBe(401);
  });
});

describe('which spaces have a sync', () => {
  const read = (ids: string, key = 'drive-key', method = 'GET') =>
    call(`/app/drive/spaces?ids=${ids}`, { method, auth: key });

  it('answers those of the named spaces that do, to the sync’s key only', async () => {
    await flagSpace(MINE);
    await flagSpace('team_2');
    const asked = await read(`${MINE},team_1,team_2`);
    const { mirrored } = await body<{ mirrored: string[] }>(asked);
    expect(mirrored.sort()).toEqual([MINE, 'team_2']);
    expect(await body(await read(''))).toEqual({ mirrored: [] });
    expect((await read(MINE, 'lp-key')).status).toBe(401);
    expect((await read(MINE, 'drive-key', 'POST')).status).toBe(404);
    expect((await read('no good')).status).toBe(400);
    const many = Array.from({ length: DRIVE_SPACES_MAX + 1 }, (_, i) => `t${i}`).join(',');
    expect((await read(many)).status).toBe(400);
  });

  it('forgets a My Work’s when its owner’s account is closed', async () => {
    await flagSpace(MINE);
    h.db.sql.prepare('INSERT INTO drive_people (person_id, since) VALUES (?, 1)').run('user_a');
    const res = await call('/internal/purge-person', {
      method: 'POST',
      auth: 'merge-key',
      body: { personId: 'user_a' },
    });
    expect(res.status).toBe(200);
    await settle();
    expect(h.db.sql.prepare('SELECT * FROM drive_teams').all()).toEqual([]);
    expect(h.db.sql.prepare('SELECT * FROM drive_people').all()).toEqual([]);
  });

  it('takes over each person’s own flag from before syncs belonged to spaces, once however often it runs', () => {
    const { sql } = h.db;
    sql.exec("INSERT INTO drive_people (person_id, since) VALUES ('user_a', 5), ('user_b', 6)");
    sql.exec("INSERT INTO drive_teams (team_id, since) VALUES ('team_1', 7), ('my_user_b', 8)");
    const migration = readFileSync(
      fileURLToPath(new URL('../migrations/0046_drive_spaces.sql', import.meta.url).href),
      'utf8',
    );
    for (let i = 0; i < 2; i++) {
      sql.exec(migration);
      expect(sql.prepare('SELECT * FROM drive_teams ORDER BY team_id').all()).toEqual([
        { team_id: 'my_user_a', since: 5 },
        { team_id: 'my_user_b', since: 8 },
        { team_id: 'team_1', since: 7 },
      ]);
    }
    // Left for going back.
    expect(sql.prepare('SELECT * FROM drive_people').all()).toHaveLength(2);
  });
});

describe('the change signal', () => {
  it('tells the sync of each kind of change in a flagged My Work, once a request', async () => {
    driveCalls.length = 0;
    driveAnswer = () => new Response(null, { status: 202 });
    const ada = await person('user_a', { teams: [{ id: 'team_1' }] });
    await flagSpace(MINE);

    const item = await makeItem(ada.auth);
    expect(await signalled()).toEqual([MINE]);

    // The call itself: the binding, the key, the space and when.
    await call(`/items/${item.id}`, { method: 'PATCH', auth: ada.auth, body: { title: 'One' } });
    await settle();
    expect(driveCalls).toHaveLength(1);
    expect(driveCalls[0]!.url).toBe('https://drive/app/changes');
    expect(driveCalls[0]!.headers.get('authorization')).toBe('Bearer drive-index-key');
    expect(driveCalls[0]!.body).toEqual({ teamId: MINE, at: expect.any(Number) });
    driveCalls.length = 0;

    const folder = await body<{ folder: Folder }>(
      await call('/folders', { method: 'POST', auth: ada.auth, body: { name: 'F' } }),
    );
    expect(await signalled()).toEqual([MINE]);
    await call(`/folders/${folder.folder.id}`, {
      method: 'PATCH',
      auth: ada.auth,
      body: { name: 'G' },
    });
    expect(await signalled()).toEqual([MINE]);

    // A rename and a move in one request: one call.
    await call(`/items/${item.id}`, {
      method: 'PATCH',
      auth: ada.auth,
      body: { title: 'Two', folderId: folder.folder.id },
    });
    expect(await signalled()).toEqual([MINE]);

    await call(`/items/${item.id}`, { method: 'DELETE', auth: ada.auth });
    expect(await signalled()).toEqual([MINE]);
    await call(`/items/${item.id}/restore`, { method: 'POST', auth: ada.auth });
    expect(await signalled()).toEqual([MINE]);

    const copy = await body<{ item: Item }>(
      await call(`/items/${item.id}/copy`, { method: 'POST', auth: ada.auth, body: {} }),
    );
    expect(await signalled()).toEqual([MINE]);

    // Into a team and out again: the owner's mirror hears of both.
    await call(`/items/${copy.item.id}`, {
      method: 'PATCH',
      auth: ada.auth,
      body: { teamId: 'team_1' },
    });
    expect(await signalled()).toEqual([MINE]);
    // Changes to a team's item are not My Work's.
    await call(`/items/${copy.item.id}`, { method: 'PATCH', auth: ada.auth, body: { title: 'T' } });
    expect(await signalled()).toEqual([]);
    await call(`/items/${copy.item.id}`, {
      method: 'PATCH',
      auth: ada.auth,
      body: { teamId: null },
    });
    expect(await signalled()).toEqual([MINE]);

    // A content save that moves updatedAt on, and one that arrives late.
    const push = (updatedAt: number) =>
      call(`/app/items/${item.id}/summary`, {
        method: 'PUT',
        auth: 'lp-key',
        headers: { 'X-Index-App': 'liveplanner' },
        body: { summary: { elements: 1 }, updatedAt },
      });
    expect((await push(Date.now() + 60_000)).status).toBe(204);
    expect(await signalled()).toEqual([MINE]);
    expect((await push(1)).status).toBe(204);
    expect(await signalled()).toEqual([]);

    await call(`/folders/${folder.folder.id}`, { method: 'DELETE', auth: ada.auth });
    expect(await signalled()).toEqual([MINE]);

    await call(`/items/${item.id}?permanent=true`, { method: 'DELETE', auth: ada.auth });
    expect(await signalled()).toEqual([MINE]);

    await call(`/items/${copy.item.id}`, { method: 'DELETE', auth: ada.auth });
    expect(await signalled()).toEqual([MINE]);
    await call('/trash', { method: 'DELETE', auth: ada.auth });
    expect(await signalled()).toEqual([MINE]);
  });

  // Work Tracker 1779: a move and a delete for good leave updatedAt alone, so the signal names the item.
  it('names the items a request moved or deleted for good while live, and no others', async () => {
    driveCalls.length = 0;
    const ada = await person('user_a', { teams: [{ id: 'team_1' }] });
    await flagSpace(MINE);
    const item = await makeItem(ada.auth);
    const folder = await body<{ folder: Folder }>(
      await call('/folders', { method: 'POST', auth: ada.auth, body: { name: 'F' } }),
    );
    await settle();
    driveCalls.length = 0;
    const named = async () => {
      await settle();
      const ids = driveCalls.map((c) => c.body.itemIds ?? null);
      driveCalls.length = 0;
      return ids;
    };
    const patch = (id: string, patchBody: unknown) =>
      call(`/items/${id}`, { method: 'PATCH', auth: ada.auth, body: patchBody });

    // Between folders, and back to the top.
    await patch(item.id, { folderId: folder.folder.id });
    expect(await named()).toEqual([[item.id]]);
    await patch(item.id, { folderId: null });
    expect(await named()).toEqual([[item.id]]);
    // A rename moves updatedAt on: what changed shows it.
    await patch(item.id, { title: 'Renamed' });
    expect(await named()).toEqual([null]);
    // Into a team and out again.
    await patch(item.id, { teamId: 'team_1' });
    expect(await named()).toEqual([[item.id]]);
    await patch(item.id, { teamId: null });
    expect(await named()).toEqual([[item.id]]);
    // Archived: out of its folder, updatedAt untouched.
    const archived = await makeItem(ada.auth);
    await settle();
    driveCalls.length = 0;
    await call(`/items/${archived.id}/archive`, { method: 'POST', auth: ada.auth });
    expect(await named()).toEqual([[archived.id]]);
    // Deleted for good while live; one from the Trash, and the Trash emptied, the read of the Trash shows.
    await call(`/items/${item.id}?permanent=true`, { method: 'DELETE', auth: ada.auth });
    expect(await named()).toEqual([[item.id]]);
    const trashed = await makeItem(ada.auth);
    await call(`/items/${trashed.id}`, { method: 'DELETE', auth: ada.auth });
    await settle();
    driveCalls.length = 0;
    await call(`/items/${trashed.id}?permanent=true`, { method: 'DELETE', auth: ada.auth });
    expect(await named()).toEqual([null]);
  });

  it('asks for a whole read past DRIVE_SIGNAL_ITEMS_MAX ids, or when told to', async () => {
    driveCalls.length = 0;
    await flagSpace(MINE);
    const many = new Set(Array.from({ length: DRIVE_SIGNAL_ITEMS_MAX + 1 }, (_, i) => `i${i}`));
    await sendDriveSignals(h.db.env, new Map([[MINE, many]]), 5);
    expect(driveCalls.map((c) => c.body)).toEqual([{ teamId: MINE, at: 5, full: true }]);
    driveCalls.length = 0;
    await sendDriveSignals(h.db.env, [MINE, MINE], 6, { full: true });
    expect(driveCalls.map((c) => c.body)).toEqual([{ teamId: MINE, at: 6, full: true }]);
    driveCalls.length = 0;
    await sendDriveSignals(h.db.env, new Map([[MINE, new Set(['i1'])]]), 7);
    expect(driveCalls.map((c) => c.body)).toEqual([{ teamId: MINE, at: 7, itemIds: ['i1'] }]);
    driveCalls.length = 0;
  });

  it('sends nothing for a space not flagged or a guest, and nothing without the binding', async () => {
    driveCalls.length = 0;
    const eve = await person('user_e');
    const item = await makeItem(eve.auth);
    await call(`/items/${item.id}`, { method: 'PATCH', auth: eve.auth, body: { title: 'x' } });
    expect(await signalled()).toEqual([]);
    await flagSpace('my_guest_1');
    await sendDriveSignals(h.db.env, ['my_guest_1']);
    expect(await signalled()).toEqual([]);

    await flagSpace('my_user_e');
    const env = { ...h.db.env, DRIVE: undefined };
    await call(`/items/${item.id}`, { method: 'PATCH', auth: eve.auth, body: { title: 'y' }, env });
    await call('/items', { method: 'POST', auth: eve.auth, body: { app: 'liveplanner' }, env });
    expect(await signalled()).toEqual([]);
  });

  it('logs a failed call and answers the write as usual', async () => {
    driveCalls.length = 0;
    driveAnswer = () => new Response(null, { status: 500 });
    await flagSpace(MINE);
    const ada = await person('user_a');
    const res = await call('/items', {
      method: 'POST',
      auth: ada.auth,
      body: { app: 'liveplanner' },
    });
    expect(res.status).toBe(201);
    expect(await signalled()).toEqual([MINE]);
    driveAnswer = () => new Response(null, { status: 202 });
  });

  it('signals each flagged space once from the daily sweep', async () => {
    driveCalls.length = 0;
    await flagSpace(MINE);
    const ada = await person('user_a');
    const eve = await person('user_e');
    const a1 = await makeItem(ada.auth);
    const a2 = await makeItem(ada.auth);
    const e1 = await makeItem(eve.auth);
    await settle();
    driveCalls.length = 0;
    const longAgo = Date.now() - 40 * 86_400_000;
    h.db.sql
      .prepare('UPDATE items SET trashed_at = ? WHERE id IN (?, ?, ?)')
      .run(longAgo, a1.id, a2.id, e1.id);
    expect((await sweep(h.db.env)).purged).toBe(3);
    expect(await signalled()).toEqual([MINE]);
  });
});

// A team's: its work, read only; its flag with its audit rows; and its change signal.
const asTeamMirror = (path: string, options: { method?: string; body?: unknown } = {}) =>
  asDrive(path, { ...options, headers: { 'X-Index-Drive-Team': 'team_1' } });

const teamFlag = (method: string, flagBody?: unknown, key = 'drive-key') =>
  call('/app/teams/team_1/drive', {
    method,
    auth: key,
    ...(flagBody !== undefined ? { body: flagBody } : {}),
  });

const auditRows = () =>
  h.db.sql
    .prepare('SELECT team_id, type, app, actor_id, detail FROM team_audit_events ORDER BY rowid')
    .all();

describe('the Drive sync of a team', () => {
  it('reads that team’s items, folders and Trash, and nothing of the admin’s own', async () => {
    const ada = await person('user_a', { teams: [{ id: 'team_1' }, { id: 'team_2' }] });
    const teamItem = await makeItem(ada.auth, { teamId: 'team_1', title: 'Team plan' });
    const binned = await makeItem(ada.auth, { teamId: 'team_1', title: 'Old' });
    await call(`/items/${binned.id}`, { method: 'DELETE', auth: ada.auth });
    const other = await makeItem(ada.auth, { teamId: 'team_2', title: 'Other team' });
    const own = await makeItem(ada.auth, { title: 'Mine' });
    await call('/folders', {
      method: 'POST',
      auth: ada.auth,
      body: { name: 'T', teamId: 'team_1' },
    });
    await call('/folders', { method: 'POST', auth: ada.auth, body: { name: 'Mine' } });

    const items = await body<{ items: Item[] }>(await asTeamMirror('/items?team=team_1'));
    expect(items.items.map((i) => i.id)).toEqual([teamItem.id]);
    // Whatever the query names, the list is the team's.
    const unnamed = await body<{ items: Item[] }>(await asTeamMirror('/items'));
    expect(unnamed.items.map((i) => i.id)).toEqual([teamItem.id]);
    const trash = await body<{ items: Item[] }>(await asTeamMirror('/trash?team=team_1'));
    expect(trash.items.map((i) => i.id)).toEqual([binned.id]);
    const folders = await body<{ folders: Folder[] }>(await asTeamMirror('/folders'));
    expect(folders.folders.map((f) => f.name)).toEqual(['T']);
    expect((await asTeamMirror(`/items/${teamItem.id}`)).status).toBe(200);
    expect((await asTeamMirror(`/items/${other.id}`)).status).toBe(404);
    expect((await asTeamMirror(`/items/${own.id}`)).status).toBe(404);
  });

  it('never writes: every other method answers 404', async () => {
    const ada = await person('user_a', { teams: [{ id: 'team_1' }] });
    const teamItem = await makeItem(ada.auth, { teamId: 'team_1' });
    const rename = await asTeamMirror(`/items/${teamItem.id}`, {
      method: 'PATCH',
      body: { title: 'x' },
    });
    expect(rename.status).toBe(404);
    expect((await asTeamMirror(`/items/${teamItem.id}`, { method: 'DELETE' })).status).toBe(404);
    const made = await asTeamMirror('/folders', {
      method: 'POST',
      body: { name: 'N', teamId: 'team_1' },
    });
    expect(made.status).toBe(404);
  });

  it('refuses a malformed team, and a request without the mirror’s key', async () => {
    const bad = await asDrive('/items', { headers: { 'X-Index-Drive-Team': 'team_1,team_2' } });
    expect(bad.status).toBe(401);
    const wrongKey = await asDrive('/items', {
      key: 'lp-key',
      headers: { 'X-Index-Drive-Team': 'team_1' },
    });
    expect(wrongKey.status).toBe(401);
  });
});

describe('a team’s Drive flag', () => {
  it('is set and cleared with its audit row in one batch, and a rename is logged', async () => {
    expect((await teamFlag('PUT', { actorId: 'user_a', folderName: 'Acme' })).status).toBe(204);
    // Set again (a reconnect): the flag keeps its first moment, and the reconnect is logged too.
    expect((await teamFlag('PUT', { actorId: 'user_a', folderName: 'Acme' })).status).toBe(204);
    expect(h.db.sql.prepare('SELECT team_id FROM drive_teams').all()).toEqual([
      { team_id: 'team_1' },
    ]);
    const renamed = await teamFlag('PATCH', {
      actorId: 'user_b',
      folderName: 'Acme Drive',
      from: 'Acme',
    });
    expect(renamed.status).toBe(204);
    expect((await teamFlag('DELETE', { actorId: 'user_b', folderName: 'Acme Drive' })).status).toBe(
      204,
    );
    expect(h.db.sql.prepare('SELECT team_id FROM drive_teams').all()).toEqual([]);
    const rows = auditRows() as { type: string; actor_id: string; detail: string }[];
    expect(rows.map((r) => [r.type, r.actor_id, JSON.parse(r.detail)])).toEqual([
      ['drive_connected', 'user_a', { folder: 'Acme' }],
      ['drive_connected', 'user_a', { folder: 'Acme' }],
      ['drive_folder_changed', 'user_b', { folder: 'Acme Drive', from: 'Acme' }],
      ['drive_disconnected', 'user_b', { folder: 'Acme Drive' }],
    ]);
  });

  it('logs a pause and a resume, a stop with why, and nothing for a quiet flag', async () => {
    const by = { actorId: 'user_a', folderName: 'Acme' };
    const send = async (method: string, more: object) =>
      expect((await teamFlag(method, { ...by, ...more })).status).toBe(204);
    await send('PUT', { quiet: true });
    expect(auditRows()).toEqual([]);
    expect(h.db.sql.prepare('SELECT team_id FROM drive_teams').all()).toHaveLength(1);
    await send('PATCH', { paused: true });
    await send('PATCH', { paused: false });
    expect(h.db.sql.prepare('SELECT team_id FROM drive_teams').all()).toHaveLength(1);
    await send('DELETE', { stopped: 'left' });
    await send('DELETE', { stopped: 'closed' });
    expect((await teamFlag('DELETE', { ...by, stopped: 'bored' })).status).toBe(400);
    expect(h.db.sql.prepare('SELECT team_id FROM drive_teams').all()).toEqual([]);
    const rows = auditRows() as { type: string; detail: string }[];
    expect(rows.map((r) => [r.type, JSON.parse(r.detail)])).toEqual([
      ['drive_paused', { folder: 'Acme' }],
      ['drive_resumed', { folder: 'Acme' }],
      ['drive_stopped', { folder: 'Acme', reason: 'left' }],
      ['drive_stopped', { folder: 'Acme', reason: 'closed' }],
    ]);
  });

  it('refuses another key, a bad team, a bad body and another method', async () => {
    const ok = { actorId: 'user_a', folderName: 'Acme' };
    expect((await teamFlag('PUT', ok, 'lp-key')).status).toBe(401);
    expect(
      (await call('/app/teams/a:b/drive', { method: 'PUT', auth: 'drive-key', body: ok })).status,
    ).toBe(400);
    expect((await teamFlag('PUT', { actorId: 'user_a' })).status).toBe(400);
    expect((await teamFlag('PUT', { actorId: 'user_a', folderName: '  ' })).status).toBe(400);
    expect((await teamFlag('PUT', { actorId: 'user_a', folderName: 'x'.repeat(101) })).status).toBe(
      400,
    );
    expect((await teamFlag('PUT', { actorId: 'a:b', folderName: 'Acme' })).status).toBe(400);
    expect((await teamFlag('PATCH', ok)).status).toBe(400);
    expect((await teamFlag('POST', ok)).status).toBe(404);
    expect(auditRows()).toEqual([]);
  });

  type Stands = 'admin' | 'member' | 'none' | null;
  const standing = (
    space: string,
    who: string,
    stands: (person: string, space: string) => Promise<Stands>,
    names?: () => Promise<ReadonlyMap<string, string> | null>,
    included?: () => Promise<boolean | null>,
  ) =>
    handleTeamDriveFlag(
      new Request(`https://index/app/teams/${space}/drive?person=${who}${names ? '&name=1' : ''}`, {
        headers: { authorization: 'Bearer drive-key' },
      }),
      h.db.env,
      space,
      stands,
      names,
      included,
    );

  type Account = NonNullable<Parameters<typeof handleTeamDriveFlag>[6]>;
  // Ada of her own My Work.
  const owner = (
    account: Account,
    stands: (person: string, space: string) => Promise<Stands>,
    names?: () => Promise<ReadonlyMap<string, string> | null>,
  ) =>
    handleTeamDriveFlag(
      new Request(`https://index/app/teams/${MINE}/drive?person=user_a${names ? '&name=1' : ''}`, {
        headers: { authorization: 'Bearer drive-key' },
      }),
      h.db.env,
      MINE,
      stands,
      names,
      undefined,
      account,
    );

  it('answers whether it has a sync, and whether a person runs it or is only in it now', async () => {
    const stands = async (person: string): Promise<Stands> =>
      person === 'user_a' ? 'admin' : person === 'user_m' ? 'member' : 'none';
    // With Pro off every space has it (`included`).
    expect(await body(await standing('team_1', 'user_a', stands))).toEqual({
      mirrored: false,
      admin: true,
      member: true,
      included: true,
    });
    await teamFlag('PUT', { actorId: 'user_a', folderName: 'Acme' });
    const now = async (person: string, by = stands) => body(await standing('team_1', person, by));
    expect(await now('user_m')).toMatchObject({ mirrored: true, admin: false, member: true });
    expect(await now('user_x')).toMatchObject({ mirrored: true, admin: false, member: false });
    expect(await now('user_a', async () => null)).toMatchObject({ admin: null, member: null });
    expect((await standing('team_1', 'guest_1', stands)).status).toBe(400);
    expect((await standing('team_1', '', stands)).status).toBe(400);
    // With the name, when asked: accounts' name now, or null.
    const named = async (names: () => Promise<ReadonlyMap<string, string> | null>) =>
      body(await standing('team_1', 'user_a', stands, names));
    const ada = new Map([['user_a', 'Ada Lovelace']]);
    expect(await named(async () => ada)).toMatchObject({ name: 'Ada Lovelace' });
    expect(await named(async () => null)).toMatchObject({ name: null });
  });

  it('takes a My Work’s owner as running it, shared or not, asking accounts how anyone else stands in it', async () => {
    const asked: string[] = [];
    const stands = async (person: string, space: string): Promise<Stands> => (
      asked.push(`${person} ${space}`),
      'none'
    );
    const open: Account = async () => ({ name: 'Ada' });
    expect(await body(await owner(open, stands))).toMatchObject({ admin: true, member: true });
    expect(asked).toEqual([]);
    expect(await body(await standing(MINE, 'user_b', stands))).toMatchObject({ admin: false });
    expect(asked).toEqual([`user_b ${MINE}`]);
  });

  // A stop that was missed (accounts' old code during a deploy, a connect landing as the account closed) ends here.
  it('answers that a My Work’s owner is out of it once their account is closed, and unknown while accounts can’t say', async () => {
    let calls = 0;
    const account =
      (now: Awaited<ReturnType<Account>>): Account =>
      async () => {
        calls += 1;
        return now;
      };
    const none = async (): Promise<Stands> => 'none';
    expect(await body(await owner(account('none'), none))).toMatchObject({
      admin: false,
      member: false,
    });
    expect(await body(await owner(account(null), none))).toMatchObject({
      admin: null,
      member: null,
    });
    // An account with no name of its own is still an account.
    expect(await body(await owner(account({ name: null }), none))).toMatchObject({ admin: true });
    expect(calls).toBe(3);
    // One read of accounts for both, when the name is asked for too.
    const named = await owner(account({ name: 'Ada' }), none, async () => {
      throw new Error('asked twice');
    });
    expect(await body(named)).toMatchObject({ admin: true, name: 'Ada' });
    expect(calls).toBe(4);
  });

  it('reads the account as accounts answers it: there, named or not; gone only when it says so', async () => {
    let answer: () => Response = () => Response.json({});
    const asked: unknown[] = [];
    const env = {
      ...h.db.env,
      MERGE_KEY: 'merge',
      ACCOUNTS_URL: 'https://accounts.test',
      ACCOUNTS: {
        fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
          const request = new Request(input as RequestInfo, init);
          asked.push([new URL(request.url).pathname, await request.json()]);
          return answer();
        },
      } as unknown as Fetcher,
    };
    const account = accountsAccount(env);
    const people = (list: unknown) => () => Response.json({ people: list });
    answer = people([{ id: 'user_a', name: 'Ada' }]);
    expect(await account('user_a')).toEqual({ name: 'Ada' });
    answer = people([{ id: 'user_a', name: null }]);
    expect(await account('user_a')).toEqual({ name: null });
    answer = people([]);
    expect(await account('user_a')).toBe('none');
    expect(asked[0]).toEqual(['/api/account/index/people', { ids: ['user_a'] }]);
    const unsure: (() => Response)[] = [
      () => new Response(null, { status: 503 }),
      () => Response.json({}),
      () => new Response('not json'),
      () => {
        throw new Error('down');
      },
    ];
    for (answer of unsure) expect(await account('user_a')).toBeNull();
    expect(await accountsAccount({ ...env, MERGE_KEY: ' ' })('user_a')).toBeNull();
  });

  // Work Tracker 1973: the sync is Pro's, read from the space's tier now.
  it('answers whether the space’s tier has it, from the subscription service', async () => {
    const admin = async (): Promise<Stands> => 'admin';
    for (const has of [false, null]) {
      const res = await standing('team_1', 'user_a', admin, undefined, async () => has);
      expect(await body(res)).toMatchObject({ included: has });
    }
  });
});

describe('whether a space has Google Drive sync', () => {
  it('is Pro’s alone with Pro on, each space by its own tier, every space’s with it off, and unknown in an outage', async () => {
    forgetEntitlementsForTests();
    const fake = fakeSubscription({ 't:team_paid': 'pro', 't:my_user_paid': 'pro' });
    const on = {
      ...h.db.env,
      PRO_ENABLED: 'true',
      SUBSCRIPTION_KEY: 'platform-key',
      SUBSCRIPTION: fake.fetcher,
    };
    expect(await driveIncluded(on)('team_paid')).toBe(true);
    expect(await driveIncluded(on)('team_free')).toBe(false);
    expect(await driveIncluded(on)('my_user_paid')).toBe(true);
    expect(await driveIncluded(on)('my_user_free')).toBe(false);
    // Pro in one space never reaches another.
    expect(await driveIncluded(on)('user_paid')).toBe(false);
    expect(await driveIncluded(on)('my_team_paid')).toBe(false);
    expect(fake.calls.map((c) => c.body['owner'])).toEqual([
      't:team_paid',
      't:team_free',
      't:my_user_paid',
      't:my_user_free',
      't:user_paid',
      't:my_team_paid',
    ]);
    const off = { ...h.db.env, PRO_ENABLED: 'false' };
    expect(await driveIncluded(off)('team_free')).toBe(true);
    expect(await driveIncluded(off)('my_user_free')).toBe(true);
    forgetEntitlementsForTests();
    const down = {
      ...on,
      SUBSCRIPTION: { fetch: async () => new Response(null, { status: 503 }) },
    } as typeof on;
    expect(await driveIncluded(down)('team_free')).toBeNull();
    expect(await driveIncluded(down)('my_user_free')).toBeNull();
    forgetEntitlementsForTests();
  });
});

describe('a team’s change signal', () => {
  it('tells a flagged team’s mirror of its items and folders, and both sides of a move', async () => {
    driveCalls.length = 0;
    const ada = await person('user_a', { teams: [{ id: 'team_1' }] });
    const who = async () => {
      await settle();
      const out = driveCalls.map((c) => c.body.teamId);
      driveCalls.length = 0;
      return out;
    };
    // No flag: nothing is sent.
    await makeItem(ada.auth, { teamId: 'team_1' });
    expect(await who()).toEqual([]);

    await teamFlag('PUT', { actorId: 'user_a', folderName: 'Acme' });
    await flagSpace(MINE);
    const item = await makeItem(ada.auth, { teamId: 'team_1' });
    expect(await who()).toEqual(['team_1']);
    await call(`/items/${item.id}`, { method: 'PATCH', auth: ada.auth, body: { title: 'R' } });
    await settle();
    expect(driveCalls[0]!.body).toEqual({ teamId: 'team_1', at: expect.any(Number) });
    driveCalls.length = 0;
    await call('/folders', {
      method: 'POST',
      auth: ada.auth,
      body: { name: 'T', teamId: 'team_1' },
    });
    expect(await who()).toEqual(['team_1']);
    // Out of the team, then back: each side hears of it, the item named.
    await call(`/items/${item.id}`, { method: 'PATCH', auth: ada.auth, body: { teamId: null } });
    await settle();
    expect(driveCalls.map((c) => c.body).sort((a, b) => a.teamId.localeCompare(b.teamId))).toEqual([
      { teamId: MINE, at: expect.any(Number), itemIds: [item.id] },
      { teamId: 'team_1', at: expect.any(Number), itemIds: [item.id] },
    ]);
    driveCalls.length = 0;
    await call(`/items/${item.id}`, {
      method: 'PATCH',
      auth: ada.auth,
      body: { teamId: 'team_1' },
    });
    expect((await who()).sort()).toEqual([MINE, 'team_1']);
    // A content save of a team item.
    const push = await call(`/app/items/${item.id}/summary`, {
      method: 'PUT',
      auth: 'lp-key',
      headers: { 'X-Index-App': 'liveplanner' },
      body: { summary: { elements: 1 }, updatedAt: Date.now() + 60_000 },
    });
    expect(push.status).toBe(204);
    expect(await who()).toEqual(['team_1']);
    // The team's Trash emptied.
    await call(`/items/${item.id}`, { method: 'DELETE', auth: ada.auth });
    expect(await who()).toEqual(['team_1']);
    await call('/trash?team=team_1', { method: 'DELETE', auth: ada.auth });
    expect(await who()).toEqual(['team_1']);
  });
});
