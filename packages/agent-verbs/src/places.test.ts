import { ApiError } from '@liveworkspace/api-client';
import { describe, expect, it, vi } from 'vitest';
import { VerbRefusal } from './define';
import {
  placeAsked,
  placeBody,
  placeLabel,
  placeRefused,
  placeWords,
  spaceFolders,
  type PlaceAsked,
} from './places';

const folder = (
  id: string,
  name: string,
  teamId: string | null = null,
  parentId: string | null = null,
) => ({
  id,
  name,
  parentId,
  teamId,
});
const FOLDERS = [
  folder('f-finance', 'Finance'),
  folder('f-clients', 'Clients'),
  folder('f-acme', 'Acme', null, 'f-clients'),
  folder('f-retros', 'Retros'),
  folder('t-retros', 'Retros', 't_eng'),
  folder('t-specs', 'Specs', 't_eng'),
  folder('o-plans', 'Plans', 't_ops'),
];

function world(
  own: { id: string; name: string } | null = { id: 'my_user_ada', name: 'Ada’s Space' },
) {
  const json = vi.fn(async (path: string) => {
    if (path === '/teams')
      return {
        teams: [
          { id: 't_ops', name: 'Ops' },
          { id: 't_eng', name: 'Engineering' },
          { id: 't_twin1', name: 'Twins' },
          { id: 't_twin2', name: 'Twins' },
        ],
        own,
      };
    const team = new URL(path, 'https://x').searchParams.get('team');
    if (team === 'all') return { folders: FOLDERS };
    return {
      folders: FOLDERS.filter((f) => (team === 'personal' ? !f.teamId : f.teamId === team)),
    };
  });
  return { api: { json: json as <T>(path: string) => Promise<T> }, json };
}

const ask = (asked: PlaceAsked) => placeAsked(world().api, asked);
const said = async (asked: PlaceAsked) => {
  const err = await ask(asked).catch((e: unknown) => e);
  expect(err).toBeInstanceOf(VerbRefusal);
  return (err as VerbRefusal).message;
};

describe('placeAsked', () => {
  it('asks nothing when no place is named, blank words included', async () => {
    const { api, json } = world();
    expect(await placeAsked(api, {})).toBeNull();
    expect(await placeAsked(api, { folder: ' ', space: '' })).toBeNull();
    expect(json).not.toHaveBeenCalled();
  });

  it('finds a folder of My Work by its name in any case, a path, an id, and with the space said', async () => {
    const finance = {
      folderId: 'f-finance',
      path: 'Finance',
      teamId: 'personal',
      space: 'Ada’s Space',
    };
    expect(await ask({ folder: 'finance' })).toEqual(finance);
    expect(await ask({ folder: ' Finance ', space: 'My Work' })).toEqual(finance);
    expect(await ask({ folder: 'f-finance', space: "ada's space" })).toEqual(finance);
    for (const words of ['Acme', 'clients/acme', 'f-acme'])
      expect(await ask({ folder: words })).toMatchObject({
        folderId: 'f-acme',
        path: 'Clients/Acme',
      });
  });

  it('finds a team’s folder, and a space’s top', async () => {
    expect(await ask({ folder: 'Specs' })).toMatchObject({ folderId: 't-specs', teamId: 't_eng' });
    expect(await ask({ space: 'engineering' })).toEqual({
      folderId: null,
      path: null,
      teamId: 't_eng',
      space: 'Engineering',
    });
    expect(await ask({ space: 'personal' })).toMatchObject({ folderId: null, teamId: 'personal' });
  });

  it('lists two folders of one name to choose from, and the space told decides', async () => {
    const words = await said({ folder: 'Retros' });
    expect(words).toContain('"Retros" is 2 folders');
    expect(words).toContain('“Retros” in Ada’s Space (f-retros)');
    expect(words).toContain('“Retros” in Engineering (t-retros)');
    expect(await ask({ folder: 'Retros', space: 'Engineering' })).toMatchObject({
      folderId: 't-retros',
    });
  });

  it('says a folder is in another space than the one named, rather than using it', async () => {
    const words = await said({ folder: 'Specs', space: 'My Work' });
    expect(words).toContain('There is no folder "Specs" in Ada’s Space.');
    expect(words).toContain('“Specs” in Engineering (t-specs)');
  });

  it('says an unknown folder is unknown, with the nearest', async () => {
    expect(await said({ folder: 'Fin' })).toContain('The nearest: “Finance” in Ada’s Space');
    expect(await said({ folder: 'Zebra' })).toBe(
      'There is no folder "Zebra" in any space you are in.',
    );
    expect(await said({ folder: 'Zebra', space: 'Ops' })).toBe(
      'There is no folder "Zebra" in Ops, or any other space you are in.',
    );
  });

  it('says an unknown space is unknown with theirs, and two of one name by their ids', async () => {
    const unknown = await said({ space: 'Legal' });
    expect(unknown).toContain('You are in no space called "Legal"');
    expect(unknown).toContain('t_ops');
    const twins = await said({ folder: 'Plans', space: 'twins' });
    expect(twins).toContain('t_twin1');
    expect(twins).toContain('t_twin2');
  });

  it('names only their own space to a person in no others, and reads no folders as none', async () => {
    const json = async (path: string) => (path === '/teams' ? { teams: [] } : {});
    const api = { json: json as <T>(p: string) => Promise<T> };
    await expect(placeAsked(api, { space: 'Legal' })).rejects.toThrow(
      'You are in no space called "Legal". Yours: "personal".',
    );
    expect(await spaceFolders(api)).toEqual([{ id: 'personal', name: 'My Work', folders: [] }]);
  });

  it('lists ten of many matches and counts the rest', async () => {
    const json = async (path: string) =>
      path === '/teams'
        ? { teams: [] }
        : { folders: Array.from({ length: 14 }, (_, i) => folder(`same-${i}`, 'Notes')) };
    const err = (await placeAsked(
      { json: json as <T>(p: string) => Promise<T> },
      { folder: 'notes' },
    ).catch((e: unknown) => e)) as VerbRefusal;
    expect(err.message).toContain('"notes" is 14 folders');
    expect(err.message).toContain('in My Work (same-0)');
    expect(err.message).toContain('; and 4 more');
  });

  it('passes on a failed read instead of calling the space unknown', async () => {
    const api = {
      json: async () => {
        throw new ApiError(503, '{"error":"index_unavailable"}');
      },
    };
    await expect(placeAsked(api, { space: 'Ops' })).rejects.toBeInstanceOf(ApiError);
  });
});

describe('spaceFolders', () => {
  it('lists every space, the person’s own first and the teams by name, with paths', async () => {
    const spaces = await spaceFolders(world().api);
    expect(spaces.map((s) => s.name)).toEqual([
      'Ada’s Space',
      'Engineering',
      'Ops',
      'Twins',
      'Twins',
    ]);
    expect(spaces[0]!.folders.map((f) => f.path)).toEqual([
      'Clients',
      'Clients/Acme',
      'Finance',
      'Retros',
    ]);
    expect(spaces[3]!.folders).toEqual([]);
  });

  it('lists one space alone, and My Work for a person with no space name', async () => {
    expect(await spaceFolders(world().api, 'Ops')).toEqual([
      { id: 't_ops', name: 'Ops', folders: [{ id: 'o-plans', path: 'Plans' }] },
    ]);
    expect((await spaceFolders(world(null).api))[0]).toMatchObject({
      id: 'personal',
      name: 'My Work',
    });
  });
});

describe('a place’s words and its refusals', () => {
  const place = { folderId: 'f', path: 'Clients/Acme', teamId: 't', space: 'Ops' };
  const top = { ...place, folderId: null, path: null };

  it('says and sends the folder, or the space for its top', () => {
    expect([placeWords(place), placeWords(top)]).toEqual(['“Clients/Acme” in Ops', 'Ops']);
    expect([placeLabel(place), placeLabel(top)]).toEqual(['Clients/Acme in Ops', 'Ops']);
    expect(placeBody(place)).toEqual({ folderId: 'f', teamId: 't' });
    expect(placeBody(top)).toEqual({ folderId: null, teamId: 't' });
    expect(placeBody(null)).toEqual({});
  });

  const words = (at: typeof place | null, err: unknown) => {
    try {
      placeRefused(at, 'Nothing was made.')(err);
      return null;
    } catch (e) {
      return e;
    }
  };
  const refused = (status: number, error: string) =>
    new ApiError(status, JSON.stringify({ error }));

  it('names a folder the person can’t add to, one that is gone, and a read-only connection', () => {
    expect((words(place, refused(403, 'not_team_member')) as Error).message).toBe(
      'You can’t add to “Clients/Acme” in Ops: only people who have joined that space can. Nothing was made.',
    );
    expect((words(place, refused(404, 'folder_not_found')) as Error).message).toContain(
      '“Clients/Acme” in Ops is gone',
    );
    expect((words(place, refused(403, 'read_only_token')) as Error).message).toContain(
      'Nothing was made. This connection is read-only',
    );
  });

  it('leaves every other error as it is', () => {
    for (const err of [refused(400, 'bad_request'), refused(503, 'x'), new TypeError('offline')])
      expect(words(place, err)).toBe(err);
    const noPlace = refused(403, 'not_team_member');
    expect(words(null, noPlace)).toBe(noPlace);
  });
});
