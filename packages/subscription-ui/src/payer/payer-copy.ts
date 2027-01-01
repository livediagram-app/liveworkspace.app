// Whose card pays, in words (liveworkspace/docs/specs/019-subscription/subscription.md "Whose card pays"): the same in
// Settings, on a space's page, in the upgrade dialog and on an organisation's Billing tab. A name, never a card.
import {
  TIER_NAMES,
  type SpacePayer,
  type SubscriptionState,
  type Tier,
} from '@liveworkspace/subscription';
import { formatDay } from '../price';

/** What is paid for, as far as these words go: a space's summary, or an organisation's billing. */
export type Paid = {
  tier: Tier;
  state: SubscriptionState | null;
  periodEnd: number | null;
  payer?: SpacePayer;
};

/** Whether the reader may open the billing page. A service from before payers were kept says nothing: any admin may. */
export function mayManageBilling(paid: Pick<Paid, 'payer'>, admin: boolean): boolean {
  return paid.payer ? paid.payer.manage : admin;
}

/** Whether the reader, an admin whose card doesn't pay, has our own billing page for it (BillingDialog). */
export function mayOpenBilling({ state, payer }: Pick<Paid, 'state' | 'payer'>, admin: boolean) {
  return (
    admin &&
    payer?.who === 'other' &&
    !payer.left &&
    (payer.cancel === true || (state === 'cancelling' && payer.addCard))
  );
}

const possessive = (payer: SpacePayer) => (payer.name ? `${payer.name}’s` : 'Another admin’s');

/** The quiet line that says whose card it is. Null when nobody knows, and once they left, when the notice says it. */
export function payerLine(
  { tier, payer }: Pick<Paid, 'tier' | 'payer'>,
  { admin, what = 'this space' }: { admin: boolean; what?: string },
): string | null {
  if (tier === 'free' || !payer || payer.left || payer.who === 'unknown') return null;
  if (payer.who === 'other') return `${possessive(payer)} card pays for ${what}`;
  const line = `Your card pays for ${what}`;
  return admin ? line : `${line}. Cancel in Manage Billing to stop paying`;
}

/** What an admin whose card it isn't can do instead of opening the billing page. */
export function askPayer(payer: SpacePayer, space: string): string {
  return `${possessive(payer)} card pays for ${space}. ${
    payer.cancel
      ? 'You can cancel it or pay instead from Manage Billing'
      : 'Ask them to change or cancel it'
  }`;
}

/** What paying with one's own card means for whoever pays now, and when it is first charged. */
export function payInstead(payer: SpacePayer): string {
  const theirs = `${possessive(payer)} card won’t be charged again.`;
  return payer.chargedFrom === null
    ? `Pay with your card instead: it’s charged today, for a month. ${theirs}`
    : `Pay with your card instead: nothing is charged today, and the first payment is on ${formatDay(payer.chargedFrom)}. ${theirs}`;
}

/** The question before an admin cancels what somebody else's card pays for. */
export function cancelQuestion(
  paid: Paid & { graceEnds?: number | null },
  name: string,
): { title: string; message: string } {
  const pro = TIER_NAMES[paid.tier];
  const end = paid.state === 'past_due' ? paid.graceEnds : paid.periodEnd;
  return {
    title: `Cancel ${pro} in ${name}?`,
    message: `${pro} stays on${end ? ` until ${formatDay(end)}` : ' for now'}, then ${name} goes back to Free. Nothing is deleted at once, but Free’s smaller limits apply. ${paid.payer ? possessive(paid.payer) : 'The'} card won’t be charged again.`,
  };
}

export type PayerNoticeWords = { title: string; body: string; tone: 'info' | 'warning' };

/** The notice for an admin who doesn't pay, one who paid until they left among them, while what is paid for is ending
 *  or its payment failed; null otherwise. `organisation`: it is one's own billing, which only its admins pay for, so whoever
 *  paid stopped being one and may still be in its spaces. */
export function payerNotice(
  paid: Paid,
  graceEnds?: number | null,
  organisation = false,
): PayerNoticeWords | null {
  const { payer, state, periodEnd } = paid;
  if (!payer) return null;
  // Someone who paid, left and came back reads it as theirs.
  const returned = payer.who === 'you' && payer.left;
  if (payer.who !== 'other' && !returned) return null;
  const pro = TIER_NAMES[paid.tier];
  const who = payer.name ?? 'The person who paid';
  if (state === 'past_due') {
    const until = graceEnds ? `until ${formatDay(graceEnds)}` : 'for now';
    return {
      tone: 'warning',
      title: 'This Month’s Payment Didn’t Go Through',
      body: `${pro} stays on ${until}. ${payer.name ? `Ask ${payer.name}` : 'Ask whoever pays'} to update their card in Manage Billing.`,
    };
  }
  if (state !== 'cancelling') return null;
  const day = periodEnd !== null ? formatDay(periodEnd) : null;
  // A space's payer may have left it, or paid from outside as its organisation's admin and never joined: nothing here
  // says which, so the words say only what is true of both.
  const why = returned
    ? organisation
      ? 'You paid for it and stopped being one of its admins, so your card won’t be charged again.'
      : 'Your card paid for it and won’t be charged again.'
    : payer.left
      ? organisation
        ? payer.name
          ? `${who} paid for it and is no longer one of its admins, so their card won’t be charged again.`
          : `${who} is no longer one of its admins, so their card won’t be charged again.`
        : payer.name
          ? `${payer.name}’s card paid for it and won’t be charged again.`
          : 'The card that paid for it won’t be charged again.'
      : 'It was cancelled, so it won’t renew.';
  if (payer.takenOn)
    return {
      tone: 'info',
      title: 'Its Organisation Pays Next',
      body: `${why} The organisation takes over${day ? ` on ${day}` : ''}, with no gap in ${pro}.`,
    };
  const add = !payer.addCard
    ? ''
    : payer.chargedFrom === null
      ? ` Add a card to keep ${pro}: it’s charged today, for a month.`
      : ` Add a card to keep ${pro}: nothing is charged today, and the first payment is on ${formatDay(payer.chargedFrom)}.`;
  return {
    tone: 'info',
    title: day ? `${pro} Ends on ${day}` : `${pro} Is Ending`,
    body: `${why}${add}`,
  };
}
