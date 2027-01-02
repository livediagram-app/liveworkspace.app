import { describe, expect, it } from 'vitest';
import type { SpacePayer } from '@liveworkspace/subscription';
import { GARDEN, meResponse, team } from '../testing';
import { formatDay } from '../price';
import { spacesOf } from '../spaces';
import { upgradeAction } from '../upgrade/upgrade-model';
import {
  askPayer,
  cancelQuestion,
  mayManageBilling,
  mayOpenBilling,
  payerLine,
  payerNotice,
  payInstead,
  type Paid,
} from './payer-copy';

// Whose card pays, in words, and what each person is offered (subscription.md "Whose card pays").

const DAY = Date.UTC(2027, 1, 10);
const other: SpacePayer = {
  who: 'other',
  name: 'Ada Byron',
  left: false,
  manage: false,
  addCard: false,
  chargedFrom: null,
  takenOn: false,
};
const paid = (payer: SpacePayer | undefined, over: Partial<Paid> = {}): Paid => ({
  tier: 'pro',
  state: 'active',
  periodEnd: DAY,
  payer,
  ...over,
});

describe('whose card it is', () => {
  it('is said to those it concerns, by name only', () => {
    expect(payerLine(paid(other), { admin: true })).toBe('Ada Byron’s card pays for this space');
    expect(payerLine(paid({ ...other, name: null }), { admin: true })).toBe(
      'Another admin’s card pays for this space',
    );
    const you: SpacePayer = { ...other, who: 'you', name: null, manage: true };
    expect(payerLine(paid(you), { admin: true })).toBe('Your card pays for this space');
    expect(payerLine(paid(you), { admin: false })).toContain('Cancel in Manage Billing');
  });

  it('is not said when nobody knows, they have left, or nothing is paid', () => {
    for (const nothing of [
      paid(undefined),
      paid({ ...other, who: 'unknown', manage: true }),
      paid({ ...other, left: true }),
      paid(other, { tier: 'free' }),
    ])
      expect(payerLine(nothing, { admin: true })).toBeNull();
  });

  it('decides who opens the billing page, and any admin does for a service that doesn’t say', () => {
    expect(mayManageBilling(paid(other), true)).toBe(false);
    expect(mayManageBilling(paid(undefined), true)).toBe(true);
    expect(mayManageBilling(paid(undefined), false)).toBe(false);
  });
});

describe('the notice', () => {
  const ending = (over: Partial<SpacePayer>) =>
    payerNotice(paid({ ...other, ...over }, { state: 'cancelling' }));

  it('says whose card stopped, the day Pro ends and what a card costs until then', () => {
    const notice = ending({ left: true, addCard: true, chargedFrom: DAY })!;
    expect(notice.title).toBe(`Pro Ends on ${formatDay(DAY)}`);
    expect(notice.body).toContain('Ada Byron’s card paid for it and won’t be charged again.');
    // They may have paid from outside the space, never in it.
    expect(notice.body).not.toMatch(/left/);
    expect(notice.body).toContain(
      `nothing is charged today, and the first payment is on ${formatDay(DAY)}.`,
    );
    expect(ending({ left: true, addCard: true })!.body).toContain('it’s charged today');
    expect(ending({ left: true, name: null })!.body).toBe(
      'The card that paid for it won’t be charged again.',
    );
  });

  it('says of an organisation’s payer that they stopped being its admin, never that they left', () => {
    const said = (over: Partial<SpacePayer>) =>
      payerNotice(paid({ ...other, left: true, ...over }, { state: 'cancelling' }), null, true)!
        .body;
    expect(said({})).toBe(
      'Ada Byron paid for it and is no longer one of its admins, so their card won’t be charged again.',
    );
    expect(said({ name: null })).toBe(
      'The person who paid is no longer one of its admins, so their card won’t be charged again.',
    );
    expect(said({ who: 'you', name: null })).toBe(
      'You paid for it and stopped being one of its admins, so your card won’t be charged again.',
    );
  });

  it('speaks to a payer who left and came back as the one who paid', () => {
    expect(ending({ who: 'you', name: null, left: true })!.body).toBe(
      'Your card paid for it and won’t be charged again.',
    );
  });

  it('says it was cancelled by one who stays, and when an organisation takes over', () => {
    expect(ending({})!.body).toBe('It was cancelled, so it won’t renew.');
    expect(ending({ takenOn: true })).toMatchObject({ title: 'Its Organisation Pays Next' });
    expect(
      payerNotice(paid({ ...other, takenOn: true }, { state: 'cancelling', periodEnd: null }))!
        .body,
    ).toContain('takes over, with no gap');
    expect(payerNotice(paid(other, { state: 'cancelling', periodEnd: null }))!.title).toBe(
      'Pro Is Ending',
    );
  });

  it('says whom to ask when a payment failed', () => {
    const failed = (payer: SpacePayer, grace?: number) =>
      payerNotice(paid(payer, { state: 'past_due' }), grace)!.body;
    expect(failed(other, DAY)).toContain(`until ${formatDay(DAY)}. Ask Ada Byron`);
    expect(failed({ ...other, name: null })).toContain('for now. Ask whoever pays');
  });

  it('is nothing for the payer, or while all is well', () => {
    expect(payerNotice(paid({ ...other, who: 'you' }, { state: 'cancelling' }))).toBeNull();
    expect(payerNotice(paid(other))).toBeNull();
  });
});

describe('what the upgrade dialog offers a space on Pro', () => {
  const offer = (
    payer: SpacePayer,
    role: 'admin' | 'member' = 'admin',
    state: 'active' | 'cancelling' = 'active',
  ) => {
    const me = meResponse({ teams: [team(GARDEN, 'Garden', role, 'pro', { payer, state })] });
    return upgradeAction(me, false, spacesOf(me)[1]!);
  };
  it('is the billing page for the payer, a card for another admin once it ends, else whom to ask', () => {
    expect(offer({ ...other, who: 'you', manage: true }, 'member')).toMatchObject({
      kind: 'portal',
    });
    expect(offer({ ...other, left: true, addCard: true }, 'admin', 'cancelling')).toMatchObject({
      kind: 'checkout',
      label: 'Add a Card',
    });
    expect(offer(other)).toMatchObject({
      kind: 'none',
      reason: 'Ada Byron’s card pays for Garden. Ask them to change or cancel it',
    });
    expect(offer({ ...other, left: true })).toMatchObject({ reason: 'Garden is already on Pro' });
  });
});

describe('what the other admins may do', () => {
  const may = { ...other, cancel: true, addCard: true, chargedFrom: DAY };

  it('is opened by an admin whose card doesn’t pay, once the service says they may', () => {
    expect(mayOpenBilling(paid(may), true)).toBe(true);
    expect(mayOpenBilling(paid(may), false)).toBe(false);
    // Before the payer was told, from an older service, by the payer, and once they have left.
    expect(mayOpenBilling(paid(other), true)).toBe(false);
    expect(mayOpenBilling(paid(undefined), true)).toBe(false);
    expect(mayOpenBilling(paid({ ...may, who: 'you' }), true)).toBe(false);
    expect(mayOpenBilling(paid({ ...may, left: true }), true)).toBe(false);
    // Cancelled: what is left is paying instead.
    const over = { ...may, cancel: false };
    expect(mayOpenBilling(paid(over, { state: 'cancelling' }), true)).toBe(true);
  });

  it('says what each does to both cards', () => {
    expect(askPayer(may, 'Garden')).toContain('cancel it or pay instead');
    expect(askPayer(other, 'Garden')).toContain('Ask them');
    expect(payInstead(may)).toBe(
      `Pay with your card instead: nothing is charged today, and the first payment is on ${formatDay(DAY)}. Ada Byron’s card won’t be charged again.`,
    );
    expect(payInstead({ ...may, chargedFrom: null })).toContain('charged today');
    const { title, message } = cancelQuestion(paid(may), 'Garden');
    expect(title).toBe('Cancel Pro in Garden?');
    expect(message).toContain(`until ${formatDay(DAY)}, then Garden goes back to Free`);
  });
});
