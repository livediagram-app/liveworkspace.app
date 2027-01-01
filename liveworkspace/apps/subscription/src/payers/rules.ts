// What each person may do about a subscription somebody's card pays for (subscription.md "Whose card pays"), and what
// they are shown of it. Pure: the routes check with these, and `/me` draws from them, so a button and its route agree.

import type { SpacePayer } from '@liveworkspace/subscription';
import { STRIPE_CHECKOUT_TTL_MS, TAKE_OVER_MARGIN_MS } from '../config';
import { stateAt, type SubscriptionRow } from '../subscriptions/state';
import type { PayerRow } from './store';

/** Whether `account`, one of its admins, may act on what somebody else's card pays for: that person is still paying, and
 *  was told that they might. */
function actsForPayer(payer: PayerRow | null, account: string, now: number): boolean {
  return (
    payer !== null &&
    payer.account !== null &&
    payer.account !== account &&
    payer.left_at === null &&
    payer.admins_from !== null &&
    payer.admins_from <= now
  );
}

/** Whether another admin may cancel it. */
export const mayCancel = (
  row: SubscriptionRow,
  payer: PayerRow | null,
  account: string,
  now: number,
): boolean => {
  const state = stateAt(row, now);
  return (state === 'active' || state === 'past_due') && actsForPayer(payer, account, now);
};

/** Whether another admin may put their own card on it: it is set to end, or still renewing with time enough for theirs to
 *  take over before it does; somebody else paid for it, and no organisation is about to take it on. */
export function mayAddCard(
  row: SubscriptionRow,
  payer: PayerRow | null,
  account: string,
  now: number,
): boolean {
  const state = stateAt(row, now);
  if (state === 'active')
    return (
      actsForPayer(payer, account, now) &&
      payer!.handed_to === null &&
      row.period_end - now > TAKE_OVER_MARGIN_MS
    );
  return (
    state === 'cancelling' &&
    payer !== null &&
    payer.account !== null &&
    payer.handed_to === null &&
    // Someone who only cancelled resumes in Manage Billing. Someone who left and came back adds a card like anyone.
    (payer.account !== account || payer.left_at !== null)
  );
}

// How far past a checkout's own hour a first charge is held off, so the anchor is still ahead when it is paid.
const ANCHOR_MARGIN_MS = 5 * 60 * 1000;

/** When a card added now is first charged: when the month already paid for ends, never before. Null for at once: that
 *  month was never paid, and only grace is left of it. */
export function firstChargeAt(row: SubscriptionRow, now: number): number | null {
  if (row.grace_end !== null || row.period_end <= now) return null;
  return Math.max(row.period_end, now + STRIPE_CHECKOUT_TTL_MS + ANCHOR_MARGIN_MS);
}

/** Whether `account` may open the billing page: the payer alone, or any admin where nobody knows who pays. */
export function mayManage(payer: PayerRow | null, account: string, admin: boolean): boolean {
  if (!payer?.account) return admin;
  return payer.account === account && payer.left_at === null;
}

/** Who pays, as `account` is shown it, or undefined for someone who has nothing to do with it. */
export function payerShown(
  row: SubscriptionRow,
  payer: PayerRow | null,
  reader: { account: string; admin: boolean },
  names: ReadonlyMap<string, string>,
  now: number,
): SpacePayer | undefined {
  if (!payer) return undefined;
  const { account, admin } = reader;
  const mine = payer.account === account && payer.left_at === null;
  if (!admin && !mine) return undefined;
  const addCard = admin && mayAddCard(row, payer, account, now);
  return {
    who: payer.account === null ? 'unknown' : payer.account === account ? 'you' : 'other',
    name:
      payer.account === null || payer.account === account
        ? null
        : (names.get(payer.account) ?? null),
    left: payer.left_at !== null,
    manage: mayManage(payer, account, admin),
    addCard,
    cancel: admin && mayCancel(row, payer, account, now),
    chargedFrom: addCard ? firstChargeAt(row, now) : null,
    takenOn: payer.handed_to !== null,
  };
}
