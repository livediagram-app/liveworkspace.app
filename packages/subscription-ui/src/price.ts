// How a price reads beside its amount (subscription.md "Price"): by the member, monthly only, with no minimum. The amounts come from the service, formatted for the browser's locale by the contract.
import {
  formatPrice,
  seatsFor,
  type PriceList,
  type SubscriptionSummary,
} from '@liveworkspace/subscription';

/** What a price is for. */
export const PRICE_PERIOD = 'a member a month';

/** Pro for one member, in the visitor's currency: "£6". */
export function memberPrice(prices: PriceList, locale?: string): string {
  return formatPrice(prices.pro, prices.currency, locale);
}

/** "£6 a member a month". */
export function memberPriceLine(prices: PriceList, locale?: string): string {
  return `${memberPrice(prices, locale)} ${PRICE_PERIOD}`;
}

/** What a space of `members` pays a month in all. */
export function membersTotal(prices: PriceList, members: number, locale?: string): string {
  return formatPrice(prices.pro * seatsFor(members), prices.currency, locale);
}

/** A day as the reader's locale writes it in full: "27 November 2026". */
export function formatDay(ms: number, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(
    new Date(ms),
  );
}

/** A day as the reader's locale writes it without the year, for something lately: "21 November". */
export function formatShortDay(ms: number, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(
    new Date(ms),
  );
}

/** What a subscription costs a month in all, in its own currency: "£6 a month". Null on Free. */
export function monthlyCost(summary: SubscriptionSummary, locale?: string): string | null {
  if (summary.amount === null || summary.currency === null) return null;
  return `${formatPrice(summary.amount, summary.currency, locale)} a month`;
}

/** Where a paid subscription stands: "Renews 20 December 2026", "Ends 20 December 2026", or the day grace runs out.
 *  Null on Free, and where the service named no day. */
export function standing(summary: SubscriptionSummary, locale?: string): string | null {
  if (summary.state === 'past_due' && summary.graceEnds !== null)
    return `Payment failed, on until ${formatDay(summary.graceEnds, locale)}`;
  if (summary.periodEnd === null) return null;
  if (summary.state === 'cancelling') return `Ends ${formatDay(summary.periodEnd, locale)}`;
  if (summary.state === 'active') return `Renews ${formatDay(summary.periodEnd, locale)}`;
  return null;
}

/**
 * A subscribed space whose joined members no longer match the seats it pays for (subscription.md "Billing": seats
 * follow members at the hourly sweep, which leaves time to undo a wrong invite): "5 members now, seats update within
 * the hour". Null on Free, and when the seats already match.
 */
export function seatsCatchingUp(space: {
  tier: string;
  members: number;
  seats: number;
  state?: string | null;
}): string | null {
  // One set to end keeps the seats it was paid for.
  if (space.state === 'cancelling') return null;
  if (space.tier === 'free' || seatsFor(space.members) === space.seats) return null;
  return `${space.members} ${space.members === 1 ? 'member' : 'members'} now, seats update within the hour`;
}
