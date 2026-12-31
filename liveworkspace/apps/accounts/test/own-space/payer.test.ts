// Whose card pays for a space made for a person (liveworkspace/docs/specs/019-subscription/subscription.md "Whose card
// pays", 003-accounts/own-space.md), as the space is converted, not converted yet or put back, over the real services
// (kit.ts) and a Stripe that bills as time passes. What is checked is the money (whose card, how much, when), that each
// email names the space people see, and that nobody's plan follows them out of it.
import type { MeResponse, RedirectResponse } from '@liveworkspace/subscription';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fakeStripe,
  STRIPE_ENV,
  webhookInit,
} from '../../../subscription/src/billing/stripe/test-stripe';
import { readPayer } from '../../../subscription/src/payers/store';
import { forgetMembers } from '../../../subscription/src/seats';
import { sweepSubscriptions } from '../../../subscription/src/sweep';
import { call, DAY, fromPage, signer, type Signer } from '../../../subscription/src/test-kit';
import { handleAccountApi } from '../../src/account-api.ts';
import { storeDeletionCode } from '../../src/deletion-code.ts';
import { teamsClaim } from '../../src/teams/reads.ts';
import { addClient } from '../../src/test-d1.ts';
import { ownSpaceStack, PEOPLE, SPACE, type Stack, type Who } from './kit.ts';

const BACK = 'https://www.liveworkspace.app/explorer?settings=subscription';
/** A month on from the stack's first day: the first renewal. */
const MONTH = Date.UTC(2027, 1, 10, 12);
const HOUR = DAY / 24;
/** Bea's own words for the space, which every email must use. */
const NAME = 'Ada’s Space';

let keys: Signer;
beforeAll(async () => {
  keys = await signer();
});

let s: Stack;
let stripe: ReturnType<typeof fakeStripe>;
let mails: { to: string; subject: string; text: string }[];
beforeEach(async () => {
  s = await ownSpaceStack();
  forgetMembers();
  stripe = fakeStripe();
  vi.stubGlobal('fetch', stripe.fetcher);
  mails = [];
  for (const { id, name } of Object.values(PEOPLE))
    s.sql.prepare('UPDATE "user" SET name = ? WHERE id = ?').run(name, id);
  addClient(s.sql, 'billing', null);
  Object.assign(s.accounts, {
    EMAIL_FROM: 'sign-in@liveworkspace.app',
    EMAIL: {
      send: async (mail: (typeof mails)[number]) => {
        mails.push(mail);
        return { messageId: 'm' };
      },
    },
  });
  Object.assign(s.billing.env, {
    ...keys.env,
    ...STRIPE_ENV,
    ENVIRONMENT: 'production',
    ACCOUNTS_CLIENT_ID: 'billing',
    ACCOUNTS_CLIENT_SECRET: 'secret',
    ACCOUNTS: {
      fetch: async (input: string | Request, init?: RequestInit) => {
        const request = new Request(input as Request, init);
        // The key set access tokens are signed with; everything else is accounts' own API.
        if (!new URL(request.url).pathname.startsWith('/api/account'))
          return keys.env.ACCOUNTS!.fetch(input as string, init);
        return handleAccountApi(request, s.accounts, s.auth, (promise) => void promise);
      },
    },
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** One of billing's routes, with the token accounts would mint them now. */
async function bills<T>(who: Who, path: string, body?: unknown) {
  const { id, email } = PEOPLE[who];
  const token = await keys.token(id, { email, teams: await teamsClaim(s.db, id) });
  const res = await call(s.billing.env, path, fromPage(token, body));
  return { status: res.status, body: (await res.json()) as T };
}
const billingPage = async (who: Who, owner: string) =>
  (await bills(who, '/portal', { owner, returnTo: BACK })).status;
async function pays(who: Who, owner: string, subscription: string) {
  const { status, body } = await bills<RedirectResponse>(who, '/checkout', {
    owner,
    returnTo: BACK,
  });
  expect(status, JSON.stringify(body)).toBe(200);
  stripe.complete(body.url.split('/').at(-1)!, { id: subscription });
  await call(
    s.billing.env,
    '/stripe/webhook',
    await webhookInit({ type: 'checkout.session.completed', object: { subscription } }, Date.now()),
  );
}
/** Time moves on, Stripe bills whatever it would, and the hourly sweep runs. */
async function on(to: number) {
  s.later(to - s.now());
  forgetMembers();
  stripe.advance(to);
  await sweepSubscriptions(s.billing.env, to);
}
const charges = () => stripe.state.charges.map(({ customer, at }) => ({ customer, at }));
const told = () =>
  mails
    .filter(({ subject }) => /Pro|card/.test(subject))
    .map(({ to, subject }) => `${to}: ${subject}`);

const GOES = {
  'is removed': async () => {
    const res = await s.asks(
      'bea',
      'DELETE',
      `/teams/${SPACE}/members/${s.memberId('ada', SPACE)}`,
    );
    expect(res.status, JSON.stringify(res.body)).toBe(200);
  },
  'closes their account': async () => {
    await storeDeletionCode(s.db, PEOPLE.ada.id, '123456');
    const res = await s.asks('ada', 'POST', '/close', { code: '123456' });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
  },
} as const;

const putsBack = async () => {
  s.later(60_000);
  s.queue('put_back');
  await s.run();
  expect(s.jobRow()).toMatchObject({ state: 'put_back' });
};
/** Where the space is on its way as its person goes. Ada's card pays for it from before, as My Work. */
const STAGES = {
  'made, and not converted yet': () => s.makesSpace(),
  converted: () => s.converts(),
} as const;

describe('the person a space was made for, whose card pays for it', () => {
  let began: number;
  beforeEach(async () => {
    began = s.now();
    await pays('ada', `p:${PEOPLE.ada.id}`, 'sub_a');
    expect(charges()).toHaveLength(1);
  });

  describe.each(Object.keys(STAGES) as (keyof typeof STAGES)[])('%s', (stage) => {
    it.each(Object.keys(GOES) as (keyof typeof GOES)[])(
      '%s: never charged again, and the space keeps its month',
      async (way) => {
        await STAGES[stage]();
        await s.joins('bea', SPACE, 'ada', 'admin');
        mails = [];
        await GOES[way]();
        await on(s.now() + HOUR);
        expect(await readPayer(s.billing.env.SUBSCRIPTION_DB, 'sub_a')).toMatchObject({
          owner: `t:${SPACE}`,
          account: PEOPLE.ada.id,
          stopped_at: expect.any(Number),
        });
        // Each told once, by the space's one name.
        expect(told().sort()).toEqual([
          `${PEOPLE.ada.email}: Your card won’t be charged again for ${NAME}`,
          expect.stringMatching(`^${PEOPLE.bea.email}: Pro ends in ${NAME} on `),
        ]);
        expect(await s.tier(`t:${SPACE}`)).toBe('pro');
        // Bea takes it on with a card and a customer of her own: no gap, and nothing until Ada's month is out.
        await pays('bea', `t:${SPACE}`, 'sub_b');
        expect(charges()).toHaveLength(1);
        await on(MONTH + 2 * HOUR);
        await on(MONTH + 3 * DAY);
        expect(await s.tier(`t:${SPACE}`)).toBe('pro');
        expect(charges()).toEqual([
          { customer: 'cus_sub_a', at: began },
          { customer: 'cus_sub_b', at: expect.any(Number) },
        ]);
        expect(charges()[1]!.at).toBeGreaterThanOrEqual(MONTH);
      },
    );
  });

  it('put back, and still in it: goes on paying, once a month, as its owner', async () => {
    await s.converts();
    await putsBack();
    await on(s.now() + HOUR);
    await on(MONTH + 2 * HOUR);
    expect(charges().map((charge) => charge.customer)).toEqual(['cus_sub_a', 'cus_sub_a']);
    expect(await s.tier(`p:${PEOPLE.ada.id}`)).toBe('pro');
    expect(told()).toEqual([]);
  });

  it('put back, and closing their account with someone else in it: never charged again', async () => {
    await s.converts();
    await s.joins('bea', SPACE, 'ada', 'admin');
    await putsBack();
    mails = [];
    await GOES['closes their account']();
    await on(s.now() + HOUR);
    await on(MONTH + 2 * HOUR);
    expect(charges()).toEqual([{ customer: 'cus_sub_a', at: began }]);
    const name = s.sql.prepare('SELECT name FROM team WHERE id = ?').get(SPACE)?.['name'] as string;
    expect(told()).toContain(`${PEOPLE.ada.email}: Your card won’t be charged again for ${name}`);
  });

  it('alone in it, and closing their account: cancelled with it, and nobody is told of a space', async () => {
    await s.converts();
    await GOES['closes their account']();
    await on(s.now() + HOUR);
    await on(MONTH + 2 * HOUR);
    expect(charges()).toEqual([{ customer: 'cus_sub_a', at: began }]);
    expect(told()).toEqual([]);
  });

  it('removed: their new space is on Free, and the old one’s billing isn’t theirs any more', async () => {
    await s.converts();
    await s.joins('bea', SPACE, 'ada', 'admin');
    await GOES['is removed']();
    expect(await billingPage('ada', `t:${SPACE}`)).toBe(403);
    const me = (await bills<MeResponse>('ada', '/me')).body;
    expect(me.personal.tier).toBe('free');
    expect(me.teams).toEqual([]);
    // Paying for the new one is a first charge for it, and leaves the old one ending.
    await pays('ada', `p:${PEOPLE.ada.id}`, 'sub_new');
    await on(MONTH + 2 * HOUR);
    expect(await s.tier(`t:${SPACE}`)).toBe('free');
    expect(await s.tier(`p:${PEOPLE.ada.id}`)).toBe('pro');
    expect(charges().filter((charge) => charge.customer === 'cus_sub_a')).toHaveLength(1);
  });
});

describe('another admin’s card on a space made for someone', () => {
  const goes = () => s.asks('bea', 'DELETE', `/teams/${SPACE}/members/${s.memberId('bea', SPACE)}`);

  it.each(['converted', 'put back since'] as const)(
    '%s: stops as they leave, and the person it was made for is told and never charged',
    async (stage) => {
      await s.converts();
      await s.joins('bea', SPACE, 'ada', 'admin');
      await pays('bea', `t:${SPACE}`, 'sub_b');
      if (stage === 'put back since') await putsBack();
      const name = s.sql.prepare('SELECT name FROM team WHERE id = ?').get(SPACE)?.['name'];
      expect(name).toEqual(expect.any(String));
      s.later(DAY);
      mails = [];
      expect((await goes()).status).toBe(200);
      await on(s.now() + HOUR);
      expect(told().sort()).toEqual([
        expect.stringMatching(`^${PEOPLE.ada.email}: Pro ends in ${name} on `),
        `${PEOPLE.bea.email}: Your card won’t be charged again for ${name}`,
      ]);
      await on(MONTH + 2 * HOUR);
      expect(charges().map((charge) => charge.customer)).toEqual(['cus_sub_b']);
      expect(await s.tier(`t:${SPACE}`)).toBe('free');
    },
  );
});
