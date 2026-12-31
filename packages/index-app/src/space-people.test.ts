import type { TeamPerson } from '@liveworkspace/auth-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createItemReaders, type ReadableItem } from './item-readers';
import { readSpacePeople } from './space-people';

// Who hears of a file in a person's own space, in both its forms (own-space.md): the same people either way, and never
// somebody taken out of it, whoever made the file.
const CREDENTIALS = { accountsUrl: 'https://accounts.test', clientId: 'app', clientSecret: 's' };
const person = (userId: string, role: 'admin' | 'member' = 'member'): TeamPerson => ({
  id: `m_${userId}`,
  userId,
  email: `${userId}@x.test`,
  name: userId,
  role,
  status: 'joined',
});

// Accounts' record of each space: its people, or `down`. None for one it doesn't know.
let spaces: Record<string, TeamPerson[] | 'down'>;
let asked: string[];
const fetcher = (async (_url: string, init: RequestInit) => {
  const { teamId } = JSON.parse(init.body as string) as { teamId: string };
  asked.push(teamId);
  const held = spaces[teamId];
  if (held === 'down') return new Response(null, { status: 503 });
  if (!held) return new Response(null, { status: 404 });
  return Response.json({ team: { id: teamId, name: 'Space' }, members: held });
}) as unknown as typeof fetch;

beforeEach(() => {
  spaces = {};
  asked = [];
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe('the people in a space', () => {
  it('are accounts’ answer, for the space made for somebody as for any other', async () => {
    spaces.my_user_ada = [person('user_bea', 'admin')];
    const ids = async (id: string) =>
      (await readSpacePeople(CREDENTIALS, id, fetcher))?.map((p) => p.userId) ?? null;
    expect(await ids('my_user_ada')).toEqual(['user_bea']);
    expect(await ids('team_gone')).toBeNull();
    // Accounts has no record of it: theirs alone.
    expect(await ids('my_user_cy')).toEqual(['user_cy']);
  });

  it('is a guest alone, with nobody asked', async () => {
    expect(await readSpacePeople(CREDENTIALS, 'my_guest_g', fetcher)).toMatchObject([
      { userId: 'guest_g' },
    ]);
    expect(asked).toEqual([]);
  });

  it('is no answer, never its owner alone, while accounts can’t say', async () => {
    spaces.my_user_ada = 'down';
    await expect(readSpacePeople(CREDENTIALS, 'my_user_ada', fetcher)).rejects.toThrow();
  });
});

describe('who may be told of a file', () => {
  const SPACE = 'my_user_ada';
  const file = (teamId: string | null): ReadableItem => ({ id: 'i1', ownerId: 'user_ada', teamId });
  const everyone = ['user_ada', 'user_bea', 'user_cy', 'user_dee', 'guest_g'];
  // Dee opened it through a link before; nobody else is let in without a space.
  const readers = () =>
    createItemReaders<object>({
      teamPeople: (_env, id) => readSpacePeople(CREDENTIALS, id, fetcher),
      indexGrants: async (_env, _item, id) => id === 'user_dee',
    });

  it('is the same for its owner alone in both forms', async () => {
    spaces[SPACE] = [person('user_ada', 'admin')];
    const old = await readers().readers({}, file(null), everyone);
    expect(old).toEqual(['user_ada', 'user_dee']);
    expect(await readers().readers({}, file(SPACE), everyone)).toEqual(old);
    // Put back, its record gone.
    spaces = {};
    expect(await readers().readers({}, file(SPACE), everyone)).toEqual(old);
  });

  it('is everyone in it once it is shared, and never the one it was made for once they are out', async () => {
    spaces[SPACE] = [person('user_ada', 'admin'), person('user_bea', 'admin'), person('user_cy')];
    expect(await readers().readers({}, file(SPACE), everyone)).toEqual(everyone.slice(0, 4));
    spaces[SPACE] = [person('user_bea', 'admin'), person('user_cy')];
    expect(await readers().readers({}, file(SPACE), everyone)).toEqual([
      'user_bea',
      'user_cy',
      'user_dee',
    ]);
    // A file nobody opened since still names no space: they are out of it all the same.
    expect(await readers().readers({}, file(null), everyone)).toEqual(['user_dee']);
    spaces[SPACE] = 'down';
    expect(await readers().mayRead({}, file(SPACE), 'user_ada')).toBe(false);
    expect(await readers().mayRead({}, file(null), 'user_ada')).toBe(true);
  });
});
