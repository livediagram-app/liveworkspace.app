'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { TIER_NAMES, type OwnerScope, type PriceList } from '@liveworkspace/subscription';
import { Button, buttonClassName, ButtonContent, Dialog, Select, Spinner } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { upgradeHeroArt } from '@liveworkspace/ui/dialog-hero-art/upgrade';
import { ComparisonGrid } from '../comparison/ComparisonGrid';
import { memberPrice, membersTotal, PRICE_PERIOD } from '../price';
import type { UpgradeTarget } from '../provider/context';
import { usePrices, useSubscriptionHost } from '../provider/hooks';
import { billingErrorMessage } from './billing-errors';
import { initialSpace, membersWords, spacesOf } from '../spaces';
import { upgradeAction } from './upgrade-model';
import { payerNotice } from '../payer/payer-copy';
import { ProHelp } from '../ProHelp';
import { TermsConsent } from '../TermsConsent';

// Wider than the Dialog's widest rung (the comparison has four columns), one steady height so choosing another
// space never resizes the frame, and the whole screen on a phone.
const FRAME =
  'max-h-[calc(100dvh-2rem)] overflow-hidden sm:h-[min(54rem,calc(100dvh-4rem))] sm:w-[60rem]';

/**
 * The upgrade dialog (subscription.md "What people see"): the space it is for, every limit by tier
 * beside the usage now, the price in the visitor's currency, and the one button that starts the checkout. Mounted by
 * the SubscriptionProvider, and opened from anywhere under it with `useUpgrade().openUpgrade`.
 */
export function UpgradeDialog({ target, onClose }: { target: UpgradeTarget; onClose: () => void }) {
  const host = useSubscriptionHost();
  const prices = usePrices();
  const titleId = useId();
  const spaceFieldId = useId();
  const load = host?.load ?? { status: 'off' as const };
  const me = load.status === 'ready' ? load.me : null;
  const signedOut = load.status === 'signed_out';
  const unread = load.status === 'error';
  const spaces = useMemo(() => (me ? spacesOf(me) : []), [me]);
  const [picked, setPicked] = useState<OwnerScope | null>(null);
  const space = initialSpace(spaces, picked ?? target.owner ?? me?.personal.owner);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const action = upgradeAction(me, signedOut, space, unread);

  // Opened from a limit: its row is brought into view once the comparison is drawn.
  const body = useRef<HTMLDivElement>(null);
  const focusKey = target.limit ?? null;
  useEffect(() => {
    if (!focusKey) return;
    body.current
      ?.querySelector(`[data-limit-row="${focusKey}"]`)
      ?.scrollIntoView?.({ block: 'center' });
  }, [focusKey]);

  // The checkout is another page. Coming back to this one from the browser's back cache finds it as it was left,
  // spinner and all, and no code of its own ran: `pageshow` says the page is on screen again, so the button is let go.
  useEffect(() => {
    const shown = () => setBusy(false);
    window.addEventListener('pageshow', shown);
    return () => window.removeEventListener('pageshow', shown);
  }, []);

  if (!host) return null;

  const run = async () => {
    if (action.kind === 'ask_admin') {
      onClose();
      host.openAskAdmin({ owner: action.owner, limit: target.limit ?? null });
      return;
    }
    if (action.kind === 'organisation') {
      window.location.assign(host.organisationHref(action.organisationId));
      return;
    }
    if (action.kind !== 'checkout' && action.kind !== 'portal') return;
    setBusy(true);
    setError(null);
    try {
      await (action.kind === 'checkout' ? host.checkout(action.owner) : host.portal(action.owner));
      // The browser is on its way to the checkout: the button stays busy until the page goes.
    } catch (failure) {
      setBusy(false);
      setError(billingErrorMessage(failure));
    }
  };

  // On Pro already, so its checkout is for another card: when that is first charged (subscription.md "Whose card pays").
  const addsCard =
    action.kind === 'checkout' && space && space.summary.tier !== 'free'
      ? payerNotice(space.summary)
      : null;

  // What the space would pay: its joined members, each one's month.
  const cost =
    space && space.summary.tier === 'free' && space.admin && prices
      ? `${membersWords(space)}, ${membersTotal(prices, space.members)} a month.`
      : null;
  const scopeNote = `${cost ? `${cost} ` : ''}Pro covers one space, and everyone in it.${
    space && !space.admin && space.summary.tier === 'free' ? ' Only an admin can subscribe it.' : ''
  }`;

  return (
    <Dialog
      open
      onClose={onClose}
      titleId={titleId}
      size="3xl"
      className={FRAME}
      initialFocus="container"
      closeOnEscape={!busy}
    >
      {/* The hero header (dialog-hero-header.md): title and sentence read first at every width; the price stands
          among its actions from `sm`, and on a phone beside the button that buys it, in the footer. The price's
          width moves the centre piece further in. */}
      <HeroDialogHeader
        art={upgradeHeroArt}
        titleId={titleId}
        title="One Upgrade, Every App"
        subtitle="Higher limits, and room for everyone in a space."
        className="[--hero-centre-end:15.5rem]"
        actions={
          <TierPrice
            prices={prices}
            note={PRICE_PERIOD}
            data-upgrade-price="pro"
            className="mr-1 items-end text-right max-sm:hidden"
            tone="hero"
          />
        }
        help={<ProHelp />}
        onClose={onClose}
      />

      <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-3 px-5 pt-5 pb-2 sm:px-8">
        {space ? (
          <span className="inline-flex min-w-0 items-center gap-2 text-[13px]">
            <label
              htmlFor={spaces.length > 1 ? spaceFieldId : undefined}
              className="font-semibold text-slate-800 dark:text-slate-100"
            >
              Space
            </label>
            {spaces.length > 1 ? (
              <Select
                id={spaceFieldId}
                value={space.owner}
                onChange={(event) => {
                  setPicked(event.target.value as OwnerScope);
                  setError(null);
                }}
                className="max-w-56"
              >
                {spaces.map((candidate) => (
                  <option key={candidate.owner} value={candidate.owner}>
                    {candidate.admin ? candidate.name : `${candidate.name} (member)`}
                  </option>
                ))}
              </Select>
            ) : (
              <span className="font-medium text-slate-800 dark:text-slate-100">{space.name}</span>
            )}
          </span>
        ) : null}
        <p className="min-w-0 flex-[1_1_15rem] text-xs leading-normal text-slate-500 dark:text-slate-400">
          {scopeNote}
        </p>
      </div>

      <div ref={body} className="min-h-0 flex-1 overflow-y-auto px-3 sm:px-8">
        <ComparisonGrid
          label="What each tier allows"
          // No usage column for a visitor, or a failed read: a place kept for figures that will never come
          // would pulse for ever.
          usage={signedOut || unread ? null : (space?.summary ?? 'loading')}
          usageHeading="Your Usage Now"
          highlight="pro"
          focus={focusKey}
          // What You Get and the tiers stay at the top as the rows scroll, as the space does above them.
          stickyHead
        />
      </div>

      <footer className="flex shrink-0 flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:px-8 sm:pb-6 dark:border-slate-800">
        {error ? (
          <Callout tone="error" role="alert" size="md">
            {error}
          </Callout>
        ) : unread ? (
          <Callout
            tone="error"
            role="alert"
            size="md"
            action={{ label: 'Try Again', onSelect: () => void host.refresh() }}
          >
            Couldn’t load your subscription. Check your connection and try again.
          </Callout>
        ) : null}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <div className="flex min-w-0 flex-[1_1_17rem] flex-col gap-1 text-xs leading-normal text-slate-500 dark:text-slate-400">
            <p className="m-0">
              {signedOut
                ? 'Pro belongs to an account, so it follows you to every device.'
                : action.kind === 'none'
                  ? `${action.reason}.`
                  : addsCard
                    ? addsCard.body
                    : 'Everything on Free stays free. Nothing is deleted when you reach a limit, on any tier.'}
              {/* Said here at every width: beside the price it would run under the header's art. */}
              {!signedOut && action.kind !== 'none' ? (
                <span data-upgrade-cancel> Cancel any time.</span>
              ) : null}
            </p>
            {/* What pressing the button agrees to, before the checkout (subscription.md "The terms before payment"). */}
            {action.kind === 'checkout' ? <TermsConsent className="" admins="space" /> : null}
          </div>
          <div className="flex items-center gap-2 max-sm:w-full max-sm:justify-end">
            <TierPrice
              prices={prices}
              note={PRICE_PERIOD}
              data-upgrade-price-phone="pro"
              className="mr-auto min-w-0 whitespace-nowrap sm:hidden"
              tone="page"
            />
            <Button
              variant="ghost"
              size="md"
              className="min-h-11 shrink-0 whitespace-nowrap"
              onClick={onClose}
            >
              Not Now
            </Button>
            {action.kind === 'sign_in' ? (
              host.signInHref ? (
                <a
                  href={host.signInHref(typeof window === 'undefined' ? '/' : window.location.href)}
                  className={buttonClassName({
                    size: 'md',
                    className: 'min-h-11 shrink-0 whitespace-nowrap',
                  })}
                >
                  <ButtonContent>{action.label}</ButtonContent>
                </a>
              ) : null
            ) : (
              <Button
                size="md"
                className="min-h-11 shrink-0 whitespace-nowrap"
                busy={busy}
                disabled={action.kind === 'none'}
                onClick={() => void run()}
              >
                {busy ? <Spinner /> : null}
                {action.kind === 'checkout' && busy ? 'Opening Checkout…' : action.label}
              </Button>
            )}
          </div>
        </div>
        {/* What the main button is offering, read out as it opens. */}
        <p role="status" className="sr-only">
          {TIER_NAMES.pro}
          {prices ? `, ${memberPrice(prices)} ${PRICE_PERIOD}` : ''}
        </p>
      </footer>
    </Dialog>
  );
}

/** Pro's price and its period: on the hero header's band, or on the page in the phone's footer. */
function TierPrice({
  prices,
  note,
  className,
  tone,
  ...data
}: {
  prices: PriceList | null;
  note: string;
  className: string;
  tone: 'hero' | 'page';
} & Record<`data-${string}`, string>) {
  const hero = tone === 'hero';
  return (
    <div {...data} className={`flex flex-col gap-0.5 ${className}`}>
      {prices ? (
        <span
          className={`leading-tight font-bold tabular-nums ${
            hero
              ? 'text-[22px] text-[var(--hero-ink)]'
              : 'text-lg text-slate-900 dark:text-slate-100'
          }`}
        >
          {memberPrice(prices)}
        </span>
      ) : (
        <span
          aria-hidden
          className={`h-7 w-12 animate-pulse rounded motion-reduce:animate-none ${
            hero ? 'bg-[var(--hero-wash)]' : 'bg-slate-200 dark:bg-slate-700'
          }`}
        />
      )}
      <span
        className={`text-xs ${hero ? 'whitespace-nowrap text-[var(--hero-muted)]' : 'text-slate-500 dark:text-slate-400'}`}
      >
        {note}
      </span>
    </div>
  );
}
