import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ItemRouteContext } from './access';
import { createAccountRoutes, wipeOwnItems, type AccountRouteBindings } from './account';

// The order of an account's deletion and what each step that fails leaves behind. The codes and the close are
// @liveworkspace/auth-client's, tested there.

const accounts = vi.hoisted(() => ({
  request: vi.fn(),
  confirm: vi.fn(),
  purge: vi.fn(),
}));
vi.mock('@liveworkspace/auth-client', () => ({
  requestDeletionCode: accounts.request,
  confirmDeletionCode: accounts.confirm,
}));
vi.mock('@liveworkspace/index-app', () => ({ purgeOwnItems: accounts.purge }));

type Ctx = ItemRouteContext<object>;

function setup(over: Partial<AccountRouteBindings<Ctx>> = {}) {
  const order: string[] = [];
  const closeAccount = vi.fn(async () => void order.push('close'));
  accounts.confirm.mockResolvedValue({ ok: true, ownSpace: false, closeAccount });
  const handle = createAccountRoutes<Ctx>({
    json: (body, init) => Response.json(body, init),
    missingAuth: () => new Response('who', { status: 401 }),
    notFound: () => new Response(null, { status: 404 }),
    credentialsOf: () => null,
    wipe: async () => {
      order.push('wipe');
      return { deleted: { plans: 2 } };
    },
    farewell: async (_env, email) => order.push(`farewell ${email}`),
    signedOutCookies: () => ['a=; Max-Age=0', 'b=; Max-Age=0'],
    ...over,
  });
  const ask = (method: string, path: string, more: Partial<Ctx> = {}, body?: string) => {
    const url = new URL(`https://api.test/api/${path}`);
    return handle({
      request: new Request(url, {
        method,
        headers: { Authorization: 'Bearer jwt' },
        ...(body === undefined ? {} : { body }),
      }),
      env: {},
      url,
      segments: url.pathname.slice(1).split('/'),
      accountUserId: 'user_ana',
      accountEmail: 'ana@example.test',
      waitUntil: () => undefined,
      ...more,
    } as Ctx);
  };
  return { ask, order, closeAccount };
}

afterEach(() => void vi.restoreAllMocks());

describe('the code that confirms it', () => {
  it('is sent to a signed-in person, and to nobody else', async () => {
    accounts.request.mockResolvedValue({ status: 200, body: { sent: true } });
    const { ask } = setup();
    const res = await ask('POST', 'account/deletion-code');
    expect(await res.json()).toEqual({ sent: true });
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(accounts.request).toHaveBeenCalledWith(null, 'jwt');
    const nobody = await ask('POST', 'account/deletion-code', { accountUserId: null });
    expect(nobody.status).toBe(401);
  });

  it('is the only other path', async () => {
    const { ask } = setup();
    for (const [method, path] of [
      ['GET', 'account'],
      ['GET', 'account/deletion-code'],
      ['POST', 'account/other'],
      ['DELETE', 'people'],
    ] as const) {
      expect((await ask(method, path)).status).toBe(404);
    }
  });
});

describe('deleting an account', () => {
  it('wipes the data, closes the account, says goodbye and signs the browser out', async () => {
    const { ask, order } = setup();
    const res = await ask('DELETE', 'account', {}, '{"code":"123456"}');
    expect(await res.json()).toEqual({ deleted: { plans: 2 } });
    expect(order).toEqual(['wipe', 'close', 'farewell ana@example.test']);
    expect(res.headers.getSetCookie()).toEqual(['a=; Max-Age=0', 'b=; Max-Age=0']);
    expect(accounts.confirm).toHaveBeenLastCalledWith(null, 'jwt', '123456');
  });

  it('deletes nothing for nobody, or without the code', async () => {
    const { ask, order } = setup();
    expect((await ask('DELETE', 'account', { accountUserId: null })).status).toBe(401);
    accounts.confirm.mockResolvedValue({
      ok: false,
      answer: { status: 400, body: { error: 'code_required' } },
    });
    const res = await ask('DELETE', 'account');
    expect([res.status, await res.json()]).toEqual([400, { error: 'code_required' }]);
    expect(order).toEqual([]);
  });

  it('closes nothing while some of the data is left', async () => {
    const { ask, closeAccount } = setup({ wipe: async () => ({ remaining: { error: 'left' } }) });
    const res = await ask('DELETE', 'account');
    expect([res.status, await res.json()]).toEqual([409, { error: 'left' }]);
    expect(closeAccount).not.toHaveBeenCalled();
  });

  it('says so when the account would not close, and signs nobody out', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    for (const [thrown, logged] of [
      [new Error('down'), 'down'],
      ['odd', 'unknown'],
    ] as const) {
      const { ask, closeAccount, order } = setup();
      closeAccount.mockRejectedValue(thrown);
      const res = await ask('DELETE', 'account');
      expect(res.status).toBe(502);
      expect(await res.json()).toEqual({ error: 'account_not_closed', deleted: { plans: 2 } });
      expect(res.headers.getSetCookie()).toEqual([]);
      expect(warn).toHaveBeenLastCalledWith('[account] close_failed', logged);
      expect(order).toEqual(['wipe']);
    }
  });

  it('sends no goodbye with no address, no email, or nothing to outlive the answer', async () => {
    for (const more of [{ accountEmail: null }, { waitUntil: undefined }]) {
      const { ask, order } = setup();
      expect((await ask('DELETE', 'account', more)).status).toBe(200);
      expect(order).toEqual(['wipe', 'close']);
    }
    expect((await setup({ farewell: () => null }).ask('DELETE', 'account')).status).toBe(200);
  });
});

describe('a person’s own items', () => {
  const deleteAccount = vi.fn(async () => undefined);
  const wipe = (client: object | null) =>
    wipeOwnItems<Ctx>({
      app: 'liveplanner',
      collection: 'plans',
      indexFor: () => client as never,
      deleteAccount,
    });
  const ctx = { env: {}, accountUserId: 'user_ana', bearer: 'jwt', teams: [] } as unknown as Ctx;

  it('go through the index, then the rest the app holds', async () => {
    accounts.purge.mockResolvedValue({ count: 3, more: false });
    expect(await wipe({})(ctx, 'user_ana', false)).toEqual({ deleted: { plans: 3 } });
    expect(accounts.purge).toHaveBeenCalledWith({}, 'liveplanner', 'user_ana', []);
    expect(deleteAccount).toHaveBeenCalledWith({}, 'user_ana');
  });

  it('keep the account open while some are left', async () => {
    deleteAccount.mockClear();
    accounts.purge.mockResolvedValue({ count: 1000, more: true });
    expect(await wipe({})({ ...ctx, bearer: undefined }, 'user_ana', false)).toEqual({
      remaining: { error: 'plans_remaining', deleted: { plans: 1000, more: true } },
    });
    expect(deleteAccount).not.toHaveBeenCalled();
  });

  it('are left to the index in a space others may be in, or with no index to ask', async () => {
    accounts.purge.mockClear();
    expect(await wipe({})(ctx, 'user_ana', true)).toEqual({ deleted: { plans: 0 } });
    expect(await wipe(null)(ctx, 'user_ana', false)).toEqual({ deleted: { plans: 0 } });
    expect(accounts.purge).not.toHaveBeenCalled();
  });
});
