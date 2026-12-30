'use client';

import { lazy, Suspense, useEffect, useState } from 'react';
import type { MeResponse, OwnerScope } from '@liveworkspace/subscription';
import {
  billingErrorMessage,
  initialSpace,
  spacesOf,
  useBilling,
  usePrices,
  useRefreshSubscription,
  useUpgrade,
} from '@liveworkspace/subscription-ui';
import { useSubscriptionHost } from '@liveworkspace/subscription-ui/provider';
import { Button, buttonClassName, ButtonContent, usePageRestore } from '@liveworkspace/ui';
import { signInHref } from '@/lib/accounts';
import { useLocationSearch } from '@/lib/location-search';

// Choose a Space's code, fetched as the pointer or focus reaches the card's button, so the modal opens at once.
const loadChooser = () => import('./PricingSpaceDialog');
const PricingSpaceDialog = lazy(loadChooser);
// The Explorer's New Space dialog, fetched only when Create a New Space is pressed.
const PricingNewSpace = lazy(() => import('./PricingNewSpace'));

const GET_PRO_PARAM = 'get-pro';
/** Where a visitor's Get Pro comes back to once they are signed in or up: this page with Choose a Space open. */
export const GET_PRO_RETURN = `/pricing?${GET_PRO_PARAM}=1`;

/** Takes the ask off the address once it is answered: a reload, or a way back here, doesn't open it again. */
function clearAsk(): void {
  const url = new URL(window.location.href);
  if (!url.searchParams.has(GET_PRO_PARAM)) return;
  url.searchParams.delete(GET_PRO_PARAM);
  // Null, not history.state: Next copies its own state across, and skips the update when handed it back.
  window.history.replaceState(null, '', url);
}

/**
 * Pro's one button (subscription.md "The pricing page"): Get Pro. Signed in it opens Choose a Space, where the person
 * picks the space (or makes one, with the Explorer's own dialog, which comes back chosen) and goes on to its checkout,
 * its billing, or asking its admin. Signed out it goes to sign in, and comes back with Choose a Space open.
 */
export function GetPro({ me, signedOut }: { me: MeResponse | null; signedOut: boolean }) {
  const prices = usePrices();
  const billing = useBilling();
  const upgrade = useUpgrade();
  const host = useSubscriptionHost();
  const refresh = useRefreshSubscription();
  // Which modal stands: Choose a Space, or New Space in its place.
  const [open, setOpen] = useState<'choose' | 'create' | null>(null);
  const [picked, setPicked] = useState<OwnerScope | null>(null);
  const [busy, setBusy] = useState<OwnerScope | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Back from the checkout brings the page as it was left: the button is let go (busy-buttons.md).
  usePageRestore(() => setBusy(null));

  // Back from signing in with Get Pro pressed: the chooser stands as soon as the person's spaces are read.
  const asked = new URLSearchParams(useLocationSearch()).has(GET_PRO_PARAM);
  const [answered, setAnswered] = useState(false);
  if (asked && !answered && me && !signedOut) {
    setAnswered(true);
    setOpen('choose');
  }
  useEffect(() => {
    if (answered) clearAsk();
  }, [answered]);

  const spaces = me ? spacesOf(me) : [];
  const space = initialSpace(spaces, picked);

  const leave = (owner: OwnerScope, how: 'checkout' | 'portal') => {
    if (!billing) return;
    setBusy(owner);
    setError(null);
    billing[how](owner).catch((failure: unknown) => {
      setBusy(null);
      setError(billingErrorMessage(failure));
    });
  };

  if (signedOut)
    return (
      <a
        href={signInHref(GET_PRO_RETURN)}
        className={buttonClassName({ size: 'md', className: 'min-h-11 w-full' })}
      >
        <ButtonContent>Get Pro</ButtonContent>
      </a>
    );
  return (
    <>
      <Button
        size="md"
        className="min-h-11 w-full"
        disabled={!me}
        aria-haspopup="dialog"
        onPointerEnter={() => void loadChooser()}
        onFocus={() => void loadChooser()}
        onClick={() => setOpen('choose')}
      >
        Get Pro
      </Button>
      {open === 'choose' && me ? (
        <Suspense fallback={null}>
          <PricingSpaceDialog
            spaces={spaces}
            me={me}
            prices={prices}
            space={space}
            onPick={(owner) => {
              setPicked(owner);
              setError(null);
            }}
            onCreate={() => setOpen('create')}
            busy={busy}
            error={error}
            onLeave={leave}
            onOrganisation={(id) => {
              if (host) window.location.assign(host.organisationHref(id));
            }}
            onAskAdmin={(owner) => {
              setOpen(null);
              upgrade.openAskAdmin({ owner });
            }}
            onClose={() => {
              setOpen(null);
              setError(null);
            }}
          />
        </Suspense>
      ) : null}
      {open === 'create' ? (
        <Suspense fallback={null}>
          <PricingNewSpace
            // Cancelled or made, back to Choose a Space: the space made is chosen there, ready for its checkout.
            onClose={() => setOpen('choose')}
            onMade={async (made) => {
              setPicked(`t:${made.id}`);
              await refresh();
            }}
          />
        </Suspense>
      ) : null}
    </>
  );
}
