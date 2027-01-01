// Stopping a leaver's card says it is safe only once Stripe shows it is (subscription.md "Whose card pays"): anything Stripe
// won't do, or still shows as collectable, is thrown, so the next run tries again and nobody is told too soon.
import { describe, expect, it } from 'vitest';
import { StripeError, type StripeCall, type StripeSubscription } from './api';
import { stopCharging } from './stop';
import { stripeSub } from './test-stripe';

type Answers = Record<string, (fields: Record<string, unknown>) => unknown>;
const SUB = 'GET /subscriptions/sub_1';
const NOW = Date.UTC(2027, 0, 10);
const sub = (patch: Partial<StripeSubscription> = {}) => ({
  ...stripeSub('t:team_1', NOW),
  cancel_at_period_end: true,
  ...patch,
});
const refuse = (status: number) => () => {
  throw new StripeError(status, null, `Stripe said ${status}`);
};
/** Stripe, answering each call by its method and path: an empty list for any it is given no answer for. */
function stripe(answers: Answers) {
  const calls: string[] = [];
  const call = (async (method: string, path: string, fields = {}) => {
    const key = `${method} ${path}`;
    calls.push(key);
    return answers[key] ? answers[key](fields) : { data: [] };
  }) as StripeCall;
  return { calls, stops: () => stopCharging(call, 'sub_1') };
}
const items = () => ({ data: [{ id: 'ii_1', subscription: 'sub_1' }] });

describe('a subscription that ends with its month', () => {
  it('is not safe while seat changes go on waiting for its last invoice', async () => {
    const { stops, calls } = stripe({ [SUB]: () => sub(), 'GET /invoiceitems': items });
    await expect(stops()).rejects.toThrow('still has seat changes to bill');
    expect(calls).toContain('DELETE /invoiceitems/ii_1');
  });

  it('is safe where another deleted them first', async () => {
    let read = 0;
    const { stops } = stripe({
      [SUB]: () => sub(),
      'GET /invoiceitems': () => (read++ === 0 ? items() : { data: [] }),
      'DELETE /invoiceitems/ii_1': refuse(404),
    });
    await expect(stops()).resolves.toEqual({ over: false });
  });

  it('has its last invoice voided where they can’t be deleted, or is not safe', async () => {
    const pauses = (behavior: string | null) =>
      stripe({
        [SUB]: () => sub(),
        'GET /invoiceitems': items,
        'DELETE /invoiceitems/ii_1': refuse(403),
        'POST /subscriptions/sub_1': () =>
          sub({ pause_collection: behavior === null ? null : { behavior } } as never),
      }).stops();
    await expect(pauses('void')).resolves.toEqual({ over: false });
    await expect(pauses(null)).rejects.toThrow('last invoice could still be collected');
    // Set to be already: nothing is asked of it again.
    const { stops, calls } = stripe({
      [SUB]: () => sub({ pause_collection: { behavior: 'void' } } as never),
      'GET /invoiceitems': items,
      'DELETE /invoiceitems/ii_1': refuse(403),
    });
    await expect(stops()).resolves.toEqual({ over: false });
    expect(calls).not.toContain('POST /subscriptions/sub_1');
  });

  it('is tried again after a failure that may pass', async () => {
    for (const status of [429, 500]) {
      const { stops } = stripe({
        [SUB]: () => sub(),
        'GET /invoiceitems': items,
        'DELETE /invoiceitems/ii_1': refuse(status),
      });
      await expect(stops()).rejects.toThrow(`Stripe said ${status}`);
    }
  });
});

describe('one with a month not paid', () => {
  const owing = (invoice: object, refusal: number) => ({
    [SUB]: () => sub({ status: 'canceled' }),
    'GET /invoices': ({ status }: Record<string, unknown>) => ({
      data: status === 'open' ? [{ id: 'in_1', status: 'open', ...invoice }] : [],
    }),
    'POST /invoices/in_1/void': refuse(refusal),
  });

  it('is safe with an invoice that can’t be voided only when nothing collects it', async () => {
    await expect(stripe(owing({ auto_advance: false }, 400)).stops()).resolves.toEqual({
      over: true,
    });
    await expect(stripe(owing({ auto_advance: true }, 400)).stops()).rejects.toThrow(
      'can still be collected',
    );
    await expect(stripe(owing({ auto_advance: false }, 503)).stops()).rejects.toThrow('503');
  });

  it('is over when Stripe no longer has it, and unknown when Stripe can’t be read', async () => {
    await expect(stripe({ [SUB]: refuse(404) }).stops()).resolves.toEqual({ over: true });
    await expect(stripe({ [SUB]: refuse(500) }).stops()).rejects.toThrow('500');
  });
});
