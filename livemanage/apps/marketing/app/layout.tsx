import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import {
  APPEARANCE_BOOT_SCRIPT,
  BRAND_ICONS,
  DARK_READER_LOCK,
  JsonLd,
  PageViewBoot,
  PUBLIC_VIEWPORT,
  REPO_URL,
  SITE_NAME,
  SITE_URL,
  SITE_DESCRIPTION,
  SITE_TITLE,
  WebVitalsBoot,
  htmlProps,
  trustedConstant,
  trustedTypesBootScript,
} from '@/site';
import { NON_MARKETING_SEGMENTS, SIGNED_IN_HINT_COOKIE } from '@livemanage/api-schema';
import { viewTransitionGuardScript } from '@liveworkspace/marketing-site/lib/view-transition-guard';
import { marketingSilentSignInScript } from '@liveworkspace/marketing-site/lib/silent-sign-in';
import { firstTouchBootScript } from '@liveworkspace/attribution';
import { USER_PREFERENCES_STORAGE_KEY } from '@livemanage/ui/telemetry';

// Skips a view transition into this product's other apps (viewTransitionGuardScript).
const VIEW_TRANSITION_GUARD_SCRIPT = trustedConstant(
  viewTransitionGuardScript(NON_MARKETING_SEGMENTS),
);

const TITLE = SITE_TITLE;
const DESCRIPTION = SITE_DESCRIPTION;

// Trusted Types before anything else: the default policy and the
// violation log, and this app's own scripts under its asset prefix.
const TRUSTED_TYPES_BOOT = trustedTypesBootScript('');

// Signing in without a click (@liveworkspace/marketing-site/lib/silent-sign-in): someone signed in to liveworkspace
// is signed in here too, by a bounce that waits until the page has painted and gone idle.
const SILENT_SIGN_IN_SCRIPT = trustedConstant(marketingSilentSignInScript(SIGNED_IN_HINT_COOKIE));

// Where sign-ups come from (liveworkspace/docs/specs/008-telemetry/telemetry.md "Where sign-ups come from"): a
// browser's first landing kept in its first-touch cookie, under the same consent as telemetry, before the silent
// sign-in can bounce the page away from its address.
const FIRST_TOUCH = firstTouchBootScript({
  enabled: process.env.NEXT_PUBLIC_TELEMETRY_ENABLED === 'true',
  preferencesKey: USER_PREFERENCES_STORAGE_KEY,
});
const FIRST_TOUCH_SCRIPT = FIRST_TOUCH ? trustedConstant(FIRST_TOUCH) : null;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    url: '/',
    siteName: SITE_NAME,
    title: TITLE,
    description: DESCRIPTION,
    locale: 'en_GB',
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: BRAND_ICONS,
  other: DARK_READER_LOCK,
};

export const viewport: Viewport = PUBLIC_VIEWPORT;

// Structured data for search: the organisation, the site and the app. Free to start is true of every build.
const OG_IMAGE = `${SITE_URL}/opengraph-image`;
const LOGO_URL = `${SITE_URL}/livemanage-icon-512.png`;

const JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#org`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: LOGO_URL,
      sameAs: [REPO_URL],
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      name: SITE_NAME,
      url: SITE_URL,
      description: DESCRIPTION,
      inLanguage: 'en-GB',
      image: OG_IMAGE,
      publisher: { '@id': `${SITE_URL}/#org` },
    },
    {
      '@type': 'SoftwareApplication',
      '@id': `${SITE_URL}/#app`,
      name: SITE_NAME,
      url: SITE_URL,
      description: DESCRIPTION,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      inLanguage: 'en-GB',
      image: OG_IMAGE,
      sameAs: [REPO_URL],
      publisher: { '@id': `${SITE_URL}/#org` },
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
    },
  ],
};

// The cross-page transition opt-in (page-motion.css, livemanage/docs/specs/019-marketing/marketing-site.md), inline in the
// <head>. The browser only runs a cross-design view transition if the NEW
// page has opted in by its first paint; from the bundled stylesheet the rule
// sometimes landed after that, the transition was skipped, and the old page
// logged "Transition was skipped". Inline, it is parsed before anything draws.
const VIEW_TRANSITION_OPT_IN =
  '@media (prefers-reduced-motion: no-preference) { @view-transition { navigation: auto; } }';

// VIEW_TRANSITION_GUARD_SCRIPT skips that transition when the link leaves for another app.
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // suppressHydrationWarning: the pre-paint script may add `dark` to <html>.
    <html lang="en-GB" suppressHydrationWarning>
      <head>
        {/* Trusted Types before anything else. */}
        <script {...htmlProps(TRUSTED_TYPES_BOOT)} />
        {FIRST_TOUCH_SCRIPT ? <script {...htmlProps(FIRST_TOUCH_SCRIPT)} /> : null}
        <script {...htmlProps(SILENT_SIGN_IN_SCRIPT)} />
        <style>{VIEW_TRANSITION_OPT_IN}</style>
        <script {...htmlProps(VIEW_TRANSITION_GUARD_SCRIPT)} />
      </head>
      <body className="bg-slate-50 text-slate-800 antialiased dark:bg-slate-950 dark:text-slate-200">
        {/* Appearance before first paint. */}
        <script {...htmlProps(APPEARANCE_BOOT_SCRIPT)} />
        <JsonLd data={JSON_LD} />
        <PageViewBoot />
        <WebVitalsBoot />
        {children}
      </body>
    </html>
  );
}
