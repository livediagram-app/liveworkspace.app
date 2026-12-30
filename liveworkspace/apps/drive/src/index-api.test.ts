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
    const picture = await createIndexApi(env)
      .forSpace('my_user_ada', 'user_ada')
      .changedSince(1234);
    expect(picture.items.map((i) => i.id)).toEqual(['a']);
    const since = Object.fromEntries(
      urls.map((u) => [u.pathname.split('/').pop(), u.searchParams.get('since')]),
    );
    expect(since).toEqual({ items: '1234', folders: null, trash: null });
  });

  it('reads one item: live and in the space, else null when gone, elsewhere, or trashed', async () => {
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
    const index = createIndexApi(env).forSpace('my_user_ada', 'user_ada');
    expect(await index.readItem('live')).toMatchObject({ id: 'live', name: 'Item live' });
    expect(await index.readItem('binned')).toBeNull();
    expect(await index.readItem('gone')).toBeNull();
    await expect(index.readItem('broken')).rejects.toThrow();
  });
});

// Work Tracker 425: a whole read that spans passes reads one page of one list at a time, from the cursor it kept.
describe('a page of the picture', () => {
  it("reads one page of each list from its cursor, filtered to the space's work", async () => {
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
    const index = createIndexApi(env).forSpace('my_user_ada', 'user_ada');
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

// Contracts > The index: its reads act as the admin who connected it for that space only, and keep only its work; who runs
// the space and is in it, and its flag, are the index's own routes.
describe('one space', () => {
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

  it('reads as the admin for the one space, keeping only that space’s items and folders', async () => {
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
    const picture = await createIndexApi(env).forSpace('team_1', 'user_ada').changedSince(0);
    expect(picture.items.map((i) => i.id)).toEqual(['t']);
    expect(picture.folders.map((f) => f.id)).toEqual(['tf']);
    for (const call of calls) {
      expect(call.headers.get('X-Index-Person')).toBe('user_ada');
      expect(call.headers.get('X-Index-Drive-Team')).toBe('team_1');
    }
  });

  it('takes what a My Work’s owner owns, which the index names no space on, and what an admin of it reads as its', async () => {
    const { env } = recorder((call) =>
      call.url.pathname.endsWith('/folders')
        ? Response.json({ folders: [], nextCursor: null })
        : Response.json({
            items: call.url.pathname.endsWith('/items')
              ? [
                  item('own'),
                  item('seen', { teamId: 'my_user_ada' }),
                  item('t', { teamId: 'team_1' }),
                ]
              : [],
            nextCursor: null,
          }),
    );
    const picture = await createIndexApi(env).forSpace('my_user_ada', 'user_bo').picture();
    expect(picture.items.map((i) => i.id)).toEqual(['own', 'seen']);
  });

  it('asks who runs the space and is in it, with their name for the routes, and says null when the index can’t', async () => {
    const answers: (() => Response | Promise<Response>)[] = [
      () => Response.json({ mirrored: false, admin: true, member: true, included: false }),
      () =>
        Response.json({ mirrored: true, admin: false, member: true, included: true, name: 'Bo' }),
      () => Response.json({ error: 'unavailable' }, { status: 503 }),
      () => Response.json({ admin: 'yes', included: 'no', name: 7 }),
      () => {
        throw new Error('down');
      },
    ];
    const { env, calls } = recorder(() => answers.shift()!());
    const api = createIndexApi(env);
    let charged = 0;
    expect(
      await api.spaceStanding('team_1', 'user_ada', { charge: () => charged++ } as never),
    ).toEqual({ admin: true, member: true, included: false, mirrored: false });
    expect(charged).toBe(1);
    expect(await api.spaceAccess('team_1', 'user_bo')).toEqual({
      admin: false,
      member: true,
      included: true,
      mirrored: true,
      name: 'Bo',
    });
    const unknown = { admin: null, member: null, included: null, mirrored: null, name: null };
    for (let i = 0; i < 3; i++)
      expect(await api.spaceAccess('team_1', 'user_ada')).toEqual(unknown);
    expect(calls[0]!.url.pathname).toBe('/api/index/app/teams/team_1/drive');
    expect(calls[0]!.url.searchParams.get('person')).toBe('user_ada');
    expect(calls[0]!.url.searchParams.get('name')).toBeNull();
    expect(calls[1]!.url.searchParams.get('name')).toBe('1');
    expect(calls[0]!.headers.get('Authorization')).toBe('Bearer index-drive-key');
  });

  it('asks which of a person’s spaces have a sync in one read, null when the index can’t say', async () => {
    const answers: (() => Response)[] = [
      () => Response.json({ mirrored: ['team_1', 'elsewhere'] }),
      () => Response.json({}),
      () => new Response(null, { status: 503 }),
      () => {
        throw new Error('down');
      },
    ];
    const { env, calls } = recorder(() => answers.shift()!());
    const api = createIndexApi(env);
    expect(await api.mirroredAmong([])).toEqual([]);
    expect(calls).toHaveLength(0);
    expect(await api.mirroredAmong(['my_user_ada', 'team_1'])).toEqual(['team_1']);
    expect(`${calls[0]!.url.pathname}${calls[0]!.url.search}`).toBe(
      '/api/index/app/drive/spaces?ids=my_user_ada,team_1',
    );
    for (let i = 0; i < 3; i++) expect(await api.mirroredAmong(['team_1'])).toBeNull();
  });

  it('sends each change to the space’s flag as its own method and words, and throws when the index refuses', async () => {
    let fail = false;
    const { env, calls } = recorder(() => new Response(null, { status: fail ? 500 : 204 }));
    const api = createIndexApi(env);
    const audit = { actorId: 'user_ada', folderName: 'Acme' };
    await api.setSpaceMirrored('team_1', 'connected', audit);
    await api.setSpaceMirrored('team_1', 'noted', audit);
    await api.setSpaceMirrored('team_1', 'renamed', { ...audit, from: 'Old' });
    await api.setSpaceMirrored('team_1', 'paused', audit);
    await api.setSpaceMirrored('team_1', 'resumed', audit);
    await api.setSpaceMirrored('team_1', 'disconnected', audit);
    await api.setSpaceMirrored('team_1', 'stopped', { ...audit, stopped: 'left' });
    expect(calls.map((c) => [c.method, c.body])).toEqual([
      ['PUT', audit],
      ['PUT', { ...audit, quiet: true }],
      ['PATCH', { ...audit, from: 'Old' }],
      ['PATCH', { ...audit, paused: true }],
      ['PATCH', { ...audit, paused: false }],
      ['DELETE', audit],
      ['DELETE', { ...audit, stopped: 'left' }],
    ]);
    fail = true;
    await expect(api.setSpaceMirrored('team_1', 'connected', audit)).rejects.toThrow();
  });
});
