import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ItemRouteContext } from './access';
import { createNotifyAction, type NotifyActionBindings } from './notify-action';

// Who may have an email sent in their name, to whom, and what each refusal answers. Each product's notify-action tests
// run its binding.

type Ctx = ItemRouteContext<object>;
type Item = { id: string; ownerId: string; teamId: string | null; name: string };
type Bindings = NotifyActionBindings<Ctx, Item, { due?: string }>;

const person = (userId: string | null, over: object = {}) => ({
  id: `m-${userId}`,
  userId,
  email: `${userId}@example.test`,
  name: userId,
  role: 'member',
  status: 'joined',
  color: null,
  ...over,
});
const BODY = { teamId: 'team1', assigneeUserId: 'user_bo', actionName: 'Ship it' };

function setup(
  over: Partial<Omit<Bindings, 'mayRead'>> & {
    item?: Item | null;
    people?: object[] | null;
    mayRead?: boolean;
  } = {},
) {
  const { item, people, mayRead = false, ...rest } = over;
  const push = vi.fn(async (_env: object, _action: object) => undefined);
  const email = vi.fn(async (_env: object, _action: object): Promise<unknown> => undefined);
  const asked = vi.fn(async () => mayRead);
  const handle = createNotifyAction<Ctx, Item, { due?: string }>({
    responses: {
      json: (body, init) => Response.json(body, init),
      badRequest: (message) => new Response(message, { status: 400 }),
      forbidden: () => new Response(null, { status: 403 }),
      notFound: () => new Response(null, { status: 404 }),
    },
    requireOwner: (ctx) => ctx.resolveOwner() ?? new Response(null, { status: 400 }),
    readBody: async (ctx) => await ctx.request.json<Record<string, unknown>>(),
    gateRead: async () => true,
    gateEdit: async () => true,
    isAccount: (id) => id.startsWith('user_'),
    badTarget: { message: 'bad target', said: 'first' },
    readMore: ({ due }) => (due === 'bad' ? 'bad due' : typeof due === 'string' ? { due } : {}),
    itemMeta: async () =>
      item === undefined ? { id: 'i1', ownerId: 'user_ana', teamId: 'team1', name: 'Plan' } : item,
    teamPeople: async () =>
      (people === undefined
        ? [person('user_ana'), person('user_bo'), person(null, { id: 'm-new', status: 'invited' })]
        : people) as never,
    mayRead: asked,
    getParticipant: async () => ({ name: 'Ana' }),
    push,
    email,
    ...rest,
  });
  const ask = (body: object = BODY, more: Partial<Ctx> = {}, method = 'POST') =>
    handle(
      {
        request: new Request('https://api.test/', {
          method,
          ...(method === 'POST' ? { body: JSON.stringify(body) } : {}),
        }),
        env: {},
        verifiedUserId: 'user_ana',
        accountEmail: 'ana@example.test',
        resolveOwner: () => 'user_ana',
        teams: [{ id: 'team1', name: 'Team', role: 'owner' }],
        waitUntil: () => undefined,
        ...more,
      } as Ctx,
      'i1',
    );
  return { ask, push, email, asked };
}

afterEach(() => void vi.restoreAllMocks());

describe('an assignment', () => {
  it('goes by email and to the phone, in the assigner’s name', async () => {
    const { ask, push, email, asked } = setup();
    const res = await ask({ ...BODY, description: ' Soon ', due: '2027-01-02' });
    expect([res.status, await res.json()]).toEqual([202, { ok: true }]);
    expect(email.mock.calls[0]![1]).toMatchObject({
      assignee: { userId: 'user_bo' },
      assignerUserId: 'user_ana',
      assignerName: 'Ana',
      item: { id: 'i1', name: 'Plan' },
      assigneeCanOpen: true,
      actionName: 'Ship it',
      description: ' Soon ',
      due: '2027-01-02',
    });
    expect(push.mock.calls[0]![1]).toEqual({
      item: expect.objectContaining({ id: 'i1' }),
      assignerId: 'user_ana',
      assignerName: 'Ana',
      assigneeUserId: 'user_bo',
      target: null,
      about: 'action',
    });
    // The assigning team's own item: everyone in it opens it, and nobody is asked.
    expect(asked).not.toHaveBeenCalled();
  });

  it('opens the element it is about, when both are named', async () => {
    const { ask, push } = setup();
    await ask({ ...BODY, tabId: 't1', elementId: 'e1' });
    await ask({ ...BODY, elementId: 'e1' });
    expect(push.mock.calls.map(([, action]) => action)).toMatchObject([
      { target: { tabId: 't1', elementId: 'e1' }, about: 'e1' },
      { target: null, about: 'e1' },
    ]);
  });

  it('sends no email when told not to, and never fails on one that did not go', async () => {
    const quiet = setup();
    expect((await quiet.ask({ ...BODY, email: false })).status).toBe(202);
    expect(quiet.email).not.toHaveBeenCalled();
    expect(quiet.push).toHaveBeenCalled();
    const waits: Promise<unknown>[] = [];
    const failing = setup();
    failing.email.mockRejectedValue(new Error('down'));
    await failing.ask(BODY, { waitUntil: (p) => void waits.push(p) });
    await expect(Promise.all(waits)).resolves.toBeDefined();
    const bare = setup();
    expect((await bare.ask(BODY, { waitUntil: undefined })).status).toBe(202);
    expect(bare.email).not.toHaveBeenCalled();
  });

  it('shows the phone of nobody who cannot open the item, nor of an invited person', async () => {
    const elsewhere = { id: 'i1', ownerId: 'user_ana', teamId: null, name: 'Plan' };
    const outside = setup({ item: elsewhere });
    await outside.ask();
    expect(outside.email.mock.calls[0]![1]).toMatchObject({ assigneeCanOpen: false });
    expect(outside.push).not.toHaveBeenCalled();
    const reader = setup({ item: elsewhere, mayRead: true });
    await reader.ask();
    expect(reader.push).toHaveBeenCalled();
    const invited = { teamId: 'team1', assigneeMemberId: 'm-new', actionName: 'Ship it' };
    for (const [item, opens] of [
      [undefined, true],
      [elsewhere, false],
    ] as const) {
      const { ask, push, email } = setup({ item });
      expect((await ask(invited)).status).toBe(202);
      expect(email.mock.calls[0]![1]).toMatchObject({ assigneeCanOpen: opens });
      expect(push).not.toHaveBeenCalled();
    }
  });

  it('names the assigner by their address when they have no name, or by nothing', async () => {
    const nameless = setup({ getParticipant: async () => null });
    await nameless.ask();
    await nameless.ask(BODY, { accountEmail: null });
    expect(nameless.email.mock.calls.map(([, action]) => action)).toMatchObject([
      { assignerName: 'ana@example.test' },
      { assignerName: null },
    ]);
  });
});

describe('who is refused', () => {
  it('is anyone but a signed-in person', async () => {
    const { ask, email } = setup();
    expect((await ask(BODY, {}, 'GET')).status).toBe(404);
    expect((await ask(BODY, { resolveOwner: () => null })).status).toBe(400);
    for (const more of [
      { token: { id: 'k1' } },
      { verifiedUserId: null },
      { verifiedUserId: 'user_bo' },
      { verifiedUserId: 'guest_1', resolveOwner: () => 'guest_1' },
    ]) {
      expect((await ask(BODY, more)).status).toBe(403);
    }
    expect(email).not.toHaveBeenCalled();
  });

  it('is a caller outside the team or the item, as missing, and one who may not edit', async () => {
    const missing: [Parameters<typeof setup>[0], Partial<Ctx>][] = [
      [{}, { teams: [] }],
      [{}, { teams: null }],
      [{ gateRead: async () => false }, {}],
      [{ item: null }, {}],
      [{ people: null }, {}],
      [{ people: [person('user_ana', { status: 'invited' }), person('user_bo')] }, {}],
      [{ people: [person('user_ana')] }, {}],
    ];
    for (const [over, more] of missing) {
      const { ask, email } = setup(over);
      expect((await ask(BODY, more)).status).toBe(404);
      expect(email).not.toHaveBeenCalled();
    }
    expect((await setup({ gateEdit: async () => false }).ask()).status).toBe(403);
    // Never the caller themselves.
    expect((await setup().ask({ ...BODY, assigneeUserId: 'user_ana' })).status).toBe(404);
  });

  it('is a body that does not say who or what', async () => {
    const unread = new Response(null, { status: 400 });
    expect(await setup({ readBody: async () => unread }).ask()).toBe(unread);
    const long = 'x'.repeat(201);
    for (const [body, message] of [
      [{ ...BODY, teamId: undefined }, 'missing teamId'],
      [{ ...BODY, assigneeUserId: 4 }, 'missing teamId'],
      [{ ...BODY, assigneeMemberId: long }, 'missing teamId'],
      [{ ...BODY, assigneeUserId: '' }, 'missing assigneeUserId/actionName'],
      [{ ...BODY, actionName: 7 }, 'missing assigneeUserId/actionName'],
      [{ ...BODY, actionName: long }, 'actionName too long'],
      [{ ...BODY, description: 'x'.repeat(2001) }, 'description too long'],
      [{ ...BODY, due: 'bad' }, 'bad due'],
      [{ ...BODY, tabId: 4, actionName: '' }, 'bad target'],
      [{ ...BODY, elementId: long }, 'bad target'],
    ] as const) {
      const res = await setup().ask(body);
      expect([res.status, await res.text()]).toEqual([400, message]);
    }
  });

  it('hears of a bad target where the product says it, or links the item instead', async () => {
    const after = setup({ badTarget: { message: 'bad target', said: 'after' } });
    const bare = await after.ask({ ...BODY, tabId: 4, actionName: '' });
    expect(await bare.text()).toBe('missing assigneeUserId/actionName');
    expect(await (await after.ask({ ...BODY, tabId: 4 })).text()).toBe('bad target');
    const lenient = setup({ badTarget: null });
    expect((await lenient.ask({ ...BODY, tabId: 4, elementId: 'e1' })).status).toBe(202);
    expect(lenient.push.mock.calls[0]![1]).toMatchObject({ target: null });
  });
});
