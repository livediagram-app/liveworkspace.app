import { describe, expect, it } from 'vitest';
import { fakeApi } from './testing/product';
import { isOwn, ownSpace, ownSpaceName, readSpaces, spaceNamed } from './spaces';

const crew = { id: 't1', name: 'Crew' };
const bea = { id: 'my_user_bea', name: 'Bea’s Space' };
const ada = { id: 'my_user_ada', name: 'Ada’s Space' };
const failing = () => Response.json({ error: 'internal' }, { status: 500 });

// An api from before the own space was named, or an account not converted.
const unnamed = () => fakeApi({ '/teams': { teams: [crew, bea] } });
const named = (teams: unknown[] = [crew, bea], own: unknown = ada) =>
  fakeApi({ '/teams': { teams, own } });

describe('a space named by the person asking', () => {
  it('is their own by personal, by My Work, by its name and by its id, said by its name', async () => {
    for (const ref of ['personal', 'My Work', ' my work', 'Ada’s Space', "ada's space", ada.id])
      expect(await spaceNamed(named(), ref, 'ls')).toEqual({ id: 'personal', name: 'Ada’s Space' });
  });

  it('is called My Work when it has no name yet, or none can be read', async () => {
    const mine = { id: 'personal', name: 'My Work' };
    for (const own of [null, { id: 'my_user_ada', name: ' ' }])
      expect(await spaceNamed(named([], own), 'personal', 'ls')).toEqual(mine);
    expect(await spaceNamed(unnamed(), 'My Work', 'ls')).toEqual(mine);
    expect(await spaceNamed(fakeApi({ '/teams': failing }), 'personal', 'ls')).toEqual(mine);
    // By the id others know it by, from an api that names none.
    expect(await spaceNamed(unnamed(), ada.id, 'ls')).toEqual({ id: ada.id, name: 'My Work' });
  });

  it('is one they are in by its id or its name, somebody else’s own included, and refused otherwise', async () => {
    expect(await spaceNamed(named(), 'my_user_bea', 'ls')).toEqual(bea);
    expect(await spaceNamed(named(), 'crew', 'ls')).toEqual(crew);
    await expect(spaceNamed(named(), 'my_notes', 'ls')).rejects.toMatchObject({
      code: 'not_found',
      lines: ['t1  "Crew"', 'my_user_bea  "Bea’s Space"'],
    });
    await expect(spaceNamed(fakeApi({ '/teams': failing }), 'crew', 'ls')).rejects.toMatchObject({
      status: 500,
    });
  });

  it('never answers somebody else’s own space as the caller’s', async () => {
    await expect(spaceNamed(named(), 'my_user_cy', 'ls')).rejects.toMatchObject({
      code: 'not_found',
    });
  });

  it('is refused, not guessed, when another space has its name', async () => {
    const twin = named([{ id: 't2', name: 'ADA’S SPACE' }]);
    await expect(spaceNamed(twin, 'Ada’s Space', 'ls')).rejects.toMatchObject({
      code: 'ambiguous',
      lines: ['my_user_ada  "Ada’s Space"', 't2  "ADA’S SPACE"'],
    });
    expect((await spaceNamed(twin, 'my_user_ada', 'ls')).id).toBe('personal');
    expect((await spaceNamed(twin, 't2', 'ls')).id).toBe('t2');
  });

  it('reaches a team really called Personal by its id', async () => {
    const team = { id: 't3', name: 'Personal' };
    expect((await spaceNamed(named([team]), 'Personal', 'ls')).id).toBe('personal');
    expect(await spaceNamed(named([team]), 't3', 'ls')).toEqual(team);
  });
});

describe('the person’s spaces as read', () => {
  it('never holds their own among the others', async () => {
    expect(await readSpaces(named([ada, crew]))).toEqual({ own: ada, joined: [crew] });
    expect(await readSpaces(fakeApi({ '/teams': {} }))).toEqual({ own: null, joined: [] });
  });

  it('are asked for once by a client that has read them, and once when the read failed', async () => {
    const api = named();
    await readSpaces(api);
    expect(await ownSpaceName(api)).toBe('Ada’s Space');
    expect(await ownSpace(api)).toEqual(ada);
    expect(api.calls).toEqual(['/teams']);
    const down = fakeApi({ '/teams': failing });
    await expect(readSpaces(down)).rejects.toMatchObject({ status: 500 });
    expect(await ownSpaceName(down)).toBe('My Work');
    expect(down.calls).toEqual(['/teams']);
  });

  it('knows every word for their own', () => {
    for (const ref of ['personal', 'my work', "ADA'S SPACE", ada.id])
      expect(isOwn(ref, ada)).toBe(true);
    expect(isOwn('Crew', ada)).toBe(false);
    expect(isOwn(ada.id, null)).toBe(false);
  });
});
