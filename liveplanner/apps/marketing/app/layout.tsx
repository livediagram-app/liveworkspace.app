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
  SITE_NAME,
  SITE_URL,
  WebVitalsBoot,
  htmlProps,
  trustedConstant,
  trustedTypesBootScript,
  REPO_URL,
} from '@liveplanner/ui';
import { NON_MARKETING_SEGMENTS, SIGNED_IN_HINT_COOKIE } from '@liveplanner/api-schema';
import {
  siteJsonLd,
  siteMetadata,
  VIEW_TRANSITION_OPT_IN,
  type SiteFacts,
} from '@liveworkspace/marketing-site/lib/site-facts';
import { viewTransitionGuardScript } from '@liveworkspace/marketing-site/lib/view-transition-guard';
import { HERO_FAN_BOOT_SCRIPT } from '@liveworkspace/marketing-site/lib/hero-fan-boot';
import { marketingSilentSignInScript } from '@liveworkspace/marketing-site/lib/silent-sign-in';
import { firstTouchBootScript } from '@liveworkspace/attribution';
import { USER_PREFERENCES_STORAGE_KEY } from '@liveplanner/telemetry-client';
import { MARKETING_DESCRIPTION, MARKETING_TITLE } from '@/lib/site-copy';
import { IntroTelemetry } from '@/components/IntroTelemetry';

// Skips a view transition into this product's other apps (viewTransitionGuardScript).
const VIEW_TRANSITION_GUARD_SCRIPT = trustedConstant(
  viewTransitionGuardScript(NON_MARKETING_SEGMENTS),
);

// What the site says of itself (docs/specs/019-marketing/marketing-site.md "SEO and metadata"), in the shared words for
// what liveplanner is.
const FACTS: SiteFacts = {
  name: SITE_NAME,
  url: SITE_URL,
  title: MARKETING_TITLE,
  description: MARKETING_DESCRIPTION,
  repo: REPO_URL,
  logo: `${SITE_URL}/liveplanner-icon-512.png`,
};

// Trusted Types before anything else (docs/specs/016-platform/trusted-types.md): the default policy and the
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
  ...siteMetadata(FACTS),
  // Favicon set: the SVG mark (app/icon.svg), a raster PNG fallback and the
  // opaque iOS tile from app/apple-icon.tsx. Shared with telemetry + the
  // editor; see BRAND_ICONS in @liveplanner/ui for why each entry is there.
  icons: BRAND_ICONS,
  other: DARK_READER_LOCK,
};

// Brand-tinted mobile chrome + light colour scheme, shared with the help
// centre and the dashboard (docs/specs/019-marketing/marketing-site.md "SEO and metadata").
export const viewport: Viewport = PUBLIC_VIEWPORT;

const JSON_LD = siteJsonLd(FACTS, { repoLast: true });

// VIEW_TRANSITION_GUARD_SCRIPT skips that transition when the link leaves for another app.
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // suppressHydrationWarning: the pre-paint script may add `dark` to <html>.
    <html lang="en-GB" suppressHydrationWarning>
      <head>
        {/* Trusted Types before anything else (docs/specs/016-platform/trusted-types.md). */}
        <script {...htmlProps(TRUSTED_TYPES_BOOT)} />
        {FIRST_TOUCH_SCRIPT ? <script {...htmlProps(FIRST_TOUCH_SCRIPT)} /> : null}
        <script {...htmlProps(SILENT_SIGN_IN_SCRIPT)} />
        <style>{VIEW_TRANSITION_OPT_IN}</style>
        <script {...htmlProps(VIEW_TRANSITION_GUARD_SCRIPT)} />
        {/* The hero fan deals a shuffled hand once script runs (components/HeroFan.tsx). */}
        <script {...htmlProps(trustedConstant(HERO_FAN_BOOT_SCRIPT))} />
      </head>
      <body className="bg-slate-50 text-slate-800 antialiased dark:bg-slate-950 dark:text-slate-200">
        {/* Appearance before first paint (docs/specs/004-interface-design/appearance.md). */}
        <script {...htmlProps(APPEARANCE_BOOT_SCRIPT)} />
        <JsonLd data={JSON_LD} />
        <PageViewBoot />
        <WebVitalsBoot />
        <IntroTelemetry>{children}</IntroTelemetry>
      </body>
    </html>
  );
}
