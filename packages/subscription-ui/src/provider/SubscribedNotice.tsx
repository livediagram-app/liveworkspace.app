'use client';

import { useId } from 'react';
import { TIER_NAMES, type PaidTier } from '@liveworkspace/subscription';
import { CheckIcon, Dialog, HeaderCloseWell } from '@liveworkspace/ui';
import { ProBadge } from '../ProBadge';
import { ProHelp } from '../ProHelp';
import { subscribedGains } from './subscribed-gains';

/**
 * Back from the checkout with the subscription confirmed (subscription.md "Back from the checkout"): an ink card,
 * centred over the page in the shared Dialog (a sheet on a phone), saying which tier is now on and the three things it
 * changed, with the way to every limit. It stays until somebody closes it. When it may show is useSubscribedWelcome's.
 */
export function SubscribedNotice({
  tier,
  name,
  organisation,
  pricingHref,
  onClose,
}: {
  tier: PaidTier;
  /** The space's or the organisation's name; null for the person's own My Work. */
  name: string | null;
  /** An organisation, which pays for its teams. */
  organisation: boolean;
  /** Where every limit is laid out side by side. */
  pricingHref: string;
  onClose: () => void;
}) {
  const titleId = useId();
  const tierName = TIER_NAMES[tier];
  return (
    // The card's own width, and never drawn inside Tools. Focus starts on the card, so its name is read first.
    <Dialog
      open
      onClose={onClose}
      titleId={titleId}
      surface="ink"
      className="sm:w-[28rem]"
      initialFocus="container"
      modal
    >
      <div data-subscribed-notice={tier} className="flex flex-col gap-3.5 p-5 max-sm:pt-0">
        <div className="flex items-start gap-3">
          <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
            <ProBadge form="solid" ground="ink" tooltip={false} label="Pro" />
            <p
              id={titleId}
              className="max-w-full text-lg leading-tight font-bold tracking-tight [overflow-wrap:anywhere]"
            >
              {name ? `${name} Is on ${tierName}` : `You’re on ${tierName}`}
            </p>
            <p className="text-[13px] leading-normal text-slate-300">
              Your {organisation ? 'teams’' : 'space’s'} new limits are live in every app.
            </p>
          </div>
          {/* Drawn up into the card's corner, so the pill adds nothing to its height. */}
          <div className="-mt-2 -mr-2 flex shrink-0">
            <HeaderCloseWell tone="dark" help={<ProHelp />} onClose={onClose} />
          </div>
        </div>
        <ul className="flex flex-col gap-2 border-t border-white/10 pt-3.5">
          {subscribedGains(tier).map((gain) => (
            <li key={gain.key} className="flex items-start gap-2.5 text-[13px] leading-normal">
              <span
                aria-hidden
                className="mt-px flex size-[18px] shrink-0 items-center justify-center rounded-full bg-emerald-400/15 text-emerald-300"
              >
                <CheckIcon size={11} />
              </span>
              <span className="min-w-0 text-slate-300">
                <strong className="font-semibold text-white">{gain.lead}</strong>
                {gain.rest}
              </span>
            </li>
          ))}
        </ul>
        <a
          href={pricingHref}
          onClick={onClose}
          className="touch-target-y relative self-start rounded text-[13px] font-semibold text-white underline decoration-white/40 underline-offset-4 transition-colors hover:decoration-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          See Limits
        </a>
      </div>
    </Dialog>
  );
}
