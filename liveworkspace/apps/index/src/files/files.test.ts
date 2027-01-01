// Uploaded files as items (liveworkspace/docs/specs/006-media/files.md, blueprints/items.md "Files"): where one may go, its
// name in its folder, who may do what with it, and what only an app's item has refused for it. Its bytes are media's, here
// a stand-in; the two together are accounts' test/files/lifecycle.test.ts.
import { INDEX_FILES_HEADER } from '@liveworkspace/index-client';
import { beforeEach, describe, expect, it } from 'vitest';
import { sweepEmpty } from '../purge';
import { body, call, h, makeItem, person, settle, useHarness } from '../test-support';
import { clearFreshTeamsForTests } from '../fresh-teams';

const MEDIA_KEY = 'media-key';
let mediaCalls: { method: string; path: string }[];
let mediaAnswer: () => Response;
useHarness({
  INDEX_KEY_MEDIA: MEDIA_KEY,
  INDEX_KEY_EXPORT: 'export-key',
  INDEX_KEY_DRIVE: 'drive-key',
  MEDIA: {
    fetch: async (url: string, init: RequestInit) => {
      mediaCalls.push({ method: init.method!, path: new URL(url).pathname.split('/files/')[1]! });
      return mediaAnswer();
    },
  } as unknown as Fetcher,
});

type Who = Awaited<ReturnType<typeof person>>;
const ADA = 'user_ada';
const TEAM = 'team_works';
let ada: Who;
beforeEach(async () => {
  mediaCalls = [];
  mediaAnswer = () => Response.json({ ok: true });
  // Accounts says she is in the team, when the index asks it again as the bytes have come.
  h.appAnswer = (c) =>
    c.url.endsWith('/index/teams')
      ? Response.json({
          teams:
            (c.body as { userId?: string }).userId === ADA
              ? [{ id: TEAM, name: 'Works', role: 'member' }]
              : [],
        })
      : new Response(null, { status: 200 });
  ada = await person(ADA, { teams: [{ id: TEAM }] });
});

const as = (who: Who | null, method: string, path: string, sent?: unknown, headers = {}) =>
  call(path, {
    method,
    auth: who?.auth,
    body: sent,
    headers: { [INDEX_FILES_HEADER]: '1', ...headers },
  });
const service = (path: string, sent: unknown, key = MEDIA_KEY) =>
  call(`/internal/${path}`, { method: 'POST', auth: key, body: sent });
let n = 0;
type Made = { id: string; title: string; folderId: string | null; [k: string]: unknown };
const make = async (name: string, more: Record<string, unknown> = {}): Promise<Made> => {
  const res = await service('files', {
    id: `file-${++n}`,
    personId: ADA,
    space: TEAM,
    folderId: null,
    name,
    file: { size: 3, group: 'pdf' },
    ...more,
  });
  expect(res.status, await res.clone().text()).toBe(201);
  return (await body<{ item: Made }>(res)).item;
};
const folder = async (name: string) =>
  (
    await body<{ folder: { id: string } }>(
      await as(ada, 'POST', '/folders', { name, teamId: TEAM }),
    )
  ).folder.id;
const titleOf = async (id: string) =>
  (await body<{ item: Made }>(await as(ada, 'GET', `/items/${id}`))).item.title;
const said = async (res: Response) => [res.status, (await body<{ error?: string }>(res)).error];

describe('where a file may go', () => {
  it('is answered with the space that pays for it', async () => {
    const at = await folder('Site');
    const mine = await as(ada, 'POST', '/files/place', { teamId: null, folderId: null });
    expect(await body(mine)).toEqual({ personId: ADA, space: `my_${ADA}`, folderId: null });
    const team = await as(ada, 'POST', '/files/place', { teamId: TEAM, folderId: at });
    expect(await body(team)).toEqual({ personId: ADA, space: TEAM, folderId: at });
  });
  it('is nowhere for a guest, a stranger, an app or nobody', async () => {
    const guest = await person('guest_1', { guest: true });
    expect(await said(await as(guest, 'POST', '/files/place', {}))).toEqual([
      403,
      'account_required',
    ]);
    const other = await person('user_other');
    h.appAnswer = () => Response.json({ teams: [] });
    expect(await said(await as(other, 'POST', '/files/place', { teamId: TEAM }))).toEqual([
      403,
      'not_team_member',
    ]);
    expect((await as(null, 'POST', '/files/place', {})).status).toBe(401);
    const app = { 'x-index-app': 'liveplanner', 'x-index-person': ADA };
    expect(
      (await call('/files/place', { method: 'POST', auth: 'lp-key', body: {}, headers: app }))
        .status,
    ).toBe(403);
    expect(
      await said(await as(ada, 'POST', '/files/place', { teamId: TEAM, folderId: 'nope' })),
    ).toEqual([404, 'folder_not_found']);
    expect((await as(ada, 'POST', '/files/place', { folderId: 7 })).status).toBe(400);
    expect((await as(ada, 'GET', '/files/place')).status).toBe(404);
  });
});

describe('a file’s item', () => {
  it('is made by the media service alone, once for each upload', async () => {
    expect((await service('files', {}, 'wrong')).status).toBe(401);
    const file = await make('Contract.pdf', { id: 'once' });
    expect(file).toMatchObject({
      app: 'liveworkspace',
      kind: 'file',
      title: 'Contract.pdf',
      teamId: TEAM,
      ownerId: ADA,
      summary: { hasContent: true, file: { size: 3, group: 'pdf' } },
    });
    const again = await service('files', {
      id: 'once',
      personId: ADA,
      space: TEAM,
      folderId: null,
      name: 'Contract.pdf',
      file: { size: 3, group: 'pdf' },
    });
    expect([again.status, (await body<{ item: Made }>(again)).item.id]).toEqual([200, 'once']);
    const plan = await makeItem(ada.auth, { title: 'Plan' });
    expect(
      (
        await service('files', {
          id: plan.id,
          personId: ADA,
          space: TEAM,
          folderId: null,
          name: 'x',
          file: { size: 1, group: 'pdf' },
        })
      ).status,
    ).toBe(409);
  });
  it('is not made for somebody no longer there, nor from what makes no sense', async () => {
    const ask = {
      id: 'f',
      personId: ADA,
      space: TEAM,
      folderId: null,
      name: 'a',
      file: { size: 1, group: 'pdf' },
    };
    h.appAnswer = () => Response.json({ teams: [] });
    expect(await said(await service('files', { ...ask, personId: 'user_gone' }))).toEqual([
      403,
      'not_team_member',
    ]);
    for (const bad of [
      { personId: 'guest_1' },
      { file: { size: -1, group: 'pdf' } },
      { file: { size: 1, group: 'exe' } },
      { file: null },
      { space: 'a b' },
      { folderId: 3 },
    ])
      expect((await service('files', { ...ask, ...bad })).status).toBe(400);
    expect(
      (await as(ada, 'POST', '/items', { app: 'liveworkspace', title: 'Forged' })).status,
    ).toBe(400);
  });
  it('whose folder has gone meanwhile is at the top of its space', async () => {
    expect((await make('a.pdf', { folderId: 'gone' })).folderId).toBeNull();
  });
  it('learns its thumbnail and pages from media', async () => {
    const { id } = await make('a.pdf');
    expect(
      (await service(`files/${id}`, { file: { size: 3, group: 'pdf', pages: 14, thumb: 5 } }))
        .status,
    ).toBe(200);
    const { item } = await body<{ item: Made }>(await as(ada, 'GET', `/items/${id}`));
    expect(item.summary).toEqual({
      hasContent: true,
      file: { size: 3, group: 'pdf', pages: 14, thumb: 5 },
    });
    expect((await service('files/nope', { file: { size: 3, group: 'pdf' } })).status).toBe(404);
    expect((await service(`files/${id}`, { file: {} })).status).toBe(400);
  });
  it('is never tidied away as empty, however old', async () => {
    await make('Empty.txt', { file: { size: 0, group: 'text' } });
    expect(await sweepEmpty(h.db.env, Date.now() + 400 * 86_400_000)).toBe(0);
  });
});

describe('its name', () => {
  it('is its own in its folder, numbered before the extension, whatever its case', async () => {
    const at = await folder('Site');
    const names = [];
    for (const name of ['Report.pdf', 'Report.pdf', 'REPORT.PDF', 'Report (1).pdf'])
      names.push((await make(name, { folderId: at })).title);
    expect(names).toEqual(['Report.pdf', 'Report (1).pdf', 'REPORT (2).PDF', 'Report (1) (1).pdf']);
    // Another folder, and an app's item, are nothing to it.
    expect((await make('Report.pdf')).title).toBe('Report.pdf');
    await makeItem(ada.auth, { title: 'Notes', teamId: TEAM });
    expect((await make('Notes')).title).toBe('Notes');
  });
  it('is never given to two that arrive at once, and two tries at one file are one', async () => {
    const at = await folder('At once');
    const together = await Promise.all(
      Array.from({ length: 5 }, () => make('Photo.jpg', { folderId: at })),
    );
    expect(together.map((f) => f.title).sort()).toEqual([
      'Photo (1).jpg',
      'Photo (2).jpg',
      'Photo (3).jpg',
      'Photo (4).jpg',
      'Photo.jpg',
    ]);
    const again = {
      id: 'file-twice',
      personId: ADA,
      space: TEAM,
      folderId: at,
      name: 'Once.pdf',
      file: { size: 3, group: 'pdf' },
    };
    const tries = await Promise.all([service('files', again), service('files', again)]);
    expect(tries.map((r) => r.status).sort()).toEqual([200, 201]);
    for (const res of tries) expect((await body<{ item: Made }>(res)).item.title).toBe('Once.pdf');
  });
  it('keeps its extension renamed, and is numbered where it is taken', async () => {
    await make('Plan.pdf');
    const { id } = await make('Old.pdf');
    const renamed = await as(ada, 'PATCH', `/items/${id}`, { title: 'Plan' });
    expect((await body<{ item: Made }>(renamed)).item.title).toBe('Plan (1).pdf');
    await as(ada, 'PATCH', `/items/${id}`, { title: 'New.exe' });
    expect(await titleOf(id)).toBe('New.exe.pdf');
  });
  it('is numbered where it is moved to, or comes back from the Trash to, a taken one', async () => {
    const at = await folder('Site');
    await make('A.pdf', { folderId: at });
    const moved = await make('A.pdf');
    await as(ada, 'PATCH', `/items/${moved.id}`, { folderId: at });
    expect(await titleOf(moved.id)).toBe('A (1).pdf');
    const binned = await make('B.pdf');
    await as(ada, 'DELETE', `/items/${binned.id}`);
    expect((await make('B.pdf')).title).toBe('B.pdf');
    await as(ada, 'POST', `/items/${binned.id}/restore`, {});
    expect(await titleOf(binned.id)).toBe('B (1).pdf');
  });
});

describe('a copy', () => {
  it('has the same name, numbered, its bytes copied first', async () => {
    const { id } = await make('A.pdf');
    const res = await as(ada, 'POST', `/items/${id}/copy`, {});
    const copy = (await body<{ item: Made }>(res)).item;
    expect(copy.title).toBe('A (1).pdf');
    expect(mediaCalls).toEqual([{ method: 'POST', path: `${id}/copy-to/${copy.id}` }]);
    const named = await as(ada, 'POST', `/items/${id}/copy`, { title: 'Mine' });
    expect((await body<{ item: Made }>(named)).item.title).toBe('Mine.pdf');
  });
  it('media refuses is no item, and its refusal is passed on', async () => {
    const { id } = await make('A.pdf');
    const count = () => h.db.sql.prepare('SELECT COUNT(*) AS n FROM items').get();
    const before = count();
    mediaAnswer = () => Response.json({ error: 'gallery_full', limit: 9 }, { status: 403 });
    expect(await body(await as(ada, 'POST', `/items/${id}/copy`, {}))).toEqual({
      error: 'gallery_full',
      limit: 9,
    });
    mediaAnswer = () => new Response(null, { status: 500 });
    expect(await said(await as(ada, 'POST', `/items/${id}/copy`, {}))).toEqual([
      502,
      'copy_failed',
    ]);
    expect(count()).toEqual(before);
  });
});

describe('roles', () => {
  const shared = async (level: 'view' | 'edit') => {
    const file = await make('Shared.pdf');
    const { link } = await body<{ link: { code: string } }>(
      await as(ada, 'POST', `/items/${file.id}/share`, { level }),
    );
    const visitor = await person('user_visitor');
    const through = (method: string, path: string, sent?: unknown) =>
      as(visitor, method, path, sent, { 'x-share-code': link.code });
    return { id: file.id, through, code: link.code };
  };
  it('a Viewer, and a link’s visitor with no account, look and nothing else', async () => {
    const { id, through, code } = await shared('view');
    expect((await through('GET', `/items/${id}`)).status).toBe(200);
    expect((await through('GET', `/items/${id}/file`)).status).toBe(200);
    for (const [method, path, sent] of [
      ['PATCH', `/items/${id}`, { title: 'Mine' }],
      ['PATCH', `/items/${id}`, { folderId: null }],
      ['DELETE', `/items/${id}`, undefined],
      ['DELETE', `/items/${id}?permanent=true`, undefined],
      ['POST', `/items/${id}/restore`, {}],
      ['POST', `/items/${id}/share`, { level: 'edit' }],
      ['POST', `/items/${id}/archive`, {}],
    ] as const)
      expect(
        (await through(method, path, sent)).status,
        `${method} ${path}`,
      ).toBeGreaterThanOrEqual(403);
    const anyone = await as(null, 'GET', `/items/${id}/file`, undefined, { 'x-share-code': code });
    expect(await body(anyone)).toMatchObject({
      file: { title: 'Shared.pdf', level: 'view' },
      pass: { person: null, code },
    });
    expect((await as(null, 'GET', `/items/${id}/file`)).status).toBe(401);
    expect(await titleOf(id)).toBe('Shared.pdf');
  });
  it('a link’s Editor may rename it, and never move, share or delete it', async () => {
    const { id, through } = await shared('edit');
    expect((await through('PATCH', `/items/${id}`, { title: 'Theirs' })).status).toBe(200);
    expect((await through('PATCH', `/items/${id}`, { folderId: null })).status).toBe(403);
    expect((await through('DELETE', `/items/${id}`)).status).toBe(403);
  });
  it('a link is made for an Editor or a Viewer, a Viewer when nothing is said', async () => {
    const { id } = await make('A.pdf');
    expect(
      await said(await as(ada, 'POST', `/items/${id}/share`, { level: 'participate' })),
    ).toEqual([400, 'level_not_offered']);
    const made = await body<{ link: { level: string } }>(
      await as(ada, 'POST', `/items/${id}/share`, {}),
    );
    expect(made.link.level).toBe('view');
  });
});

describe('a pass', () => {
  const read = async (id: string, pass: unknown, key = MEDIA_KEY) =>
    (await service('file-read', { id, pass }, key)).status;
  it('reads while its person may, and only a file', async () => {
    const { id } = await make('A.pdf');
    const { pass } = await body<{ pass: Record<string, unknown> }>(
      await as(ada, 'GET', `/items/${id}/file`),
    );
    expect(pass).toEqual({ person: ADA, code: null, mark: null });
    expect(await read(id, pass)).toBe(200);
    expect(await read(id, pass, 'wrong')).toBe(401);
    expect(await read(id, { ...pass, person: 'guest_1' })).toBe(404);
    expect(await read(id, { person: null, code: null, mark: null })).toBe(404);
    expect(await read('nope', pass)).toBe(404);
    expect(await read(id, null)).toBe(400);
    const plan = await makeItem(ada.auth, {});
    expect(await read(plan.id, pass)).toBe(404);
    expect((await as(ada, 'GET', `/items/${plan.id}/file`)).status).toBe(404);
    // In the Trash it is its space's to look at still, and no link's.
    await as(ada, 'DELETE', `/items/${id}`);
    expect(await read(id, pass)).toBe(200);
  });
  it('through a link stops with the link, the Trash and a new rule at its door', async () => {
    const { id } = await make('A.pdf');
    const { link } = await body<{ link: { code: string } }>(
      await as(ada, 'POST', `/items/${id}/share`, {}),
    );
    const made = async () =>
      (
        await body<{ pass: unknown }>(
          await as(null, 'GET', `/items/${id}/file`, undefined, { 'x-share-code': link.code }),
        )
      ).pass;
    const pass = await made();
    expect(await read(id, pass)).toBe(200);
    await as(ada, 'PUT', `/items/${id}/share-sign-in`, { requireAccount: true, domains: [] });
    expect(await read(id, pass)).toBe(404);
    await as(ada, 'PUT', `/items/${id}/share-sign-in`, { requireAccount: false, domains: [] });
    expect(await read(id, await made())).toBe(200);
    await as(ada, 'DELETE', `/items/${id}`);
    expect(await read(id, pass)).toBe(404);
  });
  it('is never given to a service, which comes with its key each time', async () => {
    const { id } = await make('A.pdf');
    const exporting = { 'x-index-app': 'export', 'x-index-person': ADA, 'x-index-teams': TEAM };
    const got = await call(`/items/${id}/file`, { auth: 'export-key', headers: exporting });
    expect(await body(got)).toMatchObject({ file: { id }, pass: null });
    expect((await call(`/items/${id}`, { auth: 'export-key', headers: exporting })).status).toBe(
      404,
    );
    const drive = { 'x-index-app': 'drive', 'x-index-person': ADA, 'x-index-drive-team': TEAM };
    expect((await call(`/items/${id}/file`, { auth: 'drive-key', headers: drive })).status).toBe(
      200,
    );
    expect(
      (
        await call(`/items/${id}/file`, {
          auth: 'drive-key',
          headers: { ...drive, 'x-index-drive-team': 'team_b' },
        })
      ).status,
    ).toBe(404);
  });
});

describe('who is told of files', () => {
  const list = async (path: string, headers: Record<string, string>) =>
    body<{ items: Made[] }>(await call(path, { auth: ada.auth, headers }));
  it('is a caller that says it knows them: an older one’s lists hold none, and stay full', async () => {
    const at = await folder('Site');
    await makeItem(ada.auth, { title: 'Plan', teamId: TEAM, folderId: at });
    await make('A.pdf', { folderId: at });
    const now = { [INDEX_FILES_HEADER]: '1' };
    const titles = async (path: string, headers = {}) =>
      (await list(path, headers)).items.map((i) => i.title);
    expect(await titles(`/items?folder=${at}`, now)).toEqual(['A.pdf', 'Plan']);
    expect(await titles(`/items?folder=${at}&limit=1`)).toEqual(['Plan']);
    expect(await titles('/items?view=search&q=a', now)).toContain('A.pdf');
    expect(await titles('/items?view=search&q=a')).toEqual(['Plan']);
    expect(await titles('/items?apps=liveworkspace', now)).toEqual(['A.pdf']);
    const previews = (
      await call(`/folders/previews?ids=${at}`, { auth: ada.auth })
    ).json() as Promise<{ previews: { items: Made[] }[] }>;
    expect((await previews).previews[0]!.items.map((i) => i.title)).toEqual(['Plan']);
  });
});

describe('what only an app’s item has', () => {
  it('is missing for a file, and its app is never called', async () => {
    const { id } = await make('A.pdf');
    h.appCalls = [];
    for (const [method, path, sent] of [
      ['POST', 'grant', {}],
      ['GET', 'automation-target', undefined],
      ['GET', 'webhooks', undefined],
      ['GET', 'sheets', undefined],
      ['GET', 'plan-data', undefined],
      ['POST', 'calls', {}],
      ['GET', 'approval', undefined],
      ['GET', 'plan-sends', undefined],
    ] as const)
      expect(
        (await as(ada, method, `/items/${id}/${path}`, sent)).status,
        path,
      ).toBeGreaterThanOrEqual(400);
    await as(ada, 'PATCH', `/items/${id}`, { title: 'B' });
    await as(ada, 'POST', `/items/${id}/archive`, {});
    await as(ada, 'DELETE', `/items/${id}?permanent=true`);
    await settle();
    expect(h.appCalls.filter((c) => !c.url.includes('/account/'))).toEqual([]);
    expect(mediaCalls).toEqual([{ method: 'DELETE', path: id }]);
  });
  it('a purge media did not take is kept for the next run', async () => {
    const { id } = await make('A.pdf');
    mediaAnswer = () => new Response(null, { status: 503 });
    await as(ada, 'DELETE', `/items/${id}?permanent=true`);
    await settle();
    expect(h.db.sql.prepare('SELECT item_id, app, last_error FROM purge_tombstones').all()).toEqual(
      [{ item_id: id, app: 'liveworkspace', last_error: 'status_503' }],
    );
  });
});

describe('at the edges', () => {
  const sent = (id: string, more: Record<string, unknown> = {}) => ({
    id,
    personId: ADA,
    space: TEAM,
    folderId: null,
    name: 'A.pdf',
    file: { size: 3, group: 'pdf' },
    ...more,
  });

  it('an upload sent again tells nothing to somebody who has left since', async () => {
    const made = await make('Secret.pdf');
    expect((await service('files', sent(made.id))).status).toBe(200);
    h.appAnswer = (c) =>
      c.url.endsWith('/index/teams')
        ? Response.json({ teams: [] })
        : new Response(null, { status: 200 });
    clearFreshTeamsForTests();
    const res = await service('files', sent(made.id));
    expect(res.status).toBe(404);
    expect(await res.text()).not.toContain('Secret');
  });

  it('a file is given no public link', async () => {
    const made = await make('A.pdf');
    expect(await said(await as(ada, 'POST', `/items/${made.id}/share`, { public: true }))).toEqual([
      400,
      'level_not_offered',
    ]);
  });

  it('files left by a deleted folder are numbered where their names are taken', async () => {
    const at = await folder('Site');
    const top = await make('A.pdf');
    const inside = await make('A.pdf', { folderId: at });
    const other = await make('B.pdf', { folderId: at });
    expect((await as(ada, 'DELETE', `/folders/${at}`)).status).toBe(204);
    expect([await titleOf(top.id), await titleOf(inside.id), await titleOf(other.id)]).toEqual([
      'A.pdf',
      'A (1).pdf',
      'B.pdf',
    ]);
  });

  it('a file whose folder went while it came is numbered at the top', async () => {
    await make('A.pdf');
    const res = await service('files', sent('late', { folderId: 'gone' }));
    expect(res.status).toBe(201);
    expect((await body<{ item: Made }>(res)).item).toMatchObject({
      title: 'A (1).pdf',
      folderId: null,
    });
  });

  it('a page from before files counts none in a folder, and never empties one from the Trash', async () => {
    const at = await folder('Site');
    const made = await make('A.pdf', { folderId: at });
    const old = (path: string, method = 'GET') => call(path, { method, auth: ada.auth });
    const previews = async (res: Response) =>
      (await body<{ previews: { itemCount: number; apps: object }[] }>(res)).previews[0];
    expect(await previews(await old(`/folders/previews?ids=${at}`))).toMatchObject({
      itemCount: 0,
      apps: {},
    });
    expect(await previews(await as(ada, 'GET', `/folders/previews?ids=${at}`))).toMatchObject({
      itemCount: 1,
      apps: { liveworkspace: 1 },
    });
    await as(ada, 'DELETE', `/items/${made.id}`);
    await old(`/trash?team=${TEAM}`, 'DELETE');
    expect(h.db.sql.prepare('SELECT COUNT(*) AS n FROM items WHERE id = ?').get(made.id)).toEqual({
      n: 1,
    });
    await as(ada, 'DELETE', `/trash?team=${TEAM}`);
    expect(h.db.sql.prepare('SELECT COUNT(*) AS n FROM items WHERE id = ?').get(made.id)).toEqual({
      n: 0,
    });
  });
});
