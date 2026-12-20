// Where a cancelled checkout comes back to (subscription.md "Billing"), the mock's and Stripe's alike.

/** The page the checkout left, without the `subscribed` marker a paid one carries. */
export function cancelUrl(returnTo: string): string {
  const url = new URL(returnTo);
  url.searchParams.delete('subscribed');
  return url.href;
}
