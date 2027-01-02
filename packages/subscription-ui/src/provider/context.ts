'use client';

import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';
import { createContext } from 'react';
import type {
  LimitKey,
  OwnerScope,
  PayerScope,
  PriceList,
  SubscriptionBrowserClient,
  TeamRequestResponse,
} from '@liveworkspace/subscription';
import type { OwnerViewLoad, SubscriptionLoad } from '../state';

/** What the upgrade dialog opens on: whose subscription (My Work when not given), and the limit that was met,
 *  which the comparison points at. */
export type UpgradeTarget = {
  owner?: OwnerScope | null;
  limit?: LimitKey | null;
};

/** Whether the page knows who is signed in yet. A page that does not ask until it knows hands `checking`. */
export type AccountKnown = 'checking' | 'out' | 'in';

/** What a SubscriptionProvider shares with everything under it. */
export type SubscriptionHost = {
  account: AccountKnown;
  load: SubscriptionLoad;
  /** Reads the person's subscription again, and every owner view the page has asked for. */
  refresh: () => Promise<void>;
  ownerViews: Readonly<Record<string, OwnerViewLoad>>;
  askOwnerView: (owner: OwnerScope) => void;
  /** The prices in the visitor's currency: the person's own once they are known, else asked for when first wanted. */
  prices: PriceList | null;
  askPrices: () => void;
  openUpgrade: (target?: UpgradeTarget) => void;
  openAskAdmin: (target?: UpgradeTarget) => void;
  /** Starts a checkout for `owner` (a person, a team or an organisation) and sends the browser to it. Rejects with
   *  the service's refusal. */
  checkout: (owner: PayerScope) => Promise<void>;
  /** Opens the billing portal for `owner`. Rejects with the service's refusal. */
  portal: (owner: PayerScope) => Promise<void>;
  /** Ends what somebody else's card pays for, as another of its admins, and reads the subscription again. Rejects with
   *  the service's refusal. */
  cancel: (owner: PayerScope) => Promise<void>;
  /** An organisation's billing reads and changes, for its admins (subscription.md "Organisations"); absent where the
   *  host has no service. */
  organisations?: Pick<
    SubscriptionBrowserClient,
    'organisation' | 'organisationCoverage' | 'organisationMerge'
  >;
  /** A team its organisation's admin entered, outside their token: its plan is read once and listed among their
   *  teams in `load` from then on. Absent where the host has no service. */
  enterTeam?: (teamId: string) => void;
  /** Asks a space's admins for Pro, as one of its members; the space's `askedAt` follows the answer.
   *  Rejects with the service's refusal. */
  askTeam: (
    owner: OwnerScope,
    limit: LimitKey | null,
    note: string | null,
  ) => Promise<TeamRequestResponse>;
  /** "You're Back on Free" has been read for `owner`: it goes at once, and the service is told so no browser says it
   *  again. */
  dismissEnded: (owner: OwnerScope) => void;
  pricingHref: string;
  /** An organisation's Billing tab, where what it pays for its spaces is managed. */
  organisationHref: (organisationId: string) => string;
  /** Where signing in goes, coming back to the given address. Null where the host handed none. */
  signInHref: ((returnTo: string) => string) | null;
};

/** The pricing page's address on the service's origin. */
export const pricingHrefOn = (origin: string): string =>
  `${withoutTrailingSlashes(origin)}/pricing`;

/** An organisation's Billing tab on the service's origin. */
export const organisationHrefOn = (origin: string, organisationId: string): string =>
  `${withoutTrailingSlashes(origin)}/explorer/organisation?id=${encodeURIComponent(organisationId)}&tab=billing`;

/** `refresh` where there is nothing to read again: no provider, Pro off, or the provider's working half not in yet. */
export const noRefresh = async (): Promise<void> => {};

// A subscription read this long ago is read again when the person comes back to the tab.
export const SUBSCRIPTION_STALE_MS = 5 * 60 * 1000;

export const SubscriptionContext = createContext<SubscriptionHost | null>(null);
