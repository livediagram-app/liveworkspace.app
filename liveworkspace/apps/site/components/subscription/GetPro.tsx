'use client';

import { lazy, Suspense, useEffect, useState } from 'react';
import type { MeResponse, OwnerScope } from '@liveworkspace/subscription';
import {
  askedSpace,
  billingErrorMessage,
  getProHref,
  initialSpace,
  readGetPro,
  spacesOf,
  useBilling,
  usePrices,
  useRefreshSubscription,
  useUpgrade,
  withoutGetPro,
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

/** Takes the ask off the address once it is answered: a reload, or a way back here, doesn't open it again. */
function clearAsk(): void {
  const href = withoutGetPro(window.location.href);
  // Null, not history.state: Next copies its own state across, and skips the update when handed it back.
  if (href) window.history.replaceState(null, '', href);
}

/**
 * Pro's one button (subscription.md "The pricing page"): Get Pro. Signed in it opens Choose a Space, where the person
 * picks the space (or makes one, with the Explorer's own dialog, which comes back chosen) and goes on to its checkout,
 * its billing, or asking its admin. Signed out it goes to sign in, and comes back with Choose a Space open. An address
 * may name the space to start on (a Free Plan badge's link), which only ever picks from the person's own.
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
  const ask = readGetPro(useLocationSearch());
  const [answered, setAnswered] = useState(false);
  if (ask.asked && !answered && me && !signedOut) {
    setAnswered(true);
    // Kept here: the address loses it as the chooser opens.
    setPicked(askedSpace(spacesOf(me), ask.space)?.owner ?? null);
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
        // Back to this page with Choose a Space open, on the space the address named.
        href={signInHref(getProHref('/pricing', ask.space ?? undefined))}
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
