'use client';

// Step 6, Pro (liveworkspace/docs/specs/003-accounts/onboarding.md "The flow"; subscription.md): Pro
// before Start. The four biggest steps up Pro gives over Free, each Free's figure beside it, Pro's price in the person's
// currency, and Get Pro, which saves the flow at Start and opens the checkout (it comes back to the welcome there). Not
// Now is the dock's Continue. Someone already on Pro is told so. Only shown while Pro is on in the build (flowSteps).
import { useEffect, useState } from 'react';
import { proHighlights, type OwnerScope } from '@liveworkspace/subscription';
import {
  billingErrorMessage,
  PRICE_PERIOD,
  memberPrice,
  useBilling,
  usePrices,
  useSubscription,
} from '@liveworkspace/subscription-ui';
import { Spinner, usePageRestore } from '@liveworkspace/ui';
import { TermsConsent } from '@liveworkspace/subscription-ui/terms-consent';
import { SiteSubscription } from '@/components/subscription/SiteSubscription';
import { ProIcon } from './art/pro';
import { CheckIcon } from './icons';
import { FAINT, GLASS, INK, MUTED, TILE } from './ui';
import { useOwnSpaceName } from '@liveworkspace/ui/own-space';

/** The four highlights' chip colours, matching their satellites in the picture. */
const CHIP: Record<string, string> = {
  history: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  ai: 'bg-purple-100 text-purple-700 dark:bg-purple-500/15 dark:text-purple-300',
  storage: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  publish: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
};

export type ProStepProps = {
  /** Whether Pro is on offer (the person is on Free): the dock's Continue then says Not Now. */
  onOffered: (offered: boolean) => void;
  /** Get Pro: saves the flow at Start (Pro done), then resolves; the step then opens the checkout. */
  beforeCheckout: () => Promise<void>;
};

export function ProStep(props: ProStepProps) {
  return (
    <SiteSubscription account="in">
      <ProBody {...props} />
    </SiteSubscription>
  );
}

function ProBody({ onOffered, beforeCheckout }: ProStepProps) {
  const load = useSubscription();
  const prices = usePrices();
  const billing = useBilling();
  const [busy, setBusy] = useState(false);
  const name = useOwnSpaceName();
  const [error, setError] = useState<string | null>(null);
  // Back from the checkout brings the page as it was left: the button is let go (busy-buttons.md).
  usePageRestore(() => setBusy(false));
  const me = load.status === 'ready' ? load.me : null;
  const onPro = me ? me.personal.tier !== 'free' : false;
  const owner: OwnerScope | null = me && !onPro ? me.personal.owner : null;

  useEffect(() => {
    onOffered(!onPro);
  }, [onPro, onOffered]);

  const getPro = async () => {
    if (!billing || !owner || busy) return;
    setBusy(true);
    setError(null);
    try {
      await beforeCheckout();
      await billing.checkout(owner);
    } catch (failure) {
      setBusy(false);
      setError(billingErrorMessage(failure));
    }
  };

  return (
    <div className="grid w-full gap-3 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-4">
      <ul aria-label="What Pro adds" className="m-0 grid list-none gap-2.5 p-0 sm:grid-cols-2">
        {proHighlights().map((f) => (
          <li key={f.key} className={`flex items-center gap-3 ${TILE}`}>
            <span
              aria-hidden
              className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${CHIP[f.key]}`}
            >
              <ProIcon kind={f.key} size={20} />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className={`text-[15px] font-semibold leading-tight ${INK}`}>{f.title}</span>
              <span className={`text-[13px] leading-[18px] ${MUTED}`}>{f.detail}</span>
            </span>
          </li>
        ))}
      </ul>

      <section
        aria-label={`Pro for ${name}`}
        className={`${GLASS} flex flex-col gap-3 !rounded-[22px] p-4 lg:p-5`}
      >
        {onPro ? (
          <>
            <span className="flex items-center gap-2.5">
              <span
                aria-hidden
                className="flex size-9 items-center justify-center rounded-full bg-emerald-600 text-white dark:bg-emerald-500"
              >
                <CheckIcon size={18} strokeWidth={2.4} />
              </span>
              <span className={`text-lg font-semibold ${INK}`}>You&rsquo;re on Pro</span>
            </span>
            <p className={`m-0 text-[13px] leading-[18px] ${MUTED}`}>
              Everything here is already yours, across everything in {name}.
            </p>
          </>
        ) : (
          <>
            <span className="flex items-center justify-between gap-2">
              <span className={`text-[15px] font-semibold ${INK}`}>Pro for {name}</span>
              <span className="rounded-full bg-slate-950 px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em] text-white dark:bg-white dark:text-slate-950">
                <span className="text-optical-centre">Pro</span>
              </span>
            </span>
            <p className="m-0 flex items-baseline gap-1.5">
              {prices ? (
                <span className={`text-[34px] font-bold leading-none tabular-nums ${INK}`}>
                  {memberPrice(prices)}
                </span>
              ) : (
                <span
                  aria-hidden
                  className="h-[34px] w-16 animate-pulse rounded-md bg-slate-200 motion-reduce:animate-none dark:bg-white/10"
                />
              )}
              <span className={`text-[13px] ${FAINT}`}>{PRICE_PERIOD}</span>
            </p>
            <p className={`m-0 text-[13px] leading-[18px] ${MUTED}`}>
              Room for more people and higher limits in {name}, in every app. It’s just you until
              you add someone.
            </p>
            <button
              type="button"
              onClick={() => void getPro()}
              disabled={!owner || !billing || busy}
              className="mt-1 flex h-12 items-center justify-center gap-2 rounded-[14px] bg-slate-950 px-4 text-[15px] font-semibold text-white transition-transform duration-micro motion-safe:active:scale-[0.98] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:bg-white dark:text-slate-950 dark:focus-visible:outline-sky-300"
            >
              {busy ? <Spinner size={16} /> : null}
              <span className="text-optical-centre">Get Pro</span>
            </button>
            {/* What Get Pro agrees to, before the checkout (subscription.md "The terms before payment"). */}
            <TermsConsent className={`text-xs leading-normal ${FAINT}`} />
            {error ? (
              <p
                role="alert"
                className="m-0 text-[13px] font-medium text-red-700 dark:text-red-300"
              >
                {error}
              </p>
            ) : null}
          </>
        )}
      </section>
    </div>
  );
}
