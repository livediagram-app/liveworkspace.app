// The index's reads for a read of what changed (liveworkspace/docs/specs/005-drive/drive.md "Cadence", "The picture"):
// the live items asked with `since` beside every folder and the whole Trash, and one item read on its own.
import { describe, expect, it } from 'vitest';
import type { Env } from './env';
import { createIndexApi } from './index-api';

const item = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  app: 'livediagram',
  title: `Item ${id}`,
  folderId: null,
  teamId: null,
  trashedAt: null,
  sharedVia: null,
  createdAt: 1,
  updatedAt: 2,
  ...extra,
});

function indexOf(answer: (url: URL) => Response): { env: Env; urls: URL[] } {
  const urls: URL[] = [];
  const env = {
    INDEX_KEY_DRIVE: 'index-drive-key',
    INDEX: {
      fetch: async (input: RequestInfo | URL) => {
        const url = new URL(String(input instanceof Request ? input.url : input));
        urls.push(url);
        return answer(url);
      },
    },
  } as unknown as Env;
  return { env, urls };
}

describe('a read of what changed', () => {
  it('asks the live items with since, and every folder and the whole Trash without it', async () => {
    const { env, urls } = indexOf((url) =>
      Response.json(
        url.pathname.endsWith('/folders')
          ? { folders: [], nextCursor: null }
          : { items: url.pathname.endsWith('/items') ? [item('a')] : [], nextCursor: null },
      ),
    );
    const picture = await createIndexApi(env).forPerson('user_ada').changedSince(1234);
    expect(picture.items.map((i) => i.id)).toEqual(['a']);
    const since = Object.fromEntries(
      urls.map((u) => [u.pathname.split('/').pop(), u.searchParams.get('since')]),
    );
    expect(since).toEqual({ items: '1234', folders: null, trash: null });
  });

  it('reads one item: live and their own, else null when gone, not theirs, or trashed', async () => {
    const answers: Record<string, Response | (() => Response)> = {
      live: () => Response.json({ item: item('live') }),
      binned: () => Response.json({ item: item('binned', { trashedAt: 5 }) }),
      gone: () => Response.json({ error: 'not_found' }, { status: 404 }),
      broken: () => Response.json({ error: 'internal' }, { status: 500 }),
    };
    const { env } = indexOf((url) => {
      const answer = answers[url.pathname.split('/').pop()!]!;
      return typeof answer === 'function' ? answer() : answer;
    });
    const index = createIndexApi(env).forPerson('user_ada');
    expect(await index.readItem('live')).toMatchObject({ id: 'live', name: 'Item live' });
    expect(await index.readItem('binned')).toBeNull();
    expect(await index.readItem('gone')).toBeNull();
    await expect(index.readItem('broken')).rejects.toThrow();
  });
});

// Work Tracker 425: a whole read that spans passes reads one page of one list at a time, from the cursor it kept.
describe('a page of the picture', () => {
  it("reads one page of each list from its cursor, filtered to the person's own work", async () => {
    const { env, urls } = indexOf((url) => {
      const list = url.pathname.split('/').pop();
      if (list === 'folders')
        return Response.json({
          folders: [
            { id: 'f', name: 'Work', parentId: null, teamId: null, updatedAt: 3 },
            { id: 'tf', name: 'Team', parentId: null, teamId: 'team1', updatedAt: 3 },
          ],
          nextCursor: null,
        });
      if (list === 'trash')
        return Response.json({
          items: [item('t', { trashedAt: 9 }), item('x', { trashedAt: 9, app: 'other' })],
          nextCursor: '',
        });
      return Response.json({
        items: [item('a'), item('shared', { sharedVia: 'link' })],
        nextCursor: 'next-page',
      });
    });
    const index = createIndexApi(env).forPerson('user_ada');
    const items = await index.picturePage('items', 'from-here');
    expect(items).toEqual({
      picture: {
        items: [
          {
            id: 'a',
            app: 'livediagram',
            name: 'Item a',
            folderId: null,
            updatedAt: 2,
            createdAt: 1,
          },
        ],
        folders: [],
        trash: [],
      },
      nextCursor: 'next-page',
    });
    expect(urls[0]!.searchParams.get('cursor')).toBe('from-here');
    expect(urls[0]!.searchParams.get('since')).toBeNull();
    const folders = await index.picturePage('folders', null);
    expect(folders.picture.folders).toEqual([
      { id: 'f', name: 'Work', parentId: null, updatedAt: 3 },
    ]);
    expect(folders.nextCursor).toBeNull();
    expect(urls[1]!.searchParams.has('cursor')).toBe(false);
    // An empty cursor ends the list, as null does.
    const trash = await index.picturePage('trash', null);
    expect(trash).toEqual({
      picture: {
        items: [],
        folders: [],
        trash: [{ id: 't', app: 'livediagram', name: 'Item t', trashedAt: 9 }],
      },
      nextCursor: null,
    });
  });
});

// A team's mirror (drive.md "A team's mirror", "The index's side"): its reads act as the admin who connected it for
// that team only, and keep only the team's work; who runs the team and the team's flag are the index's routes.
describe('a team’s mirror', () => {
  type Call = { url: URL; method: string; headers: Headers; body: unknown };
  function recorder(answer: (call: Call) => Response | Promise<Response>) {
    const calls: Call[] = [];
    const env = {
      INDEX_KEY_DRIVE: 'index-drive-key',
      INDEX: {
        fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
          const call: Call = {
            url: new URL(String(input instanceof Request ? input.url : input)),
            method: init?.method ?? 'GET',
            headers: new Headers(init?.headers),
            body: typeof init?.body === 'string' ? JSON.parse(init.body) : null,
          };
          calls.push(call);
          return answer(call);
        },
      },
    } as unknown as Env;
    return { env, calls };
  }

  it('reads as the admin for the one team, keeping only that team’s items and folders', async () => {
    const { env, calls } = recorder((call) => {
      const list = call.url.pathname.split('/').pop();
      if (list === 'folders')
        return Response.json({
          folders: [
            { id: 'mine', name: 'Mine', parentId: null, teamId: null, updatedAt: 3 },
            { id: 'tf', name: 'Team', parentId: null, teamId: 'team_1', updatedAt: 3 },
            { id: 'other', name: 'Other', parentId: null, teamId: 'team_2', updatedAt: 3 },
          ],
          nextCursor: null,
        });
      return Response.json({
        items:
          list === 'items'
            ? [item('own'), item('t', { teamId: 'team_1' }), item('o', { teamId: 'team_2' })]
            : [],
        nextCursor: null,
      });
    });
    const picture = await createIndexApi(env).forTeam('team_1', 'user_ada').changedSince(0);
    expect(picture.items.map((i) => i.id)).toEqual(['t']);
    expect(picture.folders.map((f) => f.id)).toEqual(['tf']);
    for (const call of calls) {
      expect(call.headers.get('X-Index-Person')).toBe('user_ada');
      expect(call.headers.get('X-Index-Drive-Team')).toBe('team_1');
    }
    // A person's reads never name a team.
    const person = recorder(() => Response.json({ items: [], folders: [], nextCursor: null }));
    await createIndexApi(person.env).forPerson('user_ada').changedSince(0);
    expect(person.calls.every((c) => c.headers.get('X-Index-Drive-Team') === null)).toBe(true);
  });

  it('asks who runs the team, with their name for the routes, and says null when the index can’t', async () => {
    const answers: (() => Response | Promise<Response>)[] = [
      () => Response.json({ mirrored: false, admin: true, included: false }),
      () => Response.json({ mirrored: true, admin: false, included: true, name: 'Bo' }),
      () => Response.json({ mirrored: true, admin: true, name: 'Ada' }),
      () => Response.json({ error: 'unavailable' }, { status: 503 }),
      () => Response.json({ admin: 'yes', included: 'no', name: 7 }),
      () => {
        throw new Error('down');
      },
    ];
    const { env, calls } = recorder(() => answers.shift()!());
    const api = createIndexApi(env);
    // The team's tier beside it (Pro): `included`, null where the index sent none it can use.
    expect(await api.teamStanding('team_1', 'user_ada')).toEqual({ admin: true, included: false });
    expect(await api.teamAccess('team_1', 'user_bo')).toEqual({
      admin: false,
      included: true,
      name: 'Bo',
    });
    let charged = 0;
    expect(
      await api.teamStanding('team_1', 'user_ada', { charge: () => charged++ } as never),
    ).toEqual({ admin: true, included: null });
    const unknown = { admin: null, included: null, name: null };
    expect(await api.teamAccess('team_1', 'user_ada')).toEqual(unknown);
    expect(await api.teamAccess('team_1', 'user_ada')).toEqual(unknown);
    expect(await api.teamStanding('team_1', 'user_ada')).toEqual({ admin: null, included: null });
    expect(calls[0]!.url.pathname).toBe('/api/index/app/teams/team_1/drive');
    expect(calls[0]!.url.searchParams.get('person')).toBe('user_ada');
    expect(calls[0]!.url.searchParams.get('name')).toBeNull();
    expect(calls[1]!.url.searchParams.get('name')).toBe('1');
    expect(calls[0]!.headers.get('Authorization')).toBe('Bearer index-drive-key');
    expect(charged).toBeGreaterThan(0);
  });

  it('asks whether My Work has the sync, metered in a pass, and says null when the index can’t', async () => {
    const answers: (() => Response)[] = [
      () => Response.json({ mirrored: true, included: false }),
      () => Response.json({ mirrored: true, included: true }),
      () => Response.json({ mirrored: true, included: null }),
      () => Response.json({ mirrored: true }),
      () => new Response(null, { status: 503 }),
      () => {
        throw new Error('down');
      },
    ];
    const { env, calls } = recorder(() => answers.shift()!());
    const api = createIndexApi(env);
    let charged = 0;
    const meter = { charge: () => charged++ } as never;
    expect(await api.personIncluded('user_ada', meter)).toBe(false);
    expect(charged).toBe(1);
    expect(await api.personIncluded('user_ada')).toBe(true);
    for (let i = 0; i < 4; i++) expect(await api.personIncluded('user_ada')).toBeNull();
    expect(calls[0]!.url.pathname).toBe('/api/index/app/people/user_ada/drive');
    expect(calls[0]!.method).toBe('GET');
    expect(calls[0]!.headers.get('Authorization')).toBe('Bearer index-drive-key');
  });

  it('sets, notes a rename on, and clears the team’s flag with its audit row, and throws when the index refuses', async () => {
    let fail = false;
    const { env, calls } = recorder(() =>
      fail ? new Response(null, { status: 500 }) : new Response(null, { status: 204 }),
    );
    const api = createIndexApi(env);
    await api.setTeamMirrored('team_1', 'connected', { actorId: 'user_ada', folderName: 'Acme' });
    await api.setTeamMirrored('team_1', 'renamed', {
      actorId: 'user_ada',
      folderName: 'B',
      from: 'Acme',
    });
    await api.setTeamMirrored('team_1', 'disconnected', { actorId: 'user_bo', folderName: 'B' });
    expect(calls.map((c) => c.method)).toEqual(['PUT', 'PATCH', 'DELETE']);
    expect(calls[1]!.body).toEqual({ actorId: 'user_ada', folderName: 'B', from: 'Acme' });
    fail = true;
    await expect(
      api.setTeamMirrored('team_1', 'connected', { actorId: 'user_ada', folderName: 'Acme' }),
    ).rejects.toThrow();
  });
});
