import {
  IndexError,
  type IndexClient,
  type Item,
  type ShareLink,
} from '@liveworkspace/index-client';
import { describe, expect, it, vi } from 'vitest';
import { moveDoorOf, throughMoveDoor, type ItemMovePlan, type MoveDeps } from './move-doors';

const ADA = 'user_ada';
const ITEM = {
  id: 'd1',
  title: 'Budget',
  ownerId: ADA,
  teamId: null,
  folderId: 'f1',
  trashedAt: null,
  archivedAt: null,
  sharedVia: null,
} as unknown as Item;

const person = (userId: string | null, name: string | null = null, status = 'joined') => ({
  userId,
  name,
  status,
});
const PEOPLE: Record<string, ReturnType<typeof person>[] | null> = {
  my_user_ada: [person(ADA, 'Ada')],
  t_fin: [
    person(ADA, 'Ada'),
    person('user_bob', 'Bob'),
    person('user_cy'),
    person(null, null, 'invited'),
    person('user_dee', 'Dee', 'invited'),
  ],
  t_ops: [person(ADA, 'Ada'), person('user_bob', 'Bob'), person('user_eve', 'Eve')],
  t_other: [person('user_eve', 'Eve')],
};

function door(
  over: Partial<MoveDeps> & { item?: Partial<Item>; links?: Partial<ShareLink>[] } = {},
) {
  const { item = {}, links = [], ...rest } = over;
  const updateItem = vi.fn(async (_id: string, input: object) => ({
    item: { ...ITEM, ...item, ...input },
  }));
  const client = {
    getItem: vi.fn(async () => ({ item: { ...ITEM, ...item } })),
    listShareLinks: vi.fn(async () => ({ links, passwordSet: false })),
    updateItem,
  } as unknown as IndexClient;
  const run = () =>
    throughMoveDoor({
      client,
      door: 'plan',
      itemId: 'd1',
      team: null,
      body: {},
      personId: ADA,
      teams: [{ id: 't_fin' }, { id: 't_ops' }],
      peopleOf: async (id) => PEOPLE[id] ?? null,
      ...rest,
    });
  return { run, updateItem, client };
}

const planOf = async (d: ReturnType<typeof door>): Promise<ItemMovePlan> => {
  const answer = await d.run();
  if (!('move' in answer)) throw new Error(JSON.stringify(answer));
  return answer.move;
};

describe('moveDoorOf', () => {
  it('is GET or POST on an item’s move, and nothing else', () => {
    const at = ['api', 'documents', 'd1', 'move'];
    expect(moveDoorOf(at, 'GET')).toBe('plan');
    expect(moveDoorOf(at, 'POST')).toBe('move');
    expect(moveDoorOf(at, 'DELETE')).toBeNull();
    expect(moveDoorOf(at.slice(0, 3), 'POST')).toBeNull();
    expect(moveDoorOf([...at, 'x'], 'POST')).toBeNull();
    expect(moveDoorOf(['api', 'documents', '', 'move'], 'POST')).toBeNull();
    expect(moveDoorOf(['api', 'documents', 'd1', 'copy'], 'POST')).toBeNull();
  });
});

describe('the plan', () => {
  it('changes nothing in the space it is in, by every name for it, and asks who is in none', async () => {
    const peopleOf = vi.fn();
    for (const team of [null, 'personal', 'my_user_ada']) {
      const plan = await planOf(door({ team, peopleOf }));
      expect(plan).toMatchObject({
        changesSpace: false,
        from: { teamId: null, folderId: 'f1' },
        to: { teamId: null },
      });
    }
    expect(peopleOf).not.toHaveBeenCalled();
    expect(await planOf(door({ team: 't_fin', item: { teamId: 't_fin' } }))).toMatchObject({
      changesSpace: false,
    });
  });

  it('says who gains access from My Work to a team: joined people alone, never the mover', async () => {
    const plan = await planOf(door({ team: 't_fin' }));
    expect(plan).toMatchObject({
      name: 'Budget',
      changesSpace: true,
      to: { teamId: 't_fin' },
      gains: { count: 2, names: ['Bob'] },
      loses: { count: 0, names: [] },
      linked: false,
      posted: false,
    });
    expect(plan.version).toMatch(/^[0-9a-f]{12}$/);
  });

  it('says who loses it between teams, and back to their own space by its own id', async () => {
    const across = await planOf(door({ team: 't_ops', item: { teamId: 't_fin' } }));
    expect(across.gains).toEqual({ count: 1, names: ['Eve'] });
    expect(across.loses).toEqual({ count: 1, names: [] });
    const home = await planOf(
      door({
        team: 'sp_own',
        item: { teamId: 't_fin' },
        teams: [{ id: 'sp_own', own: true }, { id: 't_fin' }],
        peopleOf: async (id) => (id === 'sp_own' ? [person(ADA)] : PEOPLE[id]!),
      }),
    );
    expect(home).toMatchObject({ to: { teamId: null }, loses: { count: 2, names: ['Bob'] } });
  });

  it('names six people at most and counts them all', async () => {
    const many = [
      person(ADA),
      ...Array.from({ length: 9 }, (_, i) => person(`user_${i}`, `P${i}`)),
    ];
    const plan = await planOf(
      door({ team: 't_fin', peopleOf: async (id) => (id === 't_fin' ? many : [person(ADA)]) }),
    );
    expect(plan.gains).toEqual({ count: 9, names: ['P0', 'P1', 'P2', 'P3', 'P4', 'P5'] });
  });

  it('tells a live share link from a Community post’s, and passes over one that has ended', async () => {
    const link = (over: Partial<ShareLink>) => ({ code: 'X', expiresAt: null, ...over });
    const facts = async (links: Partial<ShareLink>[]) => {
      const { linked, posted } = await planOf(door({ team: 't_fin', links }));
      return { linked, posted };
    };
    expect(await facts([link({})])).toEqual({ linked: true, posted: false });
    expect(await facts([link({ public: true })])).toEqual({ linked: false, posted: true });
    expect(await facts([link({ expiresAt: 1 })])).toEqual({ linked: false, posted: false });
    expect(await facts([link({ expiresAt: Date.now() + 60_000 })])).toMatchObject({ linked: true });
  });

  it('has another version once who is in the space, or a link, changes', async () => {
    const first = await planOf(door({ team: 't_fin' }));
    expect((await planOf(door({ team: 't_fin' }))).version).toBe(first.version);
    const linked = await planOf(door({ team: 't_fin', links: [{ code: 'X', expiresAt: null }] }));
    const fewer = await planOf(
      door({
        team: 't_fin',
        peopleOf: async () => [person(ADA), person('user_cy')],
        item: { teamId: 't_ops' },
      }),
    );
    expect(new Set([first.version, linked.version, fewer.version]).size).toBe(3);
  });

  it('says nobody knows while accounts can’t, for a space the token claims', async () => {
    const plan = await planOf(door({ team: 't_fin', peopleOf: async () => null }));
    expect(plan).toMatchObject({ changesSpace: true, gains: null, loses: null });
    expect(await door({ team: 't_other', peopleOf: async () => null }).run()).toEqual({
      status: 403,
      error: 'not_team_member',
    });
  });

  it('tells someone outside the space nothing of who is in it', async () => {
    expect(await door({ team: 't_other' }).run()).toEqual({
      status: 403,
      error: 'not_team_member',
    });
  });

  it('refuses an empty team', async () => {
    expect(await door({ team: '' }).run()).toEqual({ status: 400, error: 'invalid_team' });
  });
});

describe('the move', () => {
  const move = (body: Record<string, unknown>, over: Parameters<typeof door>[0] = {}) =>
    door({ door: 'move', body, ...over });

  it('names the space at the index only when the body does, so the folder alone can’t leave it', async () => {
    const d = move({ folderId: 'f2' });
    expect(await d.run()).toMatchObject({ item: { folderId: 'f2' } });
    expect(d.updateItem).toHaveBeenCalledWith('d1', { folderId: 'f2' });
  });

  it('takes a team, and personal as the caller’s own space, at the top when no folder is named', async () => {
    const team = move({ folderId: 'f9', teamId: 't_fin' });
    await team.run();
    expect(team.updateItem).toHaveBeenCalledWith('d1', { folderId: 'f9', teamId: 't_fin' });
    const own = move({ teamId: 'personal' }, { item: { teamId: 't_fin' } });
    await own.run();
    expect(own.updateItem).toHaveBeenCalledWith('d1', { folderId: null, teamId: null });
  });

  it('refuses a body that names no place, or is no place, and asks the index nothing', async () => {
    for (const body of [{}, { folderId: 7 }, { folderId: '' }, { teamId: {} }]) {
      const d = move(body);
      expect(await d.run()).toEqual({ status: 400, error: 'invalid_body' });
      expect(d.client.getItem).not.toHaveBeenCalled();
    }
  });

  it.each([
    [{ trashedAt: 5 }, 409, 'trashed'],
    [{ archivedAt: 5 }, 409, 'archived'],
    [{ sharedVia: 'CODE' }, 403, 'forbidden'],
  ])('moves nothing that is %j', async (item, status, error) => {
    const d = move({ folderId: null }, { item });
    expect(await d.run()).toEqual({ status, error });
    expect(d.updateItem).not.toHaveBeenCalled();
  });

  it('answers the index’s refusal as its own', async () => {
    const d = move({ folderId: 'gone' });
    d.updateItem.mockRejectedValueOnce(new IndexError(404, 'folder_not_found'));
    expect(await d.run()).toEqual({ status: 404, error: 'folder_not_found' });
  });
});
