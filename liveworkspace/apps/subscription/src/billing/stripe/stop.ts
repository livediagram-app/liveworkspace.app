// Making sure a subscription at Stripe takes no more money (subscription.md "Whose card pays", and "Stripe": one set to
// end bills nothing more). Setting it to end with its period is not enough by itself: Stripe still collects the seat
// changes waiting for the next invoice, and goes on retrying one that failed. Cancelling at once stops both, and is done
// where the month it would pay for was never paid. Each answers from what Stripe holds afterwards, never from the calls
// having been made.

import {
  StripeError,
  type StripeCall,
  type StripeInvoice,
  type StripeInvoiceItem,
  type StripeSubscription,
} from './api';

const pathOf = (subscription: string) => `/subscriptions/${encodeURIComponent(subscription)}`;
const OVER = new Set(['canceled', 'incomplete_expired']);

/** Refused by Stripe for good (a key without the permission, an object past changing), not a failure to try again. */
const refused = (error: unknown) =>
  error instanceof StripeError && error.status < 500 && error.status !== 429;

/** Whether a subscription is over, or ends with the period it is in. */
export function endsByItself(sub: StripeSubscription): boolean {
  const end = sub.items?.data?.[0]?.current_period_end ?? 0;
  return (
    OVER.has(sub.status) ||
    sub.cancel_at_period_end ||
    (sub.cancel_at !== null && sub.cancel_at <= end)
  );
}

async function invoicesOf(
  call: StripeCall,
  subscription: string,
  status: 'draft' | 'open',
): Promise<StripeInvoice[]> {
  const list = await call<{ data: StripeInvoice[] }>('GET', '/invoices', {
    subscription,
    status,
    limit: 100,
  });
  return list.data;
}

const unpaid = async (call: StripeCall, subscription: string) => [
  ...(await invoicesOf(call, subscription, 'open')),
  ...(await invoicesOf(call, subscription, 'draft')),
];

/** Voids what is left unpaid of a cancelled subscription. Cancelling has already had Stripe stop collecting it, so one
 *  that can't be voided is let be, as long as nothing collects it. */
async function closeInvoices(call: StripeCall, subscription: string): Promise<void> {
  for (const invoice of await unpaid(call, subscription)) {
    const path = `/invoices/${encodeURIComponent(invoice.id)}`;
    try {
      if (invoice.status === 'open') await call('POST', `${path}/void`);
      else await call('POST', path, { auto_advance: false });
    } catch (error) {
      if (!refused(error)) throw error;
    }
  }
  if ((await unpaid(call, subscription)).some((invoice) => invoice.auto_advance !== false))
    throw new Error('an invoice of a stopped subscription can still be collected');
}

/** The seat changes of a subscription waiting for its next invoice. */
async function waitingItems(
  call: StripeCall,
  sub: StripeSubscription,
): Promise<StripeInvoiceItem[]> {
  const list = await call<{ data: StripeInvoiceItem[] }>('GET', '/invoiceitems', {
    customer: sub.customer,
    pending: true,
    limit: 100,
  });
  return list.data.filter(
    (item) =>
      (item.parent?.subscription_details?.subscription ?? item.subscription ?? null) === sub.id,
  );
}

// Pages of a hundred waiting items deleted before giving up: a month of hourly seat changes is seven.
const ITEM_PAGES = 15;

/** Deletes the seat changes waiting for the next invoice, which Stripe would collect as the subscription ends. */
export async function dropWaitingItems(call: StripeCall, sub: StripeSubscription): Promise<void> {
  for (let page = 0; page < ITEM_PAGES; page++) {
    const items = await waitingItems(call, sub);
    if (items.length === 0) return;
    for (const item of items) {
      try {
        await call('DELETE', `/invoiceitems/${encodeURIComponent(item.id)}`);
      } catch (error) {
        if (!(error instanceof StripeError && error.status === 404)) throw error;
      }
    }
  }
  throw new Error('a subscription set to end still has seat changes to bill');
}

/** The same for someone who left. Where the items can't be deleted, the subscription's last invoice is set to be voided
 *  instead. That is never used where the subscription may be resumed: it would then run for nothing. */
async function dropForGood(call: StripeCall, sub: StripeSubscription): Promise<void> {
  try {
    await dropWaitingItems(call, sub);
  } catch (error) {
    if (!refused(error)) throw error;
    if (sub.pause_collection?.behavior === 'void') return;
    const paused = await call<StripeSubscription>('POST', pathOf(sub.id), {
      pause_collection: { behavior: 'void' },
    });
    if (paused.pause_collection?.behavior !== 'void')
      throw new Error('a stopped subscription’s last invoice could still be collected', {
        cause: error,
      });
  }
}

const HELD_MARK = 'held_by_cancel';

/** While a renewal has failed: Stripe's retries of it off for a subscription set to end (`hold`), and on again when it
 *  is resumed. Only what this turned off is turned on. */
export async function holdRetries(
  call: StripeCall,
  sub: StripeSubscription,
  hold: boolean,
): Promise<void> {
  for (const invoice of await invoicesOf(call, sub.id, 'open')) {
    const held = invoice.metadata?.[HELD_MARK] === '1';
    if (hold ? invoice.auto_advance === false : !held) continue;
    await call('POST', `/invoices/${encodeURIComponent(invoice.id)}`, {
      auto_advance: !hold,
      metadata: { [HELD_MARK]: hold ? '1' : '' },
    });
  }
}

/**
 * Stops a subscription for someone who left, and answers whether it is over now or ends with its period. Safe to run
 * again. `beforeCancel` is waited for before one is cancelled at once, since Stripe's webhook of it may arrive first.
 * Throws when Stripe can't be read, won't do it, or still shows something that could be collected.
 */
export async function stopCharging(
  call: StripeCall,
  subscription: string,
  beforeCancel: () => Promise<void> = async () => {},
): Promise<{ over: boolean }> {
  let sub: StripeSubscription;
  try {
    sub = await call<StripeSubscription>('GET', pathOf(subscription));
  } catch (error) {
    if (error instanceof StripeError && error.status === 404) return { over: true };
    throw error;
  }
  if (!OVER.has(sub.status)) {
    // First of all the renewal, so whatever fails after this, no new month is started.
    if (!endsByItself(sub))
      sub = await call<StripeSubscription>('POST', pathOf(subscription), {
        cancel_at_period_end: true,
      });
    const running = sub.status === 'active' || sub.status === 'trialing';
    if (running && (await unpaid(call, subscription)).length === 0) {
      await dropForGood(call, sub);
      return { over: false };
    }
    await beforeCancel();
    await call('DELETE', pathOf(subscription));
  }
  await closeInvoices(call, subscription);
  return { over: true };
}
