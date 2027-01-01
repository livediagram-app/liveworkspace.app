import type { ItemGrant } from '@liveworkspace/index-app';
import { describe, expect, it, vi } from 'vitest';
import type { ItemRouteContext } from './access';
import {
  createRoomRoutes,
  ownerStamps,
  type JoiningSession,
  type RoomRouteBindings,
} from './room-routes';

// Who a room lets in and what it is told of them, over stand-ins for the index and the room. Each product's room route
// tests run its binding (testing/room-routes-suite.ts).

type Env = { INDEX_KEY: string; INDEX_ORIGIN: string };
type Ctx = ItemRouteContext<Env> & {
  workbench?: ReturnType<RoomRouteBindings<ItemRouteContext<unknown>>['workbenchOf']>;
};
type Claims = JoiningSession<Env>['claims'];

const env: Env = { INDEX_KEY: 'a-key', INDEX_ORIGIN: 'https://index.test' };
const session = {
  level: 'participate' as const,
  pairingId: 'pair1',
  scope: 'document',
  ownerId: 'user_ana',
  sessionId: 's1',
};

function setup(
  over: Partial<RoomRouteBindings<Ctx>> & {
    grant?: Partial<ItemGrant> | null | Response;
    claims?: Partial<Claims> | null;
    standing?: 'archived' | 'trashed' | null;
    post?: string;
  } = {},
) {
  const { grant, claims, standing = null, post = 'POST', ...rest } = over;
  const signed: ItemGrant = {
    item: 'i1',
    level: 'edit',
    tab: null,
    sub: 'user_ana',
    team: null,
    exp: 2000,
    shareCode: null,
    token: 'signed',
    ...(grant instanceof Response ? {} : grant),
  };
  const held: Claims = {
    item: 'i1',
    level: 'edit',
    tab: null,
    sub: 'user_ana',
    exp: 2000,
    iat: 1000,
    ...claims,
  } as Claims;
  const joined: Request[] = [];
  const forgetGrant = vi.fn();
  const noteTokenRoom = vi.fn(async () => undefined);
  const noteWorkbenchRoom = vi.fn(async () => undefined);
  const codes: (string | null)[] = [];
  const handle = createRoomRoutes<Ctx>({
    itemHeader: 'X-Verified-Item',
    indexService: {
      forgetGrant,
      verifyGrant: async (_env: object, token: string) =>
        claims === null || token !== 'signed' ? null : held,
    } as never,
    resolveGrant: async () => (grant === null ? null : grant instanceof Response ? grant : signed),
    grantCallerOf: () => ({ kind: 'bearer', token: null, visitor: null }),
    room: () => ({ standingRefusal: async () => standing }),
    join: async (_env, id, request) => {
      joined.push(request);
      return new Response(`joined ${id}`);
    },
    isCommunityCode: async (_env, _id, code) => {
      codes.push(code);
      return code === post;
    },
    communityCodeOf: ({ shareCode }) => shareCode,
    refusesSiteLink: true,
    workbenchOf: (ctx) => ctx.workbench ?? null,
    capsTickets: true,
    adderKeyFor: async (id, person) => `adder:${id}:${person}`,
    isAccount: (person) => person.startsWith('user_'),
    stamps: async ({ claims: c }) =>
      ownerStamps(c, { owner: 'X-Verified-Owner', team: 'X-Verified-Team' }),
    noteTokenRoom,
    noteWorkbenchRoom,
    putAwayAnswers: {
      archived: () => new Response(null, { status: 409 }),
      trashed: () => new Response(null, { status: 410 }),
    },
    responses: {
      json: (body, init) => Response.json(body, init),
      badRequest: (message) => new Response(message, { status: 400 }),
      forbidden: (reason = 'forbidden') => new Response(reason, { status: 403 }),
      notFound: () => new Response(null, { status: 404 }),
      trashed: () => new Response('trashed', { status: 410 }),
    },
    ...rest,
  });
  const ask = (method: string, path: string, more: Partial<Ctx> = {}, headers = {}) => {
    const url = new URL(`https://api.test/api/items/i1/${path}`);
    return handle({
      request: new Request(url, { method, headers }),
      env,
      url,
      segments: url.pathname.slice(1).split('/'),
      accountUserId: null,
      verifiedUserId: null,
      accountEmail: null,
      resolveOwner: () => 'user_ana',
      ...more,
    });
  };
  const ticket = async (more?: Partial<Ctx>, query = '') => {
    const res = (await ask('POST', `room-ticket${query}`, more))!;
    return (await res.json()) as Record<string, unknown> & { ticket: string };
  };
  const join = async (t = 'signed', headers = {}) =>
    (await ask('GET', `ws?t=${encodeURIComponent(t)}`, {}, headers))!;
  return { ask, ticket, join, joined, codes, forgetGrant, noteTokenRoom, noteWorkbenchRoom };
}

const answered = async (res: Response | null) => [res!.status, await res!.text()];

describe('which paths are the room’s', () => {
  it.each([
    ['GET', 'room-ticket'],
    ['POST', 'ws'],
    ['POST', 'room-ticket/more'],
    ['GET', 'tabs'],
  ])('leaves %s %s to the other routes', async (method, path) => {
    expect(await setup().ask(method, path)).toBeNull();
  });
});

describe('a ticket', () => {
  it('is the grant itself for a person’s editor', async () => {
    const { ticket, noteTokenRoom, noteWorkbenchRoom } = setup();
    expect(await ticket()).toEqual({ ticket: 'signed' });
    expect(noteTokenRoom).not.toHaveBeenCalled();
    expect(noteWorkbenchRoom).not.toHaveBeenCalled();
  });

  it('is refused with no grant, and for an item that was put away', async () => {
    const asked = new Response('password', { status: 401 });
    expect(await setup({ grant: asked }).ask('POST', 'room-ticket')).toBe(asked);
    expect((await setup({ grant: null }).ask('POST', 'room-ticket'))!.status).toBe(404);
    const away = setup({ standing: 'archived' });
    expect((await away.ask('POST', 'room-ticket'))!.status).toBe(409);
    expect(away.forgetGrant).toHaveBeenCalled();
    const trashed = setup({ grant: { trashed: true } });
    expect(await answered(await trashed.ask('POST', 'room-ticket'))).toEqual([410, 'trashed']);
  });

  it('is refused to a Community visitor, and to a website’s where the product says so', async () => {
    const refused = [403, 'community_link'];
    const visitor = setup({ grant: { shareCode: 'POST' } });
    expect(await answered(await visitor.ask('POST', 'room-ticket'))).toEqual(refused);
    const site = { grant: { site: true as const } };
    expect(await answered(await setup(site).ask('POST', 'room-ticket'))).toEqual(refused);
    const open = setup({ ...site, refusesSiteLink: false });
    expect((await open.ask('POST', 'room-ticket'))!.status).toBe(200);
  });

  it('carries a Participant’s adder key, and nobody else’s', async () => {
    const at = async (grant: Partial<ItemGrant>, over = {}) =>
      (await setup({ grant, ...over }).ticket()).adderKey;
    expect(await at({ level: 'participate' })).toBe('adder:i1:user_ana');
    expect(await at({ level: 'participate', sub: 'link:CODE' })).toBeUndefined();
    expect(await at({ level: 'edit' })).toBeUndefined();
    expect(await at({ level: 'participate' }, { adderKeyFor: null })).toBeUndefined();
  });

  it('is sealed to view when asked, saying when it lapses and what its caller holds', async () => {
    const { ask, ticket } = setup({ grant: { level: 'participate' } });
    expect(await answered(await ask('POST', 'room-ticket?cap=edit'))).toEqual([400, 'invalid_cap']);
    const capped = await ticket({}, '?cap=view');
    expect(capped).toMatchObject({ expiresAt: 2_000_000, level: 'participate' });
    expect(capped.ticket).not.toContain('signed');
    expect(capped).not.toHaveProperty('adderKey');
    const reader = { token: { id: 'k1', readOnly: true } };
    expect(await ticket(reader, '?cap=view')).toMatchObject({ level: 'view' });
    // A product whose tickets carry no cap reads none.
    expect(await setup({ capsTickets: false }).ticket({}, '?cap=edit')).toEqual({
      ticket: 'signed',
    });
  });

  it('is sealed with the token that minted it, and its room noted until the grant lapses', async () => {
    const { ticket, join, joined, noteTokenRoom } = setup();
    const sealed = await ticket({ token: { id: 'k1' } });
    expect(noteTokenRoom).toHaveBeenCalledWith(env, {
      ownerId: 'user_ana',
      tokenId: 'k1',
      itemId: 'i1',
      until: 2_000_000,
    });
    await join(sealed.ticket);
    expect(joined[0]!.headers.get('X-Verified-Api-Token')).toBe('k1');
    const nobody = setup();
    await nobody.ticket({ token: { id: 'k1' }, resolveOwner: () => null });
    expect(nobody.noteTokenRoom).not.toHaveBeenCalled();
  });

  it('is sealed to a workbench session’s pairing at its level, over any token', async () => {
    const waits: unknown[] = [];
    const made = setup();
    const workbench = { ...session, scope: 'workspace' };
    const more = { workbench, token: { id: 'k1' }, waitUntil: (p: unknown) => void waits.push(p) };
    const sealed = await made.ticket(more);
    expect(sealed.adderKey).toBe('adder:i1:user_ana');
    expect(made.noteTokenRoom).not.toHaveBeenCalled();
    expect(made.noteWorkbenchRoom).toHaveBeenCalledWith(env, workbench, 'i1');
    expect(waits).toHaveLength(1);
    await made.join(sealed.ticket);
    const { headers } = made.joined[0]!;
    expect(headers.get('X-Verified-Workbench-Pairing')).toBe('pair1');
    expect(headers.get('X-Verified-Role')).toBe('participate');
    expect(headers.get('X-Verified-Api-Token')).toBe('');
    // One item's session is known to its room already; asked for view, it is held to view.
    const one = setup();
    const viewing = await one.ticket({ workbench: session }, '?cap=view');
    expect(one.noteWorkbenchRoom).not.toHaveBeenCalled();
    await one.join(viewing.ticket);
    expect(one.joined[0]!.headers.get('X-Verified-Role')).toBe('view');
  });
});

describe('joining', () => {
  it('is refused without a ticket the index signed, and for an item put away', async () => {
    expect((await setup().ask('GET', 'ws'))!.status).toBe(403);
    expect((await setup().join('forged')).status).toBe(403);
    expect((await setup({ claims: null }).join()).status).toBe(403);
    expect((await setup({ claims: { trashed: true } }).join()).status).toBe(410);
    const away = setup({ standing: 'trashed' });
    expect((await away.join()).status).toBe(410);
    expect(away.joined).toEqual([]);
  });

  it('is refused to a Community visitor, however they came, and to a website’s link', async () => {
    for (const claims of [{ sub: 'link:POST' }, { link: 'POST' }] as Partial<Claims>[]) {
      const visitor = setup({ claims });
      expect((await visitor.join()).status).toBe(403);
      expect(visitor.joined).toEqual([]);
    }
    const claims = { site: true } as Partial<Claims>;
    expect((await setup({ claims }).join()).status).toBe(403);
    expect((await setup({ claims, refusesSiteLink: false }).join()).status).toBe(200);
  });

  it('checks the code the product names', async () => {
    const long = 'x'.repeat(70);
    const cut = setup({ claims: { link: long } });
    await cut.join();
    const whole = setup({
      claims: { link: long },
      communityCodeOf: ({ link, linkCode }) => link ?? linkCode,
    });
    await whole.join();
    expect([cut.codes, whole.codes]).toEqual([['x'.repeat(64)], [long]]);
  });

  // Every header the room believes, as a client would forge it.
  const FORGED = Object.fromEntries(
    [
      'Role',
      'Tab-Scope',
      'Share-Code',
      'Person',
      'Account',
      'Workbench-Pairing',
      'Api-Token',
      'Adder',
      'Item',
      'Grant-Exp',
      'Owner',
      'Team',
    ].map((name) => [`X-Verified-${name}`, 'forged']),
  );

  it('stamps every header the room believes over whatever the client sent', async () => {
    const claims = { sub: 'link:CODE', level: 'view' } as Partial<Claims>;
    const { join, joined } = setup({ claims });
    expect(await answered(await join('signed', FORGED))).toEqual([200, 'joined i1']);
    const sent = Object.fromEntries(joined[0]!.headers);
    expect(Object.values(sent)).not.toContain('forged');
    expect(sent).toMatchObject({
      'x-verified-role': 'view',
      'x-verified-tab-scope': '',
      'x-verified-share-code': 'CODE',
      'x-verified-person': '',
      'x-verified-account': '0',
      'x-verified-workbench-pairing': '',
      'x-verified-api-token': '',
      'x-verified-adder': '',
      'x-verified-item': 'i1',
      'x-verified-grant-exp': '2000',
      'x-verified-owner': '',
      'x-verified-team': '',
    });
  });

  it('says who a signed-in person is without their id', async () => {
    const { join, joined } = setup({
      claims: { level: 'participate', tab: 't1', owner: 'user_bo', team: 'team1' },
    });
    await join();
    const { headers } = joined[0]!;
    expect(headers.get('X-Verified-Person')).toMatch(/./);
    expect(headers.get('X-Verified-Person')).not.toContain('user_ana');
    expect(headers.get('X-Verified-Account')).toBe('1');
    expect(headers.get('X-Verified-Adder')).toBe('adder:i1:user_ana');
    expect(headers.get('X-Verified-Tab-Scope')).toBe('t1');
    expect(headers.get('X-Verified-Owner')).toBe('user_bo');
    expect(headers.get('X-Verified-Team')).toBe('team1');
    const guest = setup({ claims: { sub: 'guest_1' } });
    await guest.join();
    expect(guest.joined[0]!.headers.get('X-Verified-Account')).toBe('0');
  });
});
