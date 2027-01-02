import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ItemRouteContext } from './access';
import { createTeamRoutes, type TeamRouteBindings } from './teams';

// Who reads a team's library and its people, over stand-ins for accounts and the index. Each product's teams.test.ts
// runs its binding.

type Ctx = ItemRouteContext<object>;
type Client = { name: string };
type Bindings = TeamRouteBindings<Ctx, Client, { id: string }, { id: string }>;

const team = (id: string, over: object = {}) => ({
  id,
  name: `Team ${id}`,
  role: 'admin',
  ...over,
});
const person = {
  id: 'm1',
  userId: 'user_bo',
  email: 'bo@example.test',
  role: 'member',
  status: 'joined',
  name: 'Bo',
};

function setup(over: Partial<Bindings> = {}) {
  const teamPeople = vi.fn(async (): Promise<unknown> => [
    person,
    { ...person, userId: 'user_ana', color: 'red' },
  ]);
  const notice = vi.fn(async (_ctx: Ctx, id: string, owner: string) =>
    id === 'team2' ? null : new Response(`${id} ${owner}`),
  );
  const handle = createTeamRoutes<Ctx, Client, { id: string }, { id: string }>({
    collection: 'plans',
    json: (body, init) => Response.json(body, init),
    notFound: () => new Response('not_found', { status: 404 }),
    requireOwner: (ctx) => ctx.resolveOwner() ?? new Response(null, { status: 400 }),
    createTeam: async () => new Response('made', { status: 201 }),
    invites: { at: (s) => s[2] === 'invites', answer: async (_ctx, owner) => new Response(owner) },
    saysOwnSpace: true,
    namesNoTeam: () => false,
    notices: null,
    accountsOf: () => null,
    teamPeople: teamPeople as never,
    index: {
      clientFor: () => ({ name: 'index' }),
      listItems: async () => [{ id: 'i1' }],
      listFolders: async () => [{ id: 'f1' }],
      summaryOf: (item) => ({ item: item.id }),
      folderOf: (folder) => ({ folder: folder.id }),
      refusal: (err) => new Response((err as Error).message, { status: 409 }),
    },
    ...over,
  });
  const ask = (path: string, more: Partial<Ctx> = {}, method = 'GET') =>
    handle({
      request: new Request(`https://api.test/api/${path}`, { method }),
      env: {},
      segments: `api/${path}`.split('/'),
      resolveOwner: () => 'user_ana',
      teams: [team('team1'), team('team2')],
      ...more,
    } as Ctx);
  return { ask, notice, teamPeople };
}

const answered = async (res: Response) => [res.status, await res.text()];
afterEach(() => void vi.restoreAllMocks());

describe('the caller’s teams', () => {
  it('are their token’s, with their own space beside them where the product says it', async () => {
    const { teams, own } = await (
      await setup().ask('teams')
    ).json<{ teams: object[]; own: unknown }>();
    expect(teams[0]).toEqual({
      id: 'team1',
      name: 'Team team1',
      organisation: null,
      createdAt: 0,
      updatedAt: 0,
      myRole: 'admin',
      memberCount: 0,
    });
    expect(own).toBeDefined();
    const bare = await (await setup({ saysOwnSpace: false }).ask('teams')).json<object>();
    expect(Object.keys(bare)).toEqual(['teams']);
  });

  it('are made by the one write, and read by who signs in', async () => {
    expect((await setup().ask('teams', {}, 'POST')).status).toBe(201);
    expect((await setup().ask('teams', { resolveOwner: () => null })).status).toBe(400);
    expect((await setup().ask('teams', { resolveOwner: () => null }, 'PUT')).status).toBe(404);
    expect((await setup().ask('teams/team1')).status).toBe(404);
    expect((await setup().ask('teams/team1/stats')).status).toBe(404);
  });

  it('come with the invitations waiting, where the product asks for them', async () => {
    expect(await (await setup().ask('teams/invites')).text()).toBe('user_ana');
    expect((await setup().ask('teams/other')).status).toBe(404);
    expect((await setup({ invites: null }).ask('teams/invites')).status).toBe(404);
  });
});

describe('a team’s library', () => {
  it('is for somebody in the team', async () => {
    const { ask } = setup();
    expect(await (await ask('teams/team1/library')).json()).toEqual({
      plans: [{ item: 'i1' }],
      folders: [{ folder: 'f1' }],
    });
    expect((await ask('teams/theirs/library')).status).toBe(404);
    expect((await ask('teams/theirs/library', { teams: null })).status).toBe(404);
  });

  it('answers the index’s own refusals', async () => {
    const { index } = { index: (over: object) => ({ ...base, ...over }) };
    const base = {
      clientFor: () => ({ name: 'index' }),
      listItems: async () => Promise.reject(new Error('gone')),
      listFolders: async () => [],
      summaryOf: () => null,
      folderOf: () => null,
      refusal: (err: unknown) => new Response((err as Error).message, { status: 409 }),
    };
    const down = new Response(null, { status: 503 });
    expect(await answered(await setup({ index: index({}) }).ask('teams/team1/library'))).toEqual([
      409,
      'gone',
    ]);
    const none = setup({ index: index({ clientFor: () => down }) });
    expect(await none.ask('teams/team1/library')).toBe(down);
  });
});

describe('a team’s people', () => {
  it('are for a person in it, never an API token', async () => {
    const { ask, teamPeople } = setup();
    const { members } = await (await ask('teams/team1/members')).json<{ members: object[] }>();
    expect(members[0]).toEqual({
      ...person,
      teamId: 'team1',
      color: null,
      createdAt: 0,
      updatedAt: 0,
    });
    expect(members[1]).toMatchObject({ color: 'red' });
    teamPeople.mockClear();
    const refused = [404, '{"error":"team_not_found"}'];
    expect(await answered(await ask('teams/team1/members', { token: { id: 'k' } }))).toEqual(
      refused,
    );
    expect(await answered(await ask('teams/theirs/members'))).toEqual(refused);
    expect(teamPeople).not.toHaveBeenCalled();
    teamPeople.mockResolvedValue(null);
    expect(await answered(await ask('teams/team1/members'))).toEqual(refused);
  });

  // liveworkspace/docs/specs/003-accounts/own-space.md "Who is offered, and who is told".
  it('are for whoever is joined to it now, whatever their token says', async () => {
    const { ask, teamPeople } = setup();
    const refused = [404, '{"error":"team_not_found"}'];
    const own = 'my_user_ana';
    const ana = { ...person, userId: 'user_ana' };
    const asks: [string, Partial<Ctx>][] = [
      // A member, by a token from before they were removed.
      ['team1', {}],
      // Whoever the space was made for: by that token, and by one that names no space of their own since.
      [own, { teams: [team(own, { own: true })] as never }],
      [own, { teams: [] }],
    ];
    for (const [id, who] of asks) {
      teamPeople.mockResolvedValue([person, ana]);
      expect((await ask(`teams/${id}/members`, who)).status).toBe(200);
      for (const people of [[person], [person, { ...ana, status: 'invited' }]]) {
        teamPeople.mockResolvedValue(people);
        expect(await answered(await ask(`teams/${id}/members`, who))).toEqual(refused);
      }
    }
  });

  it('are for an admin of its organisation who entered it without being one of them', async () => {
    const { ask, teamPeople } = setup();
    teamPeople.mockResolvedValue([person]);
    const teams = [team('team1', { via: 'organisation' })] as never;
    expect((await ask('teams/team1/members', { teams })).status).toBe(200);
  });

  it('are nobody’s at a path that names no team', async () => {
    const { ask } = setup({ namesNoTeam: (s) => s[2] === 'invites' });
    expect(await answered(await ask('teams/invites/members'))).toEqual([404, 'not_found']);
  });
});

describe('a product’s own notices', () => {
  it('are for somebody in the team, by any method, and every other write is still refused', async () => {
    const { notice } = setup();
    const { ask } = setup({ notices: { names: new Set(['notify']), handle: notice } });
    expect(await answered(await ask('teams/team1/notify', {}, 'POST'))).toEqual([
      200,
      'team1 user_ana',
    ]);
    expect((await ask('teams/team2/notify', {}, 'POST')).status).toBe(404);
    expect((await ask('teams/theirs/notify', {}, 'POST')).status).toBe(404);
    expect((await ask('teams/team1/library', {}, 'PUT')).status).toBe(404);
    expect((await ask('teams', { resolveOwner: () => null }, 'PUT')).status).toBe(400);
    expect((await ask('teams')).status).toBe(200);
  });
});
