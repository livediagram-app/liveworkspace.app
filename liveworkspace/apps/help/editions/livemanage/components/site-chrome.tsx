'use client';

import { ctaHref, isCtaSource, signedInHintOf } from '@livemanage/api-schema';
import type { CtaSurface } from '@livemanage/api-schema';
import { createSiteAccount } from '@liveworkspace/account-menu/site-account';
import { Brand as SharedBrand, type BrandProps } from '@liveworkspace/brand';
import { FeedbackButton } from '@liveworkspace/feedback/ui';
import { explorerHomeHref } from '@liveworkspace/sites/workspace-proxy';
import {
  ExplorerLink as SharedExplorerLink,
  ShareRail as SharedRail,
  SiteAppearanceToggle,
  SiteSwitcher as SharedSwitcher,
} from '@liveworkspace/ui';
import { createSignedInHint } from '@liveworkspace/ui/signed-in-hint';
import {
  START_BLANK_HREF,
  StartBlankLink as SharedStart,
} from '@liveworkspace/ui/start-blank-link';
import type { ComponentProps } from 'react';
import { APPEARANCE_STORE } from '../lib/appearance-store';
import { BRAND_APP, SITE_PITCH, SITE_URL } from '../site-facts';

// The header's pieces, bound for @liveworkspace/ui's createSiteHeader (Header.tsx) the way each app's ui package binds
// its own.

/** Whether the hint cookie says someone is signed in: false in the static page, read after it hydrates. */
const useSignedInHint = /* @__PURE__ */ createSignedInHint(signedInHintOf);

const EXPLORER_HREF = explorerHomeHref('livemanage');

export function Brand(props: Omit<BrandProps, 'app'>) {
  return <SharedBrand app={BRAND_APP} {...props} />;
}

export function SiteSwitcher(props: Omit<ComponentProps<typeof SharedSwitcher>, 'app'>) {
  return <SharedSwitcher app={BRAND_APP} {...props} />;
}

export function ExplorerLink(
  props: Omit<ComponentProps<typeof SharedExplorerLink>, 'href' | 'signedIn'>,
) {
  return <SharedExplorerLink href={EXPLORER_HREF} signedIn={useSignedInHint()} {...props} />;
}

export function StartBlankLink({ ctaSurface }: { ctaSurface?: CtaSurface }) {
  const source = ctaSurface ? `${ctaSurface}.HeaderBlank` : null;
  return (
    <SharedStart
      href={isCtaSource(source) ? ctaHref(START_BLANK_HREF, source) : START_BLANK_HREF}
    />
  );
}

export const SiteAccount = /* @__PURE__ */ createSiteAccount({
  app: BRAND_APP,
  load: () => import('./SiteAccountMenu'),
  useSignedInHint,
});

export function ShareRail(props: { share?: boolean; wide?: boolean }) {
  return (
    <SharedRail
      url={SITE_URL}
      text={`livemanage: ${SITE_PITCH[0]!.toLowerCase()}${SITE_PITCH.slice(1)}.`}
      emailSubject="You should try livemanage"
      appearance={<SiteAppearanceToggle store={APPEARANCE_STORE} look="rail" />}
      feedback={<FeedbackButton app={BRAND_APP} look="rail" />}
      {...props}
    />
  );
}
