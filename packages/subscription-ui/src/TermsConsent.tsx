'use client';

// The line that says what continuing agrees to (Work Tracker 1953): sign-up, and every button that starts a checkout
// (liveworkspace/docs/specs/019-subscription/subscription.md "The terms before payment",
// liveworkspace/docs/specs/003-accounts/sign-in.md "The terms"). Stripe Checkout can carry no words of ours by its
// button under Managed Payments, so this is said on our page before it opens. Unlike the rest of this package it is
// drawn whether or not Pro is on: sign-up needs it either way.

import { useSyncExternalStore } from 'react';
import { PLATFORM_SITE, TERMS_LABEL, workspaceOriginFor } from '@liveworkspace/sites';

export const PRIVACY_LABEL = 'Privacy Policy';

const noChange = () => () => {};
// The policies live on liveworkspace.app, staging's from a staging address; the same from an app's own address.
const originHere = () => workspaceOriginFor(window.location.host);
const originOnServer = () => PLATFORM_SITE.url;

/** "By continuing you agree to the Terms of Use and Privacy Policy.", each name a link opening in a new tab, so the
 *  form or dialog it sits under keeps what was typed. `className` sets the type and colour; the links take both. */
export function TermsConsent({
  className = 'text-xs leading-normal text-slate-500 dark:text-slate-400',
  admins,
}: {
  className?: string;
  /** By a button that starts a checkout: whose other admins may cancel what is bought, said before it is (subscription.md
   *  "What the other admins may do"). The checkout tells the service that it was. */
  admins?: 'space' | 'organisation';
}) {
  const origin = useSyncExternalStore(noChange, originHere, originOnServer);
  return (
    <p data-terms-consent="" className={`m-0 ${className}`}>
      By continuing you agree to the <Policy href={`${origin}/terms`}>{TERMS_LABEL}</Policy> and{' '}
      <Policy href={`${origin}/privacy`}>{PRIVACY_LABEL}</Policy>.
      {admins
        ? ` Any admin of the ${admins} can see what it costs, cancel it or pay instead, but never sees your card.`
        : null}
    </p>
  );
}

function Policy({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="font-medium text-inherit underline decoration-current/40 underline-offset-2 hover:decoration-current"
    >
      {children}
    </a>
  );
}
