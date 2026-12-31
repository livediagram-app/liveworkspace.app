// The mock's own version of whose card pays (subscription.md "Whose card pays"), which is what a local stack shows.
import type { MockCheckout, RedirectResponse } from '@liveworkspace/subscription';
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

    const [bea, eve] = [
      await session(await opens('user_bea', 'checkout')),
      await session(await opens('user_eve', 'checkout')),
    ];
    const view = (await (await call(db.env, `/mock/checkout/${bea}`)).json()) as MockCheckout;
    expect(view.startsAt).toBe(MONTH);
    const both = await Promise.all([act('checkout', bea, 'pay'), act('checkout', eve, 'pay')]);
    expect(both.map((res) => res.status).sort()).toEqual([200, 409]);
    expect(await row()).toMatchObject({ state: 'active', period_end: MONTH, anchor_day: 28 });
    expect((await readPayer(db.env.SUBSCRIPTION_DB, ada))?.replaced_at).toBe(START + 5 * DAY);
    // It renews then, and nobody is written to again.
    await sweepSubscriptions(db.env, MONTH + DAY);
    expect((await row())!.period_end).toBe(Date.UTC(2027, 2, 28, 12));
    expect(accounts.state.notices).toHaveLength(2);
  });

  it('leaves alone a space that ends on Free, and one paid for already', async () => {
    await pays('user_ada');
    expect((await opens('user_bea', 'checkout')).status).toBe(409);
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
