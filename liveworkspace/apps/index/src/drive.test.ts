// The Google Drive mirror's side of the index (liveworkspace/docs/specs/005-drive/drive.md "Contracts > The index"): its key acting
// for a person on their personal items only, in every app; the drive_mirrored flag; and the change signal.
import type { Folder, Item, ShareLink } from '@liveworkspace/index-client';
import { forgetEntitlementsForTests } from '@liveworkspace/subscription';
import { fakeSubscription } from '@liveworkspace/subscription/testing';
import { describe, expect, it } from 'vitest';
import {
  DRIVE_SIGNAL_ITEMS_MAX,
  handleDriveFlag,
  handleTeamDriveFlag,
  personDriveIncluded,
  sendDriveSignals,
  teamDriveIncluded,
} from './drive';
import { sweep } from './purge';
import { body, call, h, makeItem, person, settle, useHarness } from './test-support';

type DriveCall = {
  url: string;
  headers: Headers;
  body: { personId?: string; teamId?: string; at: number; itemIds?: string[]; full?: boolean };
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

const flag = (personId: string, method: string, key = 'drive-key') =>
  call(`/app/people/${personId}/drive`, { method, auth: key });

// Every signal so far, after the responses' waitUntil work; cleared for the next step.
async function signalled(): Promise<string[]> {
  await settle();
  const people = driveCalls.map((c) => c.body.personId ?? `team:${c.body.teamId}`);
  driveCalls.length = 0;
  return people;
}

describe('the Drive mirror acting for a person', () => {
  it('lists their personal items in every app, an app filter still applying', async () => {
    const ada = await person('user_a', { teams: [{ id: 'team_1' }] });
    const eve = await person('user_e');
    const plan = await makeItem(ada.auth, { title: 'Plan' });
    const canvas = await makeItem(ada.auth, { app: 'livediagram', title: 'Canvas' });
    await makeItem(ada.auth, { teamId: 'team_1', title: 'Team plan' });
    // An item shared with them, opened through its link: Shared with me, never the mirror's.
    const theirs = await makeItem(eve.auth);
    const link = await body<{ link: ShareLink }>(
      await call(`/items/${theirs.id}/share`, { method: 'POST', auth: eve.auth, body: {} }),
    );
    expect((await call(`/share/${link.link.code}`, { auth: ada.auth })).status).toBe(200);

    const all = await body<{ items: Item[] }>(await asDrive('/items'));
    expect(all.items.map((i) => i.id).sort()).toEqual([plan.id, canvas.id].sort());
    const one = await body<{ items: Item[] }>(await asDrive('/items?app=livediagram'));
    expect(one.items.map((i) => i.id)).toEqual([canvas.id]);
    const some = await body<{ items: Item[] }>(await asDrive('/items?apps=liveplanner'));
    expect(some.items.map((i) => i.id)).toEqual([plan.id]);
    // Views that reach links stay personal; Shared with me isn't the mirror's to read.
    const search = await body<{ items: Item[] }>(await asDrive('/items?view=search'));
    expect(search.items.map((i) => i.id).sort()).toEqual([plan.id, canvas.id].sort());
    const shared = await body<{ items: Item[] }>(await asDrive('/items?view=shared'));
    expect(shared.items).toEqual([]);
    expect((await asDrive('/shared')).status).toBe(404);
    expect((await asDrive(`/items/${theirs.id}`)).status).toBe(404);
    // A team asked for by name is refused, as for anyone not in it.
    expect((await asDrive('/items?team=team_1')).status).toBe(403);
  });

  it('answers a team item as missing, to read and to write, whatever teams it names', async () => {
    const ada = await person('user_a', { teams: [{ id: 'team_1' }] });
    const team = await makeItem(ada.auth, { teamId: 'team_1' });
    const own = await makeItem(ada.auth);
    const teams = { 'X-Index-Teams': 'team_1' };
    expect((await asDrive(`/items/${team.id}`, { headers: teams })).status).toBe(404);
    expect(
      (await asDrive(`/items/${team.id}`, { method: 'PATCH', body: { title: 'x' } })).status,
    ).toBe(404);
    expect((await asDrive(`/items/${team.id}`, { method: 'DELETE' })).status).toBe(404);
    expect((await asDrive(`/items/${team.id}/copy`, { method: 'POST', body: {} })).status).toBe(
      404,
    );
    // Nor can it move their own into a team, or make one there.
    const move = await asDrive(`/items/${own.id}`, {
      method: 'PATCH',
      body: { teamId: 'team_1' },
      headers: teams,
    });
    expect(move.status).toBe(403);
    const made = await asDrive('/items', {
      method: 'POST',
      body: { app: 'livedesign', teamId: 'team_1' },
    });
    expect(made.status).toBe(403);
    // Its own item, in any app, is the person's to change.
    const renamed = await asDrive(`/items/${own.id}`, {
      method: 'PATCH',
      body: { title: 'Mirrored' },
    });
    expect((await body<{ item: Item }>(renamed)).item.title).toBe('Mirrored');
  });

  it('works in their own folder tree only', async () => {
    const ada = await person('user_a', { teams: [{ id: 'team_1' }] });
    const teamFolder = await body<{ folder: Folder }>(
      await call('/folders', {
        method: 'POST',
        auth: ada.auth,
        body: { name: 'T', teamId: 'team_1' },
      }),
    );
    const made = await asDrive('/folders', { method: 'POST', body: { name: 'Mine' } });
    expect(made.status).toBe(201);
    const listed = await body<{ folders: Folder[] }>(await asDrive('/folders'));
    expect(listed.folders.map((f) => f.name)).toEqual(['Mine']);
    expect(
      (await asDrive(`/folders/${teamFolder.folder.id}`, { method: 'PATCH', body: { name: 'x' } }))
        .status,
    ).toBe(404);
  });

  it('is refused for a guest (403), and without its key (401)', async () => {
    expect((await asDrive('/items', { personId: 'guest_123' })).status).toBe(403);
    expect((await asDrive('/items', { key: 'wrong' })).status).toBe(401);
    // An app's key is not the mirror's.
    expect((await asDrive('/items', { key: 'lp-key' })).status).toBe(401);
    expect((await asDrive('/items', { personId: 'link:ABCD' })).status).toBe(401);
    // Its key opens no other /app route.
    const ada = await person('user_a');
    const item = await makeItem(ada.auth);
    const push = await call(`/app/items/${item.id}/summary`, {
      method: 'PUT',
      auth: 'drive-key',
      headers: { 'X-Index-App': 'drive' },
      body: { summary: {}, updatedAt: 1 },
    });
    expect(push.status).toBe(401);
  });
});

describe('the drive_mirrored flag', () => {
  it('is set, read and cleared with the mirror’s key only', async () => {
    expect(await body(await flag('user_a', 'GET'))).toEqual({ mirrored: false, included: true });
    expect((await flag('user_a', 'PUT')).status).toBe(204);
    expect((await flag('user_a', 'PUT')).status).toBe(204);
    expect(await body(await flag('user_a', 'GET'))).toEqual({ mirrored: true, included: true });
    expect((await flag('user_a', 'DELETE')).status).toBe(204);
    expect(await body(await flag('user_a', 'GET'))).toEqual({ mirrored: false, included: true });

    expect((await flag('user_a', 'PUT', 'lp-key')).status).toBe(401);
    expect((await flag('user_a', 'PUT', 'merge-key')).status).toBe(401);
    expect((await flag('guest_1', 'PUT')).status).toBe(403);
  });

  it('answers whether My Work has the sync, to the mirror’s key only', async () => {
    const asked: string[] = [];
    const read = (included: boolean | null, key = 'drive-key', personId = 'user_a') =>
      handleDriveFlag(
        new Request(`https://index/app/people/${personId}/drive`, {
          headers: { authorization: `Bearer ${key}` },
        }),
        h.db.env,
        personId,
        async (id) => (asked.push(id), included),
      );
    expect(await body(await read(false))).toEqual({ mirrored: false, included: false });
    expect(await body(await read(null))).toEqual({ mirrored: false, included: null });
    expect(asked).toEqual(['user_a', 'user_a']);
    // Through the router, no app's key and no person's token reads a person's plan.
    const ada = await person('user_a');
    for (const key of ['lp-key', 'merge-key', ada.auth])
      expect((await flag('user_a', 'GET', key)).status).toBe(401);
    expect((await read(true, 'lp-key')).status).toBe(401);
    expect((await read(true, 'drive-key', 'guest_1')).status).toBe(403);
    expect(asked).toHaveLength(2);
  });

  it('goes when the person is purged', async () => {
    await flag('user_a', 'PUT');
    const res = await call('/internal/purge-person', {
      method: 'POST',
      auth: 'merge-key',
      body: { personId: 'user_a' },
    });
    expect(res.status).toBe(200);
    await settle();
    expect(h.db.sql.prepare('SELECT * FROM drive_people').all()).toEqual([]);
  });
});

describe('the change signal', () => {
  it('tells the mirror of each kind of change to a flagged person’s own work, once a request', async () => {
    driveCalls.length = 0;
    driveAnswer = () => new Response(null, { status: 202 });
    const ada = await person('user_a', { teams: [{ id: 'team_1' }] });
    await flag('user_a', 'PUT');

    const item = await makeItem(ada.auth);
    expect(await signalled()).toEqual(['user_a']);

    // The call itself: the binding, the key, the person and when.
    await call(`/items/${item.id}`, { method: 'PATCH', auth: ada.auth, body: { title: 'One' } });
    await settle();
    expect(driveCalls).toHaveLength(1);
    expect(driveCalls[0]!.url).toBe('https://drive/app/changes');
    expect(driveCalls[0]!.headers.get('authorization')).toBe('Bearer drive-index-key');
    expect(driveCalls[0]!.body).toEqual({ personId: 'user_a', at: expect.any(Number) });
    driveCalls.length = 0;

    const folder = await body<{ folder: Folder }>(
      await call('/folders', { method: 'POST', auth: ada.auth, body: { name: 'F' } }),
    );
    expect(await signalled()).toEqual(['user_a']);
    await call(`/folders/${folder.folder.id}`, {
      method: 'PATCH',
      auth: ada.auth,
      body: { name: 'G' },
    });
    expect(await signalled()).toEqual(['user_a']);

    // A rename and a move in one request: one call.
    await call(`/items/${item.id}`, {
      method: 'PATCH',
      auth: ada.auth,
      body: { title: 'Two', folderId: folder.folder.id },
    });
    expect(await signalled()).toEqual(['user_a']);

    await call(`/items/${item.id}`, { method: 'DELETE', auth: ada.auth });
    expect(await signalled()).toEqual(['user_a']);
    await call(`/items/${item.id}/restore`, { method: 'POST', auth: ada.auth });
    expect(await signalled()).toEqual(['user_a']);

    const copy = await body<{ item: Item }>(
      await call(`/items/${item.id}/copy`, { method: 'POST', auth: ada.auth, body: {} }),
    );
    expect(await signalled()).toEqual(['user_a']);

    // Into a team and out again: the owner's mirror hears of both.
    await call(`/items/${copy.item.id}`, {
      method: 'PATCH',
      auth: ada.auth,
      body: { teamId: 'team_1' },
    });
    expect(await signalled()).toEqual(['user_a']);
    // Changes to a team's item are not the mirror's.
    await call(`/items/${copy.item.id}`, { method: 'PATCH', auth: ada.auth, body: { title: 'T' } });
    expect(await signalled()).toEqual([]);
    await call(`/items/${copy.item.id}`, {
      method: 'PATCH',
      auth: ada.auth,
      body: { teamId: null },
    });
    expect(await signalled()).toEqual(['user_a']);

    // A content save that moves updatedAt on, and one that arrives late.
    const push = (updatedAt: number) =>
      call(`/app/items/${item.id}/summary`, {
        method: 'PUT',
        auth: 'lp-key',
        headers: { 'X-Index-App': 'liveplanner' },
        body: { summary: { elements: 1 }, updatedAt },
      });
    expect((await push(Date.now() + 60_000)).status).toBe(204);
    expect(await signalled()).toEqual(['user_a']);
    expect((await push(1)).status).toBe(204);
    expect(await signalled()).toEqual([]);

    await call(`/folders/${folder.folder.id}`, { method: 'DELETE', auth: ada.auth });
    expect(await signalled()).toEqual(['user_a']);

    await call(`/items/${item.id}?permanent=true`, { method: 'DELETE', auth: ada.auth });
    expect(await signalled()).toEqual(['user_a']);

    await call(`/items/${copy.item.id}`, { method: 'DELETE', auth: ada.auth });
    expect(await signalled()).toEqual(['user_a']);
    await call('/trash', { method: 'DELETE', auth: ada.auth });
    expect(await signalled()).toEqual(['user_a']);
  });

  // Work Tracker 1779: a move and a delete for good leave updatedAt alone, so the signal names the item.
  it('names the items a request moved or deleted for good while live, and no others', async () => {
    driveCalls.length = 0;
    const ada = await person('user_a', { teams: [{ id: 'team_1' }] });
    await flag('user_a', 'PUT');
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
    await flag('user_a', 'PUT');
    const many = new Set(Array.from({ length: DRIVE_SIGNAL_ITEMS_MAX + 1 }, (_, i) => `i${i}`));
    await sendDriveSignals(h.db.env, new Map([['user_a', many]]), 5);
    expect(driveCalls.map((c) => c.body)).toEqual([{ personId: 'user_a', at: 5, full: true }]);
    driveCalls.length = 0;
    await sendDriveSignals(h.db.env, ['user_a', 'user_a'], 6, { full: true });
    expect(driveCalls.map((c) => c.body)).toEqual([{ personId: 'user_a', at: 6, full: true }]);
    driveCalls.length = 0;
    await sendDriveSignals(h.db.env, new Map([['user_a', new Set(['i1'])]]), 7);
    expect(driveCalls.map((c) => c.body)).toEqual([{ personId: 'user_a', at: 7, itemIds: ['i1'] }]);
    driveCalls.length = 0;
  });

  it('reaches the mirror for its own writes as the person too', async () => {
    driveCalls.length = 0;
    await flag('user_a', 'PUT');
    const made = await asDrive('/items', { method: 'POST', body: { app: 'livedocuments' } });
    expect(made.status).toBe(201);
    expect(await signalled()).toEqual(['user_a']);
  });

  it('sends nothing for someone not flagged, and nothing without the binding', async () => {
    driveCalls.length = 0;
    const eve = await person('user_e');
    const item = await makeItem(eve.auth);
    await call(`/items/${item.id}`, { method: 'PATCH', auth: eve.auth, body: { title: 'x' } });
    expect(await signalled()).toEqual([]);

    await flag('user_e', 'PUT');
    const env = { ...h.db.env, DRIVE: undefined };
    await call(`/items/${item.id}`, { method: 'PATCH', auth: eve.auth, body: { title: 'y' }, env });
    await call('/items', { method: 'POST', auth: eve.auth, body: { app: 'liveplanner' }, env });
    expect(await signalled()).toEqual([]);
  });

  it('logs a failed call and answers the write as usual', async () => {
    driveCalls.length = 0;
    driveAnswer = () => new Response(null, { status: 500 });
    await flag('user_a', 'PUT');
    const ada = await person('user_a');
    const res = await call('/items', {
      method: 'POST',
      auth: ada.auth,
      body: { app: 'liveplanner' },
    });
    expect(res.status).toBe(201);
    expect(await signalled()).toEqual(['user_a']);
    driveAnswer = () => new Response(null, { status: 202 });
  });

  it('signals each flagged owner once from the daily sweep', async () => {
    driveCalls.length = 0;
    await flag('user_a', 'PUT');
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
    expect(await signalled()).toEqual(['user_a']);
  });
});

// A team's mirror (liveworkspace/docs/specs/005-drive/drive.md "A team's mirror"): the index reads a team's work for
// it, read-only; the team's flag with its audit rows; and the team's change signal.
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

describe('the Drive mirror acting for a team', () => {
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

  it('answers whether the team is mirrored and whether a person runs it now', async () => {
    const asked: string[] = [];
    const runs = async (id: string): Promise<ReadonlySet<string> | null> => (
      asked.push(id),
      id === 'user_a' ? new Set(['team_1']) : new Set<string>()
    );
    const read = (person: string, admins = runs) =>
      handleTeamDriveFlag(
        new Request(`https://index/app/teams/team_1/drive?person=${person}`, {
          headers: { authorization: 'Bearer drive-key' },
        }),
        h.db.env,
        'team_1',
        admins,
      );
    // With Pro off every team has its mirror (`included`).
    expect(await body(await read('user_a'))).toEqual({
      mirrored: false,
      admin: true,
      included: true,
    });
    await teamFlag('PUT', { actorId: 'user_a', folderName: 'Acme' });
    expect(await body(await read('user_a'))).toEqual({
      mirrored: true,
      admin: true,
      included: true,
    });
    expect(await body(await read('user_m'))).toEqual({
      mirrored: true,
      admin: false,
      included: true,
    });
    expect(await body(await read('user_a', async () => null))).toEqual({
      mirrored: true,
      admin: null,
      included: true,
    });
    expect(asked).toEqual(['user_a', 'user_a', 'user_m']);
    expect((await read('guest_1')).status).toBe(400);
    // With its name, when asked: accounts' name now, or null.
    const withName = (
      names: (ids: readonly string[]) => Promise<ReadonlyMap<string, string> | null>,
    ) =>
      handleTeamDriveFlag(
        new Request('https://index/app/teams/team_1/drive?person=user_a&name=1', {
          headers: { authorization: 'Bearer drive-key' },
        }),
        h.db.env,
        'team_1',
        runs,
        names,
      );
    expect(await body(await withName(async () => new Map([['user_a', 'Ada Lovelace']])))).toEqual({
      mirrored: true,
      admin: true,
      included: true,
      name: 'Ada Lovelace',
    });
    expect(await body(await withName(async () => null))).toEqual({
      mirrored: true,
      admin: true,
      included: true,
      name: null,
    });
    expect((await read('')).status).toBe(400);
  });

  // Work Tracker 1973: the mirror is Pro's, read from the team's tier now.
  it('answers whether the team’s tier has the mirror, from the subscription service', async () => {
    const read = (included: (teamId: string) => Promise<boolean | null>) =>
      handleTeamDriveFlag(
        new Request('https://index/app/teams/team_1/drive?person=user_a', {
          headers: { authorization: 'Bearer drive-key' },
        }),
        h.db.env,
        'team_1',
        async () => new Set(['team_1']),
        async () => null,
        included,
      );
    expect(await body(await read(async () => false))).toMatchObject({ included: false });
    expect(await body(await read(async () => null))).toMatchObject({ included: null });
  });
});

describe('whether a space has Google Drive sync', () => {
  it('is Pro’s alone with Pro on, each space by its own tier, every space’s with it off, and unknown in an outage', async () => {
    forgetEntitlementsForTests();
    const fake = fakeSubscription({ 't:team_paid': 'pro', 'p:user_paid': 'pro' });
    const on = {
      ...h.db.env,
      PRO_ENABLED: 'true',
      SUBSCRIPTION_KEY: 'platform-key',
      SUBSCRIPTION: fake.fetcher,
    };
    expect(await teamDriveIncluded(on)('team_paid')).toBe(true);
    expect(await teamDriveIncluded(on)('team_free')).toBe(false);
    expect(await personDriveIncluded(on)('user_paid')).toBe(true);
    expect(await personDriveIncluded(on)('user_free')).toBe(false);
    // Pro in one space never reaches another.
    expect(await teamDriveIncluded(on)('user_paid')).toBe(false);
    expect(await personDriveIncluded(on)('team_paid')).toBe(false);
    expect(fake.calls.map((c) => c.body['owner'])).toEqual([
      't:team_paid',
      't:team_free',
      'p:user_paid',
      'p:user_free',
      't:user_paid',
      'p:team_paid',
    ]);
    const off = { ...h.db.env, PRO_ENABLED: 'false' };
    expect(await teamDriveIncluded(off)('team_free')).toBe(true);
    expect(await personDriveIncluded(off)('user_free')).toBe(true);
    forgetEntitlementsForTests();
    const down = {
      ...on,
      SUBSCRIPTION: { fetch: async () => new Response(null, { status: 503 }) },
    } as typeof on;
    expect(await teamDriveIncluded(down)('team_free')).toBeNull();
    expect(await personDriveIncluded(down)('user_free')).toBeNull();
    forgetEntitlementsForTests();
  });
});

describe('a team’s change signal', () => {
  it('tells a flagged team’s mirror of its items and folders, and both sides of a move', async () => {
    driveCalls.length = 0;
    const ada = await person('user_a', { teams: [{ id: 'team_1' }] });
    const who = async () => {
      await settle();
      const out = driveCalls.map((c) => c.body.teamId ?? c.body.personId);
      driveCalls.length = 0;
      return out;
    };
    // No flag: nothing is sent.
    await makeItem(ada.auth, { teamId: 'team_1' });
    expect(await who()).toEqual([]);

    await teamFlag('PUT', { actorId: 'user_a', folderName: 'Acme' });
    await flag('user_a', 'PUT');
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
    expect(
      driveCalls.map((c) => c.body).sort((a, b) => (a.teamId ? -1 : b.teamId ? 1 : 0)),
    ).toEqual([
      { teamId: 'team_1', at: expect.any(Number), itemIds: [item.id] },
      { personId: 'user_a', at: expect.any(Number), itemIds: [item.id] },
    ]);
    driveCalls.length = 0;
    await call(`/items/${item.id}`, {
      method: 'PATCH',
      auth: ada.auth,
      body: { teamId: 'team_1' },
    });
    expect((await who()).sort()).toEqual(['team_1', 'user_a']);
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
