// The mock's own version of whose card pays (subscription.md "Whose card pays"), which is what a local stack shows.
import type { MeResponse, MockCheckout, RedirectResponse } from '@liveworkspace/subscription';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { readSubscription } from '../subscriptions/store';
import { sweepSubscriptions } from '../sweep';
import { accountsStub, asApp, call, DAY, fromPage, signer, type Signer } from '../test-kit';
import { testDb, type TestDb } from '../test-sqlite-d1';
import { readPayer } from './store';

const START = Date.UTC(2027, 0, 31, 12);
/** A month from the 31st of January. */
const MONTH = Date.UTC(2027, 1, 28, 12);
const TEAM = 't:team_1' as const;

let keys: Signer;
beforeAll(async () => {
  keys = await signer();
});
let db: TestDb;
let accounts: ReturnType<typeof accountsStub>;
beforeEach(() => {
  vi.useFakeTimers({ now: START, toFake: ['Date'] });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  accounts = accountsStub(keys, {
    team_1: [
      { userId: 'user_ada', role: 'admin' },
      { userId: 'user_bea', role: 'admin' },
      { userId: 'user_eve', role: 'admin' },
    ],
  });
  db = testDb({ ...keys.env, ...accounts.env });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

async function opens(user: string, page: 'checkout' | 'portal'): Promise<Response> {
  const token = await keys.token(user, { teams: [{ id: 'team_1', name: 'T', role: 'admin' }] });
  return call(
    db.env,
    `/${page}`,
    fromPage(token, { owner: TEAM, returnTo: 'http://localhost:3000/' }),
  );
}
const session = async (res: Response) =>
  new URL(((await res.json()) as RedirectResponse).url).searchParams.get('session')!;
const act = (page: string, id: string, action: string) =>
  call(db.env, `/mock/${page}/${id}`, { method: 'POST', body: JSON.stringify({ action }) });
async function pays(user: string) {
  const id = await session(await opens(user, 'checkout'));
  expect((await act('checkout', id, 'pay')).status).toBe(200);
  return id;
}
async function leaves(user: string) {
  accounts.state.teams.team_1 = accounts.state.teams.team_1!.filter((p) => p.userId !== user);
  accounts.state.left.team_1 = [{ userId: user, at: Date.now() }];
  await call(db.env, '/owners-gone', { method: 'POST', body: JSON.stringify({ people: [user] }) });
}
const row = () => readSubscription(db.env.SUBSCRIPTION_DB, TEAM);

describe('the mock’s payer', () => {
  it('leaves, and another takes over from the day the month ends', async () => {
    const ada = await pays('user_ada');
    vi.setSystemTime(START + 5 * DAY);
    const portal = await session(await opens('user_ada', 'portal'));
    await leaves('user_ada');
    expect(await row()).toMatchObject({ state: 'cancelling', period_end: MONTH });
    expect(accounts.state.notices.map((n) => n.kind)).toEqual(['stopped', 'card_needed']);
    // The billing page she left open is hers no more.
    expect((await act('portal', portal, 'resume')).status).toBe(403);

    const bea = await session(await opens('user_bea', 'checkout'));
    const view = (await (await call(db.env, `/mock/checkout/${bea}`)).json()) as MockCheckout;
    expect(view.startsAt).toBe(MONTH);
    const eve = await session(await opens('user_eve', 'checkout'));
    // Hers closed as Eve's opened, as at Stripe.
    expect((await call(db.env, `/mock/checkout/${bea}`)).status).toBe(404);
    expect((await act('checkout', bea, 'pay')).status).toBe(404);
    expect((await act('checkout', eve, 'pay')).status).toBe(200);
    // And once Eve has paid, it says why.
    const late = await act('checkout', bea, 'pay');
    expect([late.status, await late.json()]).toEqual([409, { error: 'already_subscribed' }]);
    expect(await row()).toMatchObject({ state: 'active', period_end: MONTH, anchor_day: 28 });
    expect((await readPayer(db.env.SUBSCRIPTION_DB, ada))?.replaced_at).toBe(START + 5 * DAY);
    // It renews then, and nobody is written to again.
    await sweepSubscriptions(db.env, MONTH + DAY);
    expect((await row())!.period_end).toBe(Date.UTC(2027, 2, 28, 12));
    expect(accounts.state.notices).toHaveLength(2);
  });

  it('makes one subscription of two checkouts open at once', async () => {
    const [ada, bea] = [
      await session(await opens('user_ada', 'checkout')),
      await session(await opens('user_bea', 'checkout')),
    ];
    // Both somehow open.
    db.sql.prepare('UPDATE mock_checkout_sessions SET expires_at = ?').run(START + DAY);
    const both = await Promise.all([act('checkout', ada, 'pay'), act('checkout', bea, 'pay')]);
    expect(both.map((res) => res.status).sort()).toEqual([200, 409]);
  });

  it('closes the checkout someone has open as they leave, and no other', async () => {
    const ada = await session(await opens('user_ada', 'checkout'));
    accounts.state.entered.user_ada = ['team_1'];
    vi.setSystemTime(START + 60_000);
    await leaves('user_eve');
    expect((await call(db.env, `/mock/checkout/${ada}`)).status).toBe(200);
    await leaves('user_ada');
    expect((await call(db.env, `/mock/checkout/${ada}`)).status).toBe(404);
  });

  it('is stopped at once when they left while it was open, and paid all the same', async () => {
    const ada = await session(await opens('user_ada', 'checkout'));
    accounts.state.entered.user_ada = ['team_1'];
    vi.setSystemTime(START + 60_000);
    accounts.state.teams.team_1 = accounts.state.teams.team_1!.slice(1);
    accounts.state.left.team_1 = [{ userId: 'user_ada', at: Date.now() }];
    vi.setSystemTime(START + 120_000);
    expect((await act('checkout', ada, 'pay')).status).toBe(200);
    expect((await row())?.state).toBe('cancelling');
  });

  // The page says "Cancel in Manage Billing to stop paying" to a payer it isn't told is an admin.
  it.each([
    ['in no organisation they run', 'member'],
    ['in an organisation they run, whose admin is one there too', 'admin'],
  ])('goes on paying, no longer its admin, for a space %s', async (_, role) => {
    await pays('user_ada');
    accounts.state.teams.team_1![0]!.role = 'member';
    if (role === 'admin') accounts.state.entered.user_ada = ['team_1'];
    await sweepSubscriptions(db.env, START + DAY);
    expect((await row())?.state).toBe('active');
    const token = await keys.token('user_ada', { teams: [{ id: 'team_1', name: 'T', role }] });
    const me = (await (await call(db.env, '/me', fromPage(token))).json()) as MeResponse;
    expect(me.teams[0]).toMatchObject({ role, payer: { who: 'you', left: false, manage: true } });
  });

  it('may be cancelled by another admin, or paid by them instead', async () => {
    const ada = await pays('user_ada');
    vi.setSystemTime(START + DAY);
    await pays('user_bea');
    expect(await row()).toMatchObject({ state: 'active', period_end: MONTH });
    expect(await readPayer(db.env.SUBSCRIPTION_DB, ada)).toMatchObject({
      replaced_at: START + DAY,
    });
    const token = await keys.token('user_ada', {
      teams: [{ id: 'team_1', name: 'T', role: 'admin' }],
    });
    const cancel = await call(db.env, '/cancel', fromPage(token, { owner: TEAM }));
    expect(cancel.status).toBe(200);
    expect(await row()).toMatchObject({ state: 'cancelling', period_end: MONTH });
  });

  it('leaves alone a space that ends on Free, and one paid for already', async () => {
    await pays('user_ada');
    expect((await opens('user_ada', 'checkout')).status).toBe(409);
    expect((await opens('user_bea', 'portal')).status).toBe(403);
    await leaves('user_ada');
    await sweepSubscriptions(db.env, MONTH + DAY);
    expect(await row()).toMatchObject({ state: 'ended', ended_at: MONTH });
  });

  it('is told to accounts’ own key alone as the account closes', async () => {
    await pays('user_ada');
    const ask = (app?: string, key?: string) =>
      asApp(db.env, '/pays', { account: 'user_ada' }, app, key);
    expect(await (await ask('liveworkspace.app', 'lw-key')).json()).toEqual({
      spaces: [{ owner: TEAM, endsAt: MONTH }],
    });
    expect((await ask()).status).toBe(404);
    const none = await asApp(db.env, '/pays', {}, 'liveworkspace.app', 'lw-key');
    expect(none.status).toBe(400);
  });
});
