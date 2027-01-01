import type { ItemGrant } from '@liveworkspace/index-app';
import { describe, expect, it, vi } from 'vitest';
import {
  COMMUNITY_CONTENT,
  createItemAccess,
  readOptionalBody,
  type ItemAccess,
  type ItemRouteContext,
} from './access';

// Who may do what with an item, over a bare context: every level on every gate, a grant confined to one tab, a
// Community post's link, a website's link and a workbench session. Each product's context.test.ts runs its own binding.

type Ctx = ItemRouteContext<object> & { workbench?: { level: 'view' | 'participate' | 'edit' } };

const grant = (over: Partial<ItemGrant> = {}): ItemGrant => ({
  item: 'i1',
  level: 'edit',
  tab: null,
  sub: 'user_ana',
  team: null,
  exp: 0,
  shareCode: null,
  token: 'signed',
  ...over,
});

const ctxOf = (over: Partial<Ctx> = {}, init: RequestInit = {}): Ctx => ({
  request: new Request('https://api.test/api/items/i1', init),
  env: {},
  url: new URL('https://api.test/api/items/i1'),
  segments: ['api', 'items', 'i1'],
  accountUserId: null,
  verifiedUserId: null,
  accountEmail: null,
  resolveOwner: () => 'user_ana',
  ...over,
});

const bind = (siteLinkIsContentOnly = true) =>
  createItemAccess<Ctx, ItemAccess>({
    workbenchOf: (ctx) => ctx.workbench ?? null,
    siteLinkIsContentOnly,
    narrow: (_ctx, held) => held,
    logId: 'itemId',
    responses: {
      notFound: () => new Response(null, { status: 404 }),
      forbidden: () => new Response(null, { status: 403 }),
      missingAuth: () => new Response('who', { status: 400 }),
      badRequest: (message) => new Response(message, { status: 400 }),
    },
  });

const access = bind();
const live = { id: 'i1', ownerId: 'user_ana', teamId: null };

// What the three gates answer, read then participate then edit.
const gates = async (ctx: Ctx, tabId?: string, item = 'i1') => [
  await access.gateRead(ctx, item, undefined, undefined, tabId),
  await access.gateParticipate(ctx, item, undefined, undefined, tabId),
  await access.gateEdit(ctx, item, undefined, undefined, tabId),
];

describe('the ladder', () => {
  it.each([
    ['view', [true, false, false]],
    ['participate', [true, true, false]],
    ['edit', [true, true, true]],
  ] as const)('%s opens what it holds and everything below it', async (level, opens) => {
    expect(await gates(ctxOf({ grant: grant({ level }) }))).toEqual(opens);
    expect(await gates(ctxOf({ grant: grant({ level }) }), 't1')).toEqual(opens);
  });

  it('opens nothing without a grant, or with one for another item', async () => {
    expect(await gates(ctxOf())).toEqual([false, false, false]);
    expect(await gates(ctxOf({ grant: null }))).toEqual([false, false, false]);
    expect(await gates(ctxOf({ grant: grant({ item: 'i2' }) }))).toEqual([false, false, false]);
  });

  it('confines a one-tab grant to its tab, and to nothing about the whole item', async () => {
    const ctx = ctxOf({ grant: grant({ tab: 't1' }) });
    expect(await gates(ctx, 't1')).toEqual([true, true, true]);
    expect(await gates(ctx, 't2')).toEqual([false, false, false]);
    expect(await gates(ctx)).toEqual([false, false, false]);
  });

  it('holds a workbench session to its own level, never above the grant', async () => {
    const at = (level: 'view' | 'edit', session: 'view' | 'participate' | 'edit') =>
      access.grantOn(ctxOf({ grant: grant({ level }), workbench: { level: session } }), 'i1')?.role;
    expect(at('edit', 'view')).toBe('view');
    expect(at('edit', 'participate')).toBe('participate');
    expect(at('view', 'edit')).toBe('view');
  });

  it('asks the product to narrow what is held, and reads the answer', async () => {
    const narrowed = createItemAccess<Ctx, ItemAccess & { person: string }>({
      workbenchOf: () => null,
      siteLinkIsContentOnly: true,
      narrow: (_ctx, held) => ({ ...held, role: 'view', person: held.role }),
      logId: 'itemId',
      responses: {
        notFound: () => new Response(),
        forbidden: () => new Response(),
        missingAuth: () => new Response(),
        badRequest: () => new Response(),
      },
    });
    const ctx = ctxOf({ grant: grant() });
    expect(narrowed.grantOn(ctx, 'i1')).toMatchObject({ role: 'view', person: 'edit' });
    expect(await narrowed.gateEdit(ctx, 'i1')).toBe(false);
  });
});

describe('a link that opens content alone', () => {
  const post = (open: boolean) =>
    ctxOf({ grant: grant({ shareCode: 'POST' }), community: { code: 'POST', open } });

  it('opens nothing through a Community post’s link unless the door passes it, and then to view', async () => {
    expect(access.grantOn(post(true), 'i1')).toBeNull();
    expect(await access.gateGrant(post(true), 'i1')).toBeNull();
    expect(await gates(post(true))).toEqual([false, false, false]);
    expect(await access.gateGrant(post(true), 'i1', null, null, COMMUNITY_CONTENT)).toEqual({
      role: 'view',
      tabScope: null,
      shareCode: 'POST',
      community: true,
    });
    expect(
      await access.gateRead(post(true), 'i1', undefined, null, undefined, COMMUNITY_CONTENT),
    ).toBe(true);
  });

  it('opens nothing at all through the link of a post that is off the Community', () => {
    expect(access.grantOn(post(false), 'i1', COMMUNITY_CONTENT)).toBeNull();
  });

  it('leaves another link, and the space’s own people, as they are', () => {
    const community = { code: 'POST', open: false };
    for (const shareCode of ['OTHER', null]) {
      const ctx = ctxOf({ grant: grant({ shareCode }), community });
      expect(access.grantOn(ctx, 'i1')).toMatchObject({ role: 'edit', community: false });
    }
  });

  it('reads a website’s link as content alone only where the product says so', () => {
    const ctx = ctxOf({ grant: grant({ site: true }) });
    expect(access.grantOn(ctx, 'i1')).toBeNull();
    expect(access.grantOn(ctx, 'i1', COMMUNITY_CONTENT)).toMatchObject({
      role: 'view',
      community: true,
    });
    expect(bind(false).grantOn(ctx, 'i1')).toMatchObject({ role: 'edit', community: false });
  });
});

describe('who the index is asked for', () => {
  const headers = { 'CF-Connecting-IP': '1.2.3.4' };

  it('vouches for a token’s and a workbench session’s account, with its teams', () => {
    const teams = [{ id: 'team1' }] as Ctx['teams'];
    expect(
      access.grantCallerOf(
        ctxOf({ token: { id: 'k' }, verifiedUserId: 'user_bo', teams }, { headers }),
      ),
    ).toEqual({ kind: 'delegate', personId: 'user_bo', teams: ['team1'], visitor: '1.2.3.4' });
    expect(access.grantCallerOf(ctxOf({ workbench: { level: 'view' } }))).toEqual({
      kind: 'delegate',
      personId: 'user_ana',
      teams: [],
      visitor: null,
    });
    expect(
      access.grantCallerOf(ctxOf({ token: { id: 'k' }, resolveOwner: () => null })),
    ).toMatchObject({ personId: '' });
  });

  it('passes the browser’s own bearer on, or none', () => {
    expect(access.grantCallerOf(ctxOf({ bearer: 'jwt' }, { headers }))).toEqual({
      kind: 'bearer',
      token: 'jwt',
      visitor: '1.2.3.4',
    });
    expect(access.grantCallerOf(ctxOf())).toMatchObject({ kind: 'bearer', token: null });
  });
});

describe('the other questions a route asks', () => {
  it('shows an agent at the level its token holds', () => {
    const at = (over: Partial<ItemGrant>, readOnly = false) =>
      access.agentLevel(ctxOf({ grant: grant(over) }), 'i1', 't1', readOnly);
    expect(at({})).toBe('edit');
    expect(at({}, true)).toBe('view');
    expect(at({ level: 'participate' })).toBe('participate');
    expect(at({ level: 'view' })).toBe('view');
    expect(at({ tab: 't2' })).toBe('view');
  });

  it('counts somebody in the item’s space only when they came without a link', () => {
    const member = (over: Partial<Ctx>) =>
      access.isMemberOfItemSpace(ctxOf({ grant: grant(), ...over }), 'i1');
    expect(member({})).toBe(true);
    expect(member({ grant: null })).toBe(false);
    expect(member({ grant: grant({ shareCode: 'CODE' }) })).toBe(false);
    expect(member({ resolveOwner: () => null })).toBe(false);
  });

  it('answers the caller, or the refusal when nobody asks', async () => {
    expect(access.requireOwner(ctxOf())).toBe('user_ana');
    const nobody = access.requireOwner(ctxOf({ resolveOwner: () => null }));
    expect(nobody).toBeInstanceOf(Response);
    expect((nobody as Response).status).toBe(400);
  });

  it('refuses a tab as missing to who holds another, and as forbidden to the rest', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const other = ctxOf({ grant: grant({ tab: 't2' }) });
    const viewer = ctxOf({ grant: grant({ level: 'view' }) });
    expect((await access.missingItem(other, 'i1')).status).toBe(404);
    expect((await access.deniedOnTab(other, live)).status).toBe(404);
    expect((await access.deniedOnTab(ctxOf(), live)).status).toBe(403);
    expect(access.deniedEdit(other, 'i1', 't1').status).toBe(404);
    expect(access.deniedEdit(other, 'i1', 't2').status).toBe(403);
    expect(access.deniedEdit(viewer, 'i1', 't1').status).toBe(403);
    expect(access.deniedEdit(ctxOf(), 'i1', 't1').status).toBe(403);
    expect((await access.deniedParticipate(other, live, 't1')).status).toBe(404);
    expect((await access.deniedParticipate(ctxOf(), live, 't1')).status).toBe(403);
    expect(info).not.toHaveBeenCalled();
    expect((await access.deniedParticipate(viewer, live, 't1')).status).toBe(403);
    expect(info).toHaveBeenCalledWith('[access-levels] participation refused', {
      itemId: 'i1',
      tabId: 't1',
    });
    info.mockRestore();
  });
});

describe('a request’s body', () => {
  const sent = (body: string) => ctxOf({}, { method: 'POST', body });

  it('answers an object, and says what else was sent', async () => {
    expect(await access.readBody(sent('{"a":1}'))).toEqual({ a: 1 });
    for (const body of ['[]', 'null', '"x"']) {
      const res = (await access.readBody(sent(body))) as Response;
      expect(await res.text()).toBe('expected a JSON object');
    }
    expect(await ((await access.readBody(sent('{'))) as Response).text()).toBe('invalid json');
  });

  it('reads an optional body as nothing when it is not an object', async () => {
    expect(await readOptionalBody(sent('{"a":1}').request)).toEqual({ a: 1 });
    for (const body of ['', '{', '[]', 'null']) {
      expect(await readOptionalBody(sent(body).request)).toEqual({});
    }
  });
});
