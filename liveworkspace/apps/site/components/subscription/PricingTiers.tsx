'use client';

import type { ReactNode } from 'react';
import { formatPrice, TIER_NAMES, type SubscriptionSummary } from '@liveworkspace/subscription';
import {
  formatDay,
  memberPrice,
  PRICE_PERIOD,
  ProBadge,
  usePrices,
  useRefreshSubscription,
  useSubscription,
  type AccountKnown,
} from '@liveworkspace/subscription-ui';
import { TermsConsent } from '@liveworkspace/subscription-ui/terms-consent';
import { lucideCheck, lucideNetwork } from '@liveworkspace/icons/lucide';
import { buttonClassName, ButtonContent, lucideGlyph } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { signUpHref } from '@/lib/accounts';
import { GetPro } from './GetPro';
import { FREE_FEATURES, PRO_FEATURES, type PricingFeatureGroup } from './pricing-features';

const CheckIcon = lucideGlyph(lucideCheck, 12);
const OrganisationIcon = lucideGlyph(lucideNetwork, 20);

/** Where Start Free lands: the person's own space, never back on this page (Thomas, Work Tracker 2069). */
const MY_WORK_PATH = '/explorer/all';

const CARD = 'flex min-w-0 flex-col rounded-2xl bg-white p-6 sm:p-7 dark:bg-slate-900';
const WORDS = 'text-[13px] leading-relaxed text-slate-600 dark:text-slate-300';
const QUIET = 'text-xs text-slate-500 dark:text-slate-400';

/**
 * The two cards (subscription.md "The pricing page"): Free, and Pro twice as wide with every feature it has. The price
 * is the service's, in the visitor's currency, written for their locale. Get Pro opens Choose a Space; signed out it
 * goes to sign in and comes back with it open. The page as built is the signed-out one, so its links work before any
 * script runs.
 */
export function PricingTiers({ account }: { account: AccountKnown }) {
  const prices = usePrices();
  const load = useSubscription();
  const refresh = useRefreshSubscription();
  const me = load.status === 'ready' ? load.me : null;
  // The page as built, and for anyone not known to be signed in: links, which come back here.
  const signedOut = account !== 'in' || load.status === 'signed_out';
  const unread = account === 'in' && load.status === 'error';

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.9fr)]">
        <section
          aria-labelledby="tier-free"
          className={`${CARD} border border-slate-200 dark:border-slate-700`}
        >
          <h2 id="tier-free" className="text-lg font-bold text-slate-900 dark:text-white">
            {TIER_NAMES.free}
          </h2>
          <PriceLine
            price={prices ? formatPrice(0, prices.currency) : null}
            period="always"
            pitch="Everything you need to plan, draw, write and meet together."
          />
          <div className="mt-5 grid gap-5 sm:max-lg:grid-cols-2">
            {FREE_FEATURES.map((group) => (
              <Features key={group.title} group={group} />
            ))}
          </div>
          <div className="mt-auto pt-6">
            <a
              href={signedOut ? signUpHref(MY_WORK_PATH) : MY_WORK_PATH}
              className={buttonClassName({
                variant: 'secondary',
                size: 'md',
                className: 'min-h-11 w-full',
              })}
            >
              <ButtonContent>{signedOut ? 'Start Free' : 'Open Your Space'}</ButtonContent>
            </a>
          </div>
        </section>

        <section
          aria-labelledby="tier-pro"
          className={`${CARD} border-2 border-slate-900 dark:border-white`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="tier-pro" className="text-lg font-bold text-slate-900 dark:text-white">
              {TIER_NAMES.pro}
            </h2>
            <ProBadge form="solid" size="sm" label="Pro" tooltip={false} />
          </div>
          <PriceLine
            price={prices ? memberPrice(prices) : null}
            period={PRICE_PERIOD}
            pitch="For just you or a whole team, with higher limits all round."
          />
          <div className="mt-5 grid gap-x-8 gap-y-5 sm:grid-cols-2">
            {PRO_FEATURES.map((group) => (
              <Features key={group.title} group={group} />
            ))}
          </div>
          <div className="mt-auto pt-6">
            <GetPro me={me} signedOut={signedOut} />
          </div>
        </section>
      </div>

      <section
        aria-labelledby="pricing-organisations"
        className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-slate-200 bg-white p-5 sm:px-6 dark:border-slate-700 dark:bg-slate-900"
      >
        <span
          aria-hidden
          className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <OrganisationIcon />
        </span>
        <div className="min-w-0 flex-1 basis-56">
          <h2
            id="pricing-organisations"
            className="text-[15px] font-semibold text-slate-900 dark:text-white"
          >
            Running Several Spaces?
          </h2>
          <p className={`mt-0.5 text-pretty ${WORDS}`}>
            Bring them together in an organisation and pay for them in one place. Each person is
            only paid for once, however many spaces they’re in.
          </p>
        </div>
        <a
          href="/organisations"
          className={buttonClassName({
            variant: 'secondary',
            size: 'md',
            className: 'min-h-11 max-sm:w-full',
          })}
        >
          <ButtonContent>About Organisations</ButtonContent>
        </a>
      </section>

      {unread ? (
        <Callout
          tone="error"
          role="alert"
          size="md"
          action={{ label: 'Try Again', onSelect: () => void refresh() }}
        >
          Couldn’t load your subscription, so Get Pro is waiting. Check your connection and try
          again.
        </Callout>
      ) : null}
      <div className="flex flex-col gap-1">
        <Footnote summary={me && me.personal.tier !== 'free' ? me.personal : null} />
        {/* What Get Pro agrees to, before the checkout (subscription.md "The terms before payment"). */}
        <TermsConsent className={`text-center ${QUIET}`} />
      </div>
      {/* A price by the space needs the word said (Thomas, Work Tracker 2069). */}
      <p className={`mx-auto max-w-xl text-center text-pretty ${WORDS}`}>
        <strong className="font-semibold text-slate-900 dark:text-white">What’s a space?</strong>{' '}
        Where your work lives, with the people you share it with. You start with one of your own,
        and it’s just you until you add someone.
      </p>
    </div>
  );
}

function Features({ group }: { group: PricingFeatureGroup }) {
  return (
    <div>
      <h3 className="text-[13px] font-semibold text-slate-900 dark:text-white">{group.title}</h3>
      <ul className="m-0 mt-2.5 flex list-none flex-col gap-2 p-0">
        {group.features.map((feature) => (
          <li
            key={feature.key}
            data-pricing-feature={feature.key}
            className="flex items-start gap-2.5 text-[13.5px] leading-5 text-slate-700 dark:text-slate-200"
          >
            <span
              aria-hidden
              className="flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
            >
              <CheckIcon />
            </span>
            <span className="min-w-0 text-pretty">{feature.words}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The line under the cards. For a visitor, and on Free, how the price works; for someone whose own space is on Pro, where
 * that stands (when it renews or ends, in amber while a renewal has failed). One line either way, so the page does not
 * move when the subscription is read.
 */
function Footnote({ summary }: { summary: SubscriptionSummary | null }) {
  const words = summary ? standingSentence(summary) : null;
  if (!summary || !words)
    return (
      <p className={`text-center ${QUIET}`}>
        Monthly, with no yearly commitment. Cancel any time in Manage Billing.
      </p>
    );
  return (
    <p
      data-standing={summary.state ?? 'none'}
      className={`text-center ${
        summary.state === 'past_due'
          ? 'text-xs font-medium text-amber-800 dark:text-amber-300'
          : QUIET
      }`}
    >
      {words}
    </p>
  );
}

/** Where the subscription of the person's own space stands as one sentence, with where to act on it. Null where the service named no
 *  day. */
export function standingSentence(summary: SubscriptionSummary): string | null {
  if (summary.state === 'past_due' && summary.graceEnds !== null)
    return `The payment for Pro in your own space failed. It stays on until ${formatDay(summary.graceEnds)}: update your payment in Manage Billing.`;
  if (summary.periodEnd === null) return null;
  if (summary.state === 'cancelling')
    return `Pro in your own space ends on ${formatDay(summary.periodEnd)}. Keep it in Manage Billing.`;
  if (summary.state === 'active')
    return `Pro in your own space renews on ${formatDay(summary.periodEnd)}. Cancel any time in Manage Billing.`;
  return null;
}

function PriceLine({
  price,
  period,
  pitch,
}: {
  /** Null while the service is asked. */
  price: string | null;
  period: string;
  pitch: string;
}): ReactNode {
  return (
    <div className="border-b border-slate-200 pb-5 dark:border-slate-700">
      <p className="mt-3 flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
        {price ? (
          <span className="text-[34px] leading-none font-bold text-slate-900 tabular-nums dark:text-white">
            {price}
          </span>
        ) : (
          <span
            aria-hidden
            className="h-[34px] w-14 animate-pulse rounded-md bg-slate-100 motion-reduce:animate-none dark:bg-slate-800"
          />
        )}
        <span className="text-[13px] text-slate-500 dark:text-slate-400">{period}</span>
      </p>
      <p className={`mt-3 text-pretty ${WORDS}`}>{pitch}</p>
    </div>
  );
}
