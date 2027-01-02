import { describe, expect, it, vi } from 'vitest';
import { createApiClient, type ApiClient } from '@liveworkspace/api-client';
import { createFind } from './find';
import { TEST_PRODUCT } from './testing/product';

// A product's summary carries more than the sweep reads; the extra fields pass through untouched.
type Summary = {
  id: string;
  name: string;
  savedAt: number;
  folderId: string | null;
  teamId: string | null;
};
type Folder = { id: string; name: string; parentId: string | null };

function summary(overrides: Partial<Summary>): Summary {
  return { id: 'd1', name: 'Untitled', folderId: null, teamId: null, savedAt: 1, ...overrides };
}

const { fetchTeamLibraries, listAllFiles, matchFiles, readLibraries, searchFiles, sharedFiles } =
  createFind<Summary, Folder, 'sketches'>(TEST_PRODUCT);

// Each path answers its body as JSON, or a 500 with the message when it is an Error.
function apiRouting(routes: Record<string, unknown>): ApiClient & { calls: string[] } {
  const calls: string[] = [];
  const api = createApiClient({
    baseUrl: 'https://x/api',
    headers: () => ({}),
    fetch: vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname.replace(/^\/api/, '');
      calls.push(path);
      const hit = routes[path];
      if (hit === undefined) return new Response('not found', { status: 404 });
      if (hit instanceof Error) return new Response(hit.message, { status: 500 });
      return Response.json(hit);
    }),
  });
  return Object.assign(api, { calls });
}

describe('fetchTeamLibraries', () => {
  it('returns each joined team’s shared library with its team name', async () => {
    const api = apiRouting({
      '/teams': {
        teams: [
          { id: 't1', name: 'Crew' },
          { id: 't2', name: 'Ops' },
        ],
      },
      '/teams/t1/library': { folders: [], sketches: [summary({ id: 'a', teamId: 't1' })] },
      '/teams/t2/library': { folders: [], sketches: [] },
    });
    const libs = await fetchTeamLibraries(api);
    expect(libs).toEqual([
      { teamName: 'Crew', sketches: [summary({ id: 'a', teamId: 't1' })] },
      { teamName: 'Ops', sketches: [] },
    ]);
  });

  it('collapses a failed teams listing to no team sketches (personal search must survive)', async () => {
    const api = apiRouting({});
    expect(await fetchTeamLibraries(api)).toEqual([]);
  });

  it('collapses one failed library fetch without dropping the other teams', async () => {
    const api = apiRouting({
      '/teams': {
        teams: [
          { id: 't1', name: 'Crew' },
          { id: 't2', name: 'Ops' },
        ],
      },
      '/teams/t2/library': { folders: [], sketches: [summary({ id: 'b', teamId: 't2' })] },
    });
    const libs = await fetchTeamLibraries(api);
    expect(libs).toEqual([
      { teamName: 'Crew', sketches: [] },
      { teamName: 'Ops', sketches: [summary({ id: 'b', teamId: 't2' })] },
    ]);
  });
});

describe('matchFiles', () => {
  const personal = [
    summary({ id: 'p1', name: 'Auth flow', savedAt: 30 }),
    summary({ id: 'p2', name: 'Roadmap', savedAt: 10 }),
  ];
  const teamLibs = [
    { teamName: 'Crew', sketches: [summary({ id: 'c1', name: 'Auth service map', savedAt: 20 })] },
  ];

  it('merges personal + team sketches, newest saved first, labelled by library', async () => {
    expect(matchFiles(personal, teamLibs, undefined, 20)).toEqual([
      { id: 'p1', name: 'Auth flow', updatedAt: 30, library: 'personal' },
      { id: 'c1', name: 'Auth service map', updatedAt: 20, library: 'Crew' },
      { id: 'p2', name: 'Roadmap', updatedAt: 10, library: 'personal' },
    ]);
  });

  it('name-matches the query case-insensitively across both libraries', () => {
    const hits = matchFiles(personal, teamLibs, 'AUTH', 20);
    expect(hits.map((h) => h.id)).toEqual(['p1', 'c1']);
  });

  it('caps at the limit after ranking', () => {
    const hits = matchFiles(personal, teamLibs, undefined, 2);
    expect(hits.map((h) => h.id)).toEqual(['p1', 'c1']);
  });
});

describe('listAllFiles', () => {
  it('sweeps the personal library and every joined team, newest first', async () => {
    const api = apiRouting({
      '/sketches': { sketches: [summary({ id: 'p1', name: 'Mine', savedAt: 5 })] },
      '/teams': { teams: [{ id: 't1', name: 'Crew' }] },
      '/teams/t1/library': {
        folders: [],
        sketches: [summary({ id: 'c1', name: 'Ours', savedAt: 9 })],
      },
    });
    expect(await listAllFiles(api)).toEqual([
      { id: 'c1', name: 'Ours', updatedAt: 9, library: 'Crew' },
      { id: 'p1', name: 'Mine', updatedAt: 5, library: 'personal' },
    ]);
    expect(api.calls).toContain('/teams/t1/library');
  });
});

describe('readLibraries', () => {
  const folder = (id: string, name: string, parentId: string | null, teamId: string | null) => ({
    id,
    ownerId: 'user-1',
    parentId,
    teamId,
    name,
    createdAt: 1,
    updatedAt: 1,
  });

  it('reads the personal sketches and folders and each joined team’s, in one sweep', async () => {
    const api = apiRouting({
      '/sketches': { sketches: [summary({ id: 'p1' })] },
      '/folders': { folders: [folder('f1', 'Games', null, null)] },
      '/teams': { teams: [{ id: 't1', name: 'Crew' }] },
      '/teams/t1/library': {
        folders: [folder('f2', 'Shared', null, 't1')],
        sketches: [summary({ id: 'a', teamId: 't1', folderId: 'f2' })],
      },
    });
    expect(await readLibraries(api)).toEqual({
      personal: {
        sketches: [summary({ id: 'p1' })],
        folders: [folder('f1', 'Games', null, null)],
      },
      teams: [
        {
          id: 't1',
          name: 'Crew',
          sketches: [summary({ id: 'a', teamId: 't1', folderId: 'f2' })],
          folders: [folder('f2', 'Shared', null, 't1')],
        },
      ],
    });
  });

  it('degrades a team that fails to no sketches and no folders, and no teams to none', async () => {
    const failing = apiRouting({
      '/sketches': { sketches: [] },
      '/folders': { folders: [] },
      '/teams': { teams: [{ id: 't1', name: 'Crew' }] },
      '/teams/t1/library': new Error('boom'),
    });
    expect((await readLibraries(failing)).teams).toEqual([
      { id: 't1', name: 'Crew', sketches: [], folders: [] },
    ]);
    const noTeams = apiRouting({
      '/sketches': { sketches: [] },
      '/folders': { folders: [] },
      '/teams': new Error('boom'),
    });
    expect((await readLibraries(noTeams)).teams).toEqual([]);
  });
});

describe('searchFiles', () => {
  // Each request (path and query) answers its body as JSON, or a status with no body when it is a number.
  function api(routes: Record<string, unknown>): ApiClient & { calls: string[] } {
    const calls: string[] = [];
    const client = createApiClient({
      baseUrl: 'https://x/api',
      headers: () => ({}),
      fetch: vi.fn(async (req: Request) => {
        const url = new URL(req.url);
        const key = `${url.pathname.replace(/^\/api/, '')}${url.search}`;
        calls.push(key);
        const hit = routes[key];
        if (hit === undefined) return new Response('not found', { status: 404 });
        if (typeof hit === 'number')
          return Response.json({ error: 'invalid_query' }, { status: hit });
        return Response.json(hit);
      }),
    });
    return Object.assign(client, { calls });
  }
  const TEAMS = { teams: [{ id: 't1', name: 'Crew' }] };

  it('asks the index once for every library, searched and capped, and names each library', async () => {
    const client = api({
      '/sketches?team=all&limit=5&q=road+map': {
        sketches: [
          summary({ id: 'b', name: 'Road map', teamId: 't1', savedAt: 9 }),
          summary({ id: 'a', name: 'Map of the road', savedAt: 5 }),
          summary({ id: 'c', name: 'Road map', teamId: 'gone', savedAt: 3 }),
        ],
      },
      '/teams': TEAMS,
    });
    expect(await searchFiles(client, '  road map ', 5)).toEqual([
      { id: 'b', name: 'Road map', updatedAt: 9, library: 'Crew' },
      { id: 'a', name: 'Map of the road', updatedAt: 5, library: 'personal' },
      { id: 'c', name: 'Road map', updatedAt: 3, library: 'gone' },
    ]);
    expect(client.calls.sort()).toEqual(['/sketches?team=all&limit=5&q=road+map', '/teams']);
  });

  it('lists the newest without a query, and names teams by id when the teams list fails', async () => {
    const client = api({
      '/sketches?team=all&limit=2': { sketches: [summary({ id: 'a', teamId: 't1' })] },
      '/teams': 500,
    });
    expect(await searchFiles(client, undefined, 2)).toEqual([
      { id: 'a', name: 'Untitled', updatedAt: 1, library: 't1' },
    ]);
  });

  it('asks the index for a word outside ASCII, which ignores its case too', async () => {
    const client = api({
      [`/sketches?team=all&limit=5&q=${encodeURIComponent('über')}`]: {
        sketches: [summary({ id: 'a', name: 'Über plan' })],
      },
      '/teams': TEAMS,
    });
    expect((await searchFiles(client, 'über', 5)).map((f) => f.id)).toEqual(['a']);
    expect(client.calls).not.toContain('/teams/t1/library');
  });

  it('matches a query the index refuses over the sweep, every word in the name in any order and case', async () => {
    const long = 'Plan ÜBER '.repeat(10).trim();
    const refused = api({
      '/sketches': {
        sketches: [
          summary({ id: 'a', name: 'Über plan' }),
          summary({ id: 'b', name: 'Plan', savedAt: 2 }),
        ],
      },
      '/teams': TEAMS,
      '/teams/t1/library': {
        folders: [],
        sketches: [summary({ id: 'c', name: 'plan über', savedAt: 4 })],
      },
      [`/sketches?team=all&limit=5&q=${long.replace(/ /g, '+').replace(/Ü/g, '%C3%9C')}`]: 400,
    });
    expect((await searchFiles(refused, long, 5)).map((f) => f.id)).toEqual(['c', 'a']);
    expect(refused.calls).toContain('/teams/t1/library');
  });

  it('asks for the Archived alone at the index, whatever the query, and marks each archived', async () => {
    const client = api({
      '/sketches?team=all&limit=5&q=%C3%BCber&archived=1': {
        sketches: [summary({ id: 'a', name: 'Über plan', savedAt: 7 })],
      },
      '/sketches?team=all&limit=5&archived=1': 400,
      '/teams': TEAMS,
    });
    expect(await searchFiles(client, 'über', 5, { archived: true })).toEqual([
      { id: 'a', name: 'Über plan', updatedAt: 7, library: 'personal', archived: true },
    ]);
    expect(client.calls).not.toContain('/sketches');
    // No sweep to fall back on: the sweep is the live libraries.
    await expect(searchFiles(client, '', 5, { archived: true })).rejects.toThrow('api 400');
  });

  it('asks for one space’s Archive by a team’s id or name, or personal, and refuses a team it is not in', async () => {
    const found = { sketches: [summary({ id: 'a', teamId: 't1' })] };
    const client = api({
      '/sketches?team=t1&limit=5&archived=1': found,
      '/sketches?team=personal&limit=5&archived=1': { sketches: [] },
      '/teams': TEAMS,
    });
    for (const archivedIn of ['t1', TEAMS.teams[0]!.name.toUpperCase()])
      expect(await searchFiles(client, '', 5, { archivedIn })).toMatchObject([
        { id: 'a', library: TEAMS.teams[0]!.name, archived: true },
      ]);
    expect(await searchFiles(client, '', 5, { archivedIn: 'personal' })).toEqual([]);
    await expect(searchFiles(client, '', 5, { archivedIn: 'Elsewhere' })).rejects.toMatchObject({
      code: 'not_found',
    });
  });

  it('finds no file twice, and never as a team’s, when the teams name the own space too', async () => {
    const own = { id: 'my_user_ada', name: 'Ada’s Space' };
    const client = apiRouting({
      '/sketches': { sketches: [summary({ id: 'a' })] },
      '/folders': { folders: [] },
      '/teams': { teams: [own], own },
      '/teams/my_user_ada/library': { folders: [], sketches: [summary({ id: 'a' })] },
    });
    expect((await listAllFiles(client)).map((f) => [f.id, f.library])).toEqual([['a', 'personal']]);
    expect((await readLibraries(client)).teams).toEqual([]);
    // In its Archive by its name or its id, asked for as the person's own.
    for (const archivedIn of ['Ada’s Space', own.id])
      expect(await searchFiles(client, '', 5, { archivedIn })).toMatchObject([
        { id: 'a', library: 'personal' },
      ]);
  });

  it('passes any other failure on', async () => {
    const client = api({ '/sketches?team=all&limit=5': 503, '/teams': TEAMS });
    await expect(searchFiles(client, '', 5)).rejects.toThrow('api 503');
  });
});

describe('what others shared with the caller', () => {
  const answering = (body: unknown) => {
    const asked: string[] = [];
    const api = createApiClient({
      baseUrl: 'https://x/api',
      headers: () => ({}),
      fetch: async (req: Request) => {
        const url = new URL(req.url);
        asked.push(`${url.pathname}${url.search}`);
        return Response.json(body);
      },
    });
    return { api, asked };
  };
  const theirs = { ...summary({ id: 's1', name: 'Team budget', savedAt: 5 }), role: 'view' };

  it('is one request, each marked shared with the role and the owner it came with', async () => {
    const { api, asked } = answering({
      sketches: [
        { ...theirs, ownerName: 'Ada' },
        { ...theirs, id: 's2', role: 'edit' },
      ],
    });
    const row = { name: 'Team budget', updatedAt: 5, library: 'shared', shared: true };
    expect(await searchFiles(api, ' team budget ', 20, { shared: true })).toEqual([
      { id: 's1', ...row, role: 'view', owner: 'Ada' },
      { id: 's2', ...row, role: 'edit' },
    ]);
    expect(asked).toEqual(['/api/sketches?shared=1&limit=20&q=team+budget']);
    await sharedFiles(api);
    expect(asked[1]).toBe('/api/sketches?shared=1&limit=200');
  });

  it('never passes off as shared what an older api answers, its library', async () => {
    const { api } = answering({ sketches: [summary({ id: 'mine' })] });
    expect(await sharedFiles(api)).toEqual([]);
  });

  it('has no Archive, so the two are refused together', async () => {
    const { api, asked } = answering({});
    for (const more of [{ archived: true }, { archivedIn: 'personal' }])
      await expect(searchFiles(api, 'x', 20, { shared: true, ...more })).rejects.toMatchObject({
        code: 'usage',
      });
    expect(asked).toEqual([]);
  });
});
