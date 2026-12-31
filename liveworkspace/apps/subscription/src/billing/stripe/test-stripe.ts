// A Stripe for the tests: the API calls the provider makes, answered from what a test arranges, each call recorded
// with its form fields. Not a `.test.ts` file, so vitest doesn't collect it.

import { addMonth, type OwnerScope } from '@liveworkspace/subscription';
import type { Env } from '../../env';
import type { StripeSubscription, StripeSubscriptionStatus } from './api';
import { signatureOf } from './signature';

export const STRIPE_ENV: Pick<
  Env,
  | 'BILLING_PROVIDER'
  | 'STRIPE_SECRET_KEY'
  | 'STRIPE_WEBHOOK_SECRET'
  | 'STRIPE_PRICE_PRO'
  | 'STRIPE_PRICE_LEGACY'
> = {
  BILLING_PROVIDER: 'stripe',
  STRIPE_SECRET_KEY: 'rk_test_1',
  STRIPE_WEBHOOK_SECRET: 'whsec_test_1',
  STRIPE_PRICE_PRO: 'price_pro',
  STRIPE_PRICE_LEGACY: 'price_old',
};

type StripeCallRecord = {
  method: string;
  path: string;
  form: URLSearchParams;
  headers: Headers;
};

/** An invoice, and the money it asks for in pence. */
type Invoice = {
  id: string;
  subscription: string;
  customer: string;
  status: 'draft' | 'open' | 'paid' | 'void';
  auto_advance: boolean;
  amount: number;
  metadata: Record<string, string>;
  /** When Stripe next does something about it by itself: finalise a draft, or try a card again. */
  next: number;
  created: number;
};

type WaitingItem = { id: string; customer: string; subscription: string; amount: number };

const HOUR_S = 3600;
const DAY_S = 24 * HOUR_S;
const SEAT_PENCE = 600;

type Session = {
  form?: URLSearchParams;
  id: string;
  url: string;
  status: 'open' | 'complete' | 'expired';
  subscription: string | null;
};

/** A subscription as Stripe answers it, for `owner`, active for the month from `now` unless told otherwise. */
export function stripeSub(
  owner: OwnerScope,
  now: number,
  patch: Partial<Omit<StripeSubscription, 'items'>> & {
    quantity?: number;
    price?: string;
    periodStart?: number;
    periodEnd?: number;
    status?: StripeSubscriptionStatus;
  } = {},
): StripeSubscription {
  const { quantity, price, periodStart, periodEnd, ...rest } = patch;
  const team = owner.startsWith('t:');
  const seconds = Math.floor(now / 1000);
  return {
    id: 'sub_1',
    object: 'subscription',
    status: 'active',
    customer: 'cus_1',
    currency: 'gbp',
    cancel_at_period_end: false,
    cancel_at: null,
    ended_at: null,
    billing_cycle_anchor: seconds,
    created: seconds,
    metadata: { owner, by: 'user_ada', unit_amount: '6' },
    items: {
      data: [
        {
          id: 'si_1',
          quantity: quantity ?? (team ? 3 : 1),
          price: { id: price ?? 'price_pro' },
          current_period_start: Math.floor((periodStart ?? now) / 1000),
          current_period_end: Math.floor((periodEnd ?? now + 30 * 86_400_000) / 1000),
        },
      ],
    },
    ...rest,
  };
}

export function fakeStripe() {
  const state = {
    subscriptions: new Map<string, StripeSubscription>(),
    sessions: new Map<string, Session>(),
    calls: [] as StripeCallRecord[],
    down: false,
    /** What Stripe would bill, worked out as time passes (`advance`): every charge taken, whose card, and when. */
    invoices: [] as Invoice[],
    items: [] as WaitingItem[],
    charges: [] as { customer: string; amount: number; at: number }[],
    /** Customers whose card is refused. */
    declines: new Set<string>(),
    /** The start of paths this key may not call. */
    forbidden: [] as string[],
    customers: new Map<string, { id: string; email: string | null }>(),
    /** Cards by id, for `expand: default_payment_method`. */
    cards: new Map<string, { id: string; created: number }>(),
  };
  let made = 0;
  const seconds = () => Math.floor(Date.now() / 1000);

  const itemOf = (sub: StripeSubscription) => sub.items.data[0]!;
  function invoice(sub: StripeSubscription, amount: number, at: number): Invoice {
    const made: Invoice = {
      id: `in_${state.invoices.length + 1}`,
      subscription: sub.id,
      customer: sub.customer,
      status: 'draft',
      auto_advance: true,
      amount,
      metadata: {},
      next: at + HOUR_S,
      created: at,
    };
    state.invoices.push(made);
    return made;
  }
  const takeItems = (sub: StripeSubscription) => {
    const mine = state.items.filter((item) => item.subscription === sub.id);
    state.items = state.items.filter((item) => item.subscription !== sub.id);
    return mine.reduce((sum, item) => sum + item.amount, 0);
  };
  /** Finalises a draft or tries an open one again, as Stripe does an hour later, then every two days for a week. */
  function collect(bill: Invoice, at: number) {
    const sub = state.subscriptions.get(bill.subscription)!;
    if (sub.pause_collection?.behavior === 'void') {
      bill.status = 'void';
      return;
    }
    if (bill.amount > 0 && state.declines.has(bill.customer)) {
      bill.status = 'open';
      if (sub.status === 'active') sub.status = 'past_due';
      if (at - bill.created > 7 * DAY_S) cancel(sub, at);
      else bill.next = at + 2 * DAY_S;
      return;
    }
    bill.status = 'paid';
    if (sub.status === 'past_due') sub.status = 'active';
    if (bill.amount > 0)
      state.charges.push({ customer: bill.customer, amount: bill.amount, at: at * 1000 });
  }
  /** Over now: nothing is prorated, and nothing left unpaid is collected. */
  function cancel(sub: StripeSubscription, at: number) {
    sub.status = 'canceled';
    sub.ended_at = at;
    state.items = state.items.filter((item) => item.subscription !== sub.id);
    for (const bill of state.invoices)
      if (bill.subscription === sub.id && (bill.status === 'open' || bill.status === 'draft'))
        bill.auto_advance = false;
  }
  function endPeriod(sub: StripeSubscription) {
    const item = itemOf(sub);
    const at = item.current_period_end;
    if (sub.cancel_at_period_end) {
      // What Stripe does with seat changes left waiting: it bills them, last thing.
      const waiting = takeItems(sub);
      sub.status = 'canceled';
      sub.ended_at = at;
      if (waiting > 0) collect(invoice(sub, waiting, at), at);
      return;
    }
    item.current_period_start = at;
    item.current_period_end = Math.floor(
      addMonth(at * 1000, new Date(sub.billing_cycle_anchor * 1000).getUTCDate()) / 1000,
    );
    invoice(sub, (item.quantity ?? 1) * SEAT_PENCE + takeItems(sub), at);
  }
  const live = (sub: StripeSubscription) => sub.status === 'active' || sub.status === 'past_due';
  /** Everything Stripe does by itself up to `to` (ms), in the order it would. */
  function advance(to: number) {
    const end = Math.floor(to / 1000);
    for (let steps = 0; steps < 1000; steps++) {
      const due = [
        ...[...state.subscriptions.values()]
          .filter(live)
          .map((sub) => ({ at: itemOf(sub).current_period_end, run: () => endPeriod(sub) })),
        ...state.invoices
          .filter(
            (bill) => bill.auto_advance && (bill.status === 'draft' || bill.status === 'open'),
          )
          .map((bill) => ({ at: bill.next, run: () => collect(bill, bill.next) })),
      ]
        .filter((event) => event.at <= end)
        .sort((a, b) => a.at - b.at);
      if (!due[0]) return;
      due[0].run();
    }
    throw new Error('the test Stripe never settled');
  }

  const reply = (body: unknown, status = 200) => Response.json(body, { status });
  const missing = () =>
    reply({ error: { code: 'resource_missing', message: 'No such object' } }, 404);

  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(
      typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,
    );
    if (url.hostname !== 'api.stripe.com') throw new Error(`unexpected fetch ${url.href}`);
    const method = init?.method ?? 'GET';
    const path = url.pathname.replace(/^\/v1/, '');
    const form =
      method === 'GET' ? url.searchParams : new URLSearchParams(String(init?.body ?? ''));
    state.calls.push({ method, path, form, headers: new Headers(init?.headers) });
    if (state.down) return reply({ error: { message: 'down' } }, 500);
    if (state.forbidden.some((start) => `${method} ${path}`.startsWith(start)))
      return reply({ error: { code: 'more_permissions_required', message: 'no' } }, 403);
    const [, kind, id, action] = path.split('/');

    if (kind === 'checkout' && id === 'sessions' && method === 'POST' && !action) {
      made++;
      const session: Session = {
        id: `cs_${made}`,
        url: `https://checkout.stripe.com/c/pay/cs_${made}`,
        status: 'open',
        subscription: null,
        form,
      };
      state.sessions.set(session.id, session);
      return reply({ object: 'checkout.session', ...session, form: undefined });
    }
    if (kind === 'checkout' && id === 'sessions') {
      const [, , , sessionId, verb] = path.split('/');
      const session = state.sessions.get(sessionId ?? '');
      if (!session) return missing();
      if (verb === 'expire') {
        if (session.status !== 'open')
          return reply({ error: { code: 'checkout_session_not_open', message: 'not open' } }, 400);
        session.status = 'expired';
      }
      return reply({ object: 'checkout.session', ...session, form: undefined });
    }
    if (kind === 'invoiceitems') {
      if (method === 'GET')
        return reply({
          data: state.items
            .filter((item) => item.customer === form.get('customer'))
            .map((item) => ({
              id: item.id,
              parent: { subscription_details: { subscription: item.subscription } },
            })),
        });
      if (!state.items.some((item) => item.id === id)) return missing();
      state.items = state.items.filter((item) => item.id !== id);
      return reply({ id, deleted: true });
    }
    if (kind === 'invoices' && !id)
      return reply({
        data: state.invoices.filter(
          (bill) =>
            bill.subscription === form.get('subscription') && bill.status === form.get('status'),
        ),
      });
    if (kind === 'invoices') {
      const bill = state.invoices.find((held) => held.id === id);
      if (!bill) return missing();
      if (action === 'void') {
        bill.status = 'void';
        bill.auto_advance = false;
      } else {
        if (form.has('auto_advance')) bill.auto_advance = form.get('auto_advance') === 'true';
        const mark = form.get('metadata[held_by_cancel]');
        if (mark !== null) bill.metadata.held_by_cancel = mark;
      }
      return reply(bill);
    }
    if (kind === 'customers' && id) {
      const customer = state.customers.get(id);
      return customer ? reply(customer) : missing();
    }
    if (kind === 'billing_portal' && id === 'sessions' && method === 'POST') {
      return reply({ url: `https://billing.stripe.com/p/session/${form.get('customer')}` });
    }
    if (kind === 'subscriptions' && id) {
      const sub = state.subscriptions.get(decodeURIComponent(id));
      if (!sub) return missing();
      if (method === 'POST') {
        const quantity = form.get('items[0][quantity]');
        const item = itemOf(sub);
        if (quantity) {
          const more = Number(quantity) - (item.quantity ?? 1);
          const left =
            (item.current_period_end - seconds()) /
            (item.current_period_end - item.current_period_start);
          if (form.get('proration_behavior') === 'create_prorations')
            state.items.push({
              id: `ii_${++made}`,
              customer: sub.customer,
              subscription: sub.id,
              amount: Math.round(more * SEAT_PENCE * left),
            });
          item.quantity = Number(quantity);
        }
        if (form.has('cancel_at_period_end'))
          sub.cancel_at_period_end = form.get('cancel_at_period_end') === 'true';
        const owner = form.get('metadata[owner]');
        if (owner) sub.metadata.owner = owner;
        if (form.has('description')) sub.description = form.get('description');
        const behavior = form.get('pause_collection[behavior]');
        if (behavior) sub.pause_collection = { behavior };
      }
      if (method === 'DELETE') cancel(sub, seconds());
      const card = state.cards.get(String(sub.default_payment_method));
      const whole = method === 'GET' && form.get('expand[0]') === 'default_payment_method';
      if (whole && state.forbidden.includes('expand cards'))
        return reply({ error: { code: 'more_permissions_required', message: 'no' } }, 403);
      return reply(whole && card ? { ...sub, default_payment_method: card } : sub);
    }
    return reply({ error: { message: `no fake for ${method} ${path}` } }, 400);
  };

  return {
    state,
    fetcher,
    /** Puts a subscription at Stripe. */
    put(sub: StripeSubscription) {
      state.subscriptions.set(sub.id, sub);
      return sub;
    },
    /** A checkout paid at Stripe, making `subscription`. */
    pay(sessionId: string, subscription: string) {
      const session = state.sessions.get(sessionId)!;
      session.status = 'complete';
      session.subscription = subscription;
    },
    advance,
    /** A checkout paid at Stripe as its form asks: the subscription, on the customer it names or a new one, charged now
     *  or on the day it was told to start. */
    complete(sessionId: string, patch: { id: string; customer?: string }) {
      const session = state.sessions.get(sessionId)!;
      if (session.status !== 'open') throw new Error('this checkout is closed');
      const form = session.form!;
      const at = seconds();
      const anchor = Number(form.get('subscription_data[billing_cycle_anchor]') ?? at);
      const metadata: Record<string, string> = {};
      for (const [key, value] of form)
        if (key.startsWith('subscription_data[metadata]'))
          metadata[key.slice('subscription_data[metadata]['.length, -1)] = value;
      const customer = form.get('customer') ?? patch.customer ?? `cus_${patch.id}`;
      const quantity = Number(form.get('line_items[0][quantity]'));
      const sub = stripeSub(metadata.owner as OwnerScope, at * 1000, {
        id: patch.id,
        customer,
        quantity,
        periodEnd: anchor > at ? anchor * 1000 : addMonth(at * 1000),
        billing_cycle_anchor: anchor,
        metadata,
        description: form.get('subscription_data[description]'),
      });
      state.subscriptions.set(sub.id, sub);
      state.customers.set(customer, { id: customer, email: form.get('customer_email') });
      if (anchor <= at)
        state.charges.push({ customer, amount: quantity * SEAT_PENCE, at: at * 1000 });
      session.status = 'complete';
      session.subscription = sub.id;
      return sub;
    },
    callsTo(method: string, prefix: string) {
      return state.calls.filter((call) => call.method === method && call.path.startsWith(prefix));
    },
  };
}

/** A webhook request as Stripe sends it, signed with the test secret at `now`. */
export async function webhookInit(
  event: { type: string; object: Record<string, unknown>; id?: string },
  now: number,
  secret = STRIPE_ENV.STRIPE_WEBHOOK_SECRET!,
): Promise<RequestInit> {
  const body = JSON.stringify({
    id: event.id ?? 'evt_1',
    object: 'event',
    type: event.type,
    created: Math.floor(now / 1000),
    data: { object: event.object },
  });
  const t = Math.floor(now / 1000);
  return {
    method: 'POST',
    body,
    headers: { 'Stripe-Signature': `t=${t},v1=${await signatureOf(secret, t, body)}` },
  };
}
