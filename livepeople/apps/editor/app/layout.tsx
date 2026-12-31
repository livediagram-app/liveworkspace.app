import { ConsentNotice } from '@liveworkspace/ui/consent';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { AuthProvider } from '@/components/providers/AuthProvider';
import { ErrorTelemetryBoot } from '@/components/providers/ErrorTelemetryBoot';
import { PageViewBoot } from '@/components/providers/PageViewBoot';
import { TimingTelemetryBoot } from '@/components/providers/TimingTelemetryBoot';
import { StaleBuildBoot } from '@liveworkspace/workbench/components/providers/StaleBuildBoot';
import { OfflinePointerBoot } from '@liveworkspace/workbench/components/providers/OfflinePointerBoot';
import { KeyboardAvoidanceBoot } from '@liveworkspace/workbench/components/providers/KeyboardAvoidanceBoot';
import { ConfirmProvider } from '@liveworkspace/workbench/hooks/ui/useConfirm';
import { ToastProvider } from '@/hooks/ui/useToast';
import { BRAND_OG_IMAGE, BRAND_TWITTER_IMAGE } from '@livepeople/ui/seo';
import { BRAND_ICONS, DARK_READER_LOCK, SITE_NAME } from '@livepeople/ui/site';
import { APPEARANCE_BOOT_SCRIPT } from '@livepeople/ui/appearance';
import { htmlProps, trustedTypesBootScript } from '@liveworkspace/trusted-types';
import { RANDOM_UUID_BOOT_SCRIPT } from '@liveworkspace/ui';
import {
  REDUCE_MOTION_BOOT_SCRIPT,
  FIRST_TOUCH_BOOT_SCRIPT,
  SILENT_SIGN_IN_BOOT_SCRIPT,
} from './pre-hydration-scripts';
import { EDITOR_BUILD_ID } from '@liveworkspace/workbench/lib/server-release';
import { STALE_HTML_GUARD_ATTRIBUTES, STALE_HTML_GUARD_SCRIPT } from '@/lib/stale-html-guard';
import './globals.css';

const TRUSTED_TYPES_BOOT = trustedTypesBootScript('/live');

const TITLE = 'livepeople';
const DESCRIPTION =
  'Catchups, performance and reviews for the people you look after, on one timeline.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  // Link previews: every editor address previews with the brand
  // card rather than an empty box, and the live worker (src/share-page.ts) rewrites these same tags to name the
  // design on a share link's page, so they must stay declared here.
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    title: TITLE,
    description: DESCRIPTION,
    images: [BRAND_OG_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
    images: [BRAND_TWITTER_IMAGE],
  },
  // PWA install affordances. The editor is what users add to their home
  // screen, but only its app/icon.svg favicon was linked, so an installed
  // editor PWA showed no icon. livepeople.app is one origin (the router
  // stitches the apps by path), and the marketing worker already serves the
  // origin's web manifest at /manifest.webmanifest and the opaque iOS tile at
  // /apple-icon (both carrying the brand icon, see docs/specs/019-marketing/marketing-site.md). Reference those
  // absolute paths so installing from the editor picks up the same icon + name
  // on Android (manifest) and iOS (apple-touch-icon). They are literal hrefs,
  // so Next leaves them un-prefixed by the `/live` assetPrefix and the router
  // resolves them to the marketing worker.
  manifest: '/manifest.webmanifest',
  // Favicon set: the SVG mark (app/icon.svg, served by the live worker
  // via the router's LIVE_ROOT_ASSETS) plus the PNG fallback + apple tile
  // the marketing worker serves, all literal origin-root hrefs (same
  // pattern as the manifest above). Shared as BRAND_ICONS.
  icons: BRAND_ICONS,
  robots: {
    index: false,
    follow: false,
  },
  other: DARK_READER_LOCK,
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

//
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // suppressHydrationWarning: the pre-paint inline scripts below add the
    // `dark` / `reduce-motion` classes to <html> from localStorage before
    // React hydrates, so the client's <html> className intentionally
    // differs from the static-export HTML. Scoped to this one element (it
    // doesn't cascade to children), so real mismatches elsewhere still warn.
    // overscroll-none on the root: the editor never pulls to refresh, so a drag beside a toolbar or off the canvas
    // never reloads it.
    // This app's layout only: the marketing site and the help centre keep the browser's own.
    <html lang="en-GB" className="overscroll-none" suppressHydrationWarning>
      <head>
        {/* Trusted Types before anything else. */}
        <script {...htmlProps(TRUSTED_TYPES_BOOT)} />
        {FIRST_TOUCH_BOOT_SCRIPT ? <script {...htmlProps(FIRST_TOUCH_BOOT_SCRIPT)} /> : null}
        <script {...htmlProps(SILENT_SIGN_IN_BOOT_SCRIPT)} />
        {/* Ids work outside a secure context too, before any app code. */}
        <script {...htmlProps(RANDOM_UUID_BOOT_SCRIPT)} />
        <script {...STALE_HTML_GUARD_ATTRIBUTES} {...htmlProps(STALE_HTML_GUARD_SCRIPT)} />
        {EDITOR_BUILD_ID ? <meta name="livepeople-build" content={EDITOR_BUILD_ID} /> : null}
      </head>
      <body className="overscroll-none bg-page text-ink antialiased">
        {/* Before first paint, so no route flashes light. */}
        <script {...htmlProps(APPEARANCE_BOOT_SCRIPT)} />
        <script {...htmlProps(REDUCE_MOTION_BOOT_SCRIPT)} />
        <ErrorTelemetryBoot />
        <StaleBuildBoot />
        <OfflinePointerBoot app="livepeople" />
        <PageViewBoot />
        <TimingTelemetryBoot />
        <KeyboardAvoidanceBoot />
        <ConsentNotice placement="editor" />
        {/* Toasts outside auth: the account-unreachable notice AuthProvider raises is a toast. */}
        <ToastProvider>
          <AuthProvider>
            <ConfirmProvider>{children}</ConfirmProvider>
          </AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
