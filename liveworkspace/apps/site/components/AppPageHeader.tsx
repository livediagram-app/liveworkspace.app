'use client';

// The header of a liveworkspace page shown for an app (liveworkspace/docs/specs/010-site/site.md "The Explorer", The
// header; "The Community", The header): the liveworkspace logo with the site switcher, then, for a page shown for an
// app, a slanted hairline and that app's logo, which leads back to it (on a phone, the app's logo alone). A middle slot
// (the Explorer's search box), and on the right the site header's menus where the page has them (the Explorer in no
// app), an end slot (the Explorer's Which apps switch) and the account control, as the site's own header has them: the same height, border and frosted bar. The
// Explorer and the Community page both wear it, so `liveworkspace | app` reads the same on each.
//
// On an app's own address (lib/explorer/page-app.ts) the page is the app's: the liveworkspace logo leads to
// liveworkspace.app, the app's logo to the app's home on this address, and the account control is the app's session.
// The switcher marks the app whose address this is, else liveworkspace, and each site's row leads where the page says
// (`hrefFor`: the Community's, that site's Community), else to that site's home.

import { useSyncExternalStore, type ReactNode } from 'react';
import { SiteSwitcher } from '@livediagram/ui';
import { siteOfApp, type AppName, type Site } from '@liveworkspace/sites';
import { AccountControl, type SettingsControl } from '@/components/AccountControl';
import { AppAccountControl } from '@/components/explorer/AppAccountControl';
import { pageApp, workspaceOrigin } from '@/lib/explorer/page-app';
import { Wordmark } from '@/components/Wordmark';
import { AppLogo } from '@/components/landing/AppLogo';
import { listedApps } from '@/lib/apps';

const noChange = () => () => {};

// With the menus the right holds four controls (Product, Support, the Which apps switch, the account control). Below
// 450px each drops its chevron (`data-chevron`) and keeps 4px either side, so the row fits a 320px phone inside its
// 16px edges and leaves the search square room from about 330px up. Below `lg` the account control is its avatar
// alone (`data-account-label`), as the switch is its logos, so a long name never pushes the row past the window's
// edge (Work Tracker 1786).
export const COMPACT_RIGHT =
  'gap-0.5 sm:gap-1 max-[450px]:[&_[data-chevron]]:hidden max-[450px]:[&_:has(>[data-chevron])]:px-1 max-lg:[&_[data-account-label]]:hidden';

export function AppPageHeader({
  app,
  center = null,
  menus = null,
  end = null,
  hrefFor = null,
  settings = null,
  subscribed = false,
  wide = false,
  marker,
}: {
  // The app the page is shown for, whose logo follows the hairline; null for none.
  app: AppName | null;
  // What sits in the middle (the Explorer's search box), if anything.
  center?: ReactNode;
  // The site header's Product and Support menus (HeaderMenus), first on the right: the Explorer in no app has them.
  menus?: ReactNode;
  // What stands just before the account control (the Explorer's Which apps switch, Work Tracker 1671), if anything.
  end?: ReactNode;
  // Each site's row in the switcher: this page on that site (the Community's). Null leads each to its home.
  hrefFor?: ((site: Site) => string) | null;
  // The page's own Settings panel, for whoever has settings here (null: the control's own, or none).
  settings?: SettingsControl | null;
  // Whether the page has SiteSubscription around this header (the Explorer): the account control then adds none.
  subscribed?: boolean;
  // Edge to edge, for a page that fills the window (the Explorer, Work Tracker 1568): the logo stands over its sidebar.
  // Otherwise the bar's row is the site's centred 80rem column.
  wide?: boolean;
  // Names the header for its page's styles and tests (`data-explorer-header`, `data-community-header`).
  marker: 'explorer' | 'community';
}) {
  // Null while prerendered and on liveworkspace.app.
  const host = useSyncExternalStore(noChange, pageApp, () => null);
  const listed = app ? listedApps('header').find((a) => a.id === siteOfApp(app).id) : undefined;
  return (
    <header
      {...{ [`data-${marker}-header`]: '' }}
      // With the menus there is less room: the search box keeps to its square up to `lg` (SearchField's bar).
      data-compact-search={menus ? '' : undefined}
      className="sticky top-0 z-40 h-16 shrink-0 border-b border-slate-200/70 bg-white/80 backdrop-blur dark:border-slate-800/70 dark:bg-slate-950/80"
    >
      <div
        className={`flex h-full items-center px-4 sm:gap-4 sm:px-6 ${menus ? 'gap-2' : 'gap-3'} ${wide ? 'w-full' : 'mx-auto max-w-7xl'}`}
      >
        <div className="flex min-w-0 shrink-0 items-center">
          {/* On a phone, with an app's logo beside it, only the app's shows: there is little room. */}
          <SiteSwitcher
            current={host ? siteOfApp(host).id : 'liveworkspace.app'}
            hrefFor={hrefFor}
            className={listed ? 'max-sm:hidden' : ''}
          >
            {/* A flex box, as the app's logo link is: a block one sits the wordmark on a text baseline, its
                descender gap lifting it 3px above the app's logo. */}
            <a
              href={host ? `${workspaceOrigin()}/` : '/'}
              aria-label="liveworkspace home"
              className="relative touch-target-y inline-flex items-center"
            >
              {/* With the menus the mark alone up to `md` too, so the row fits a 640px window (Work Tracker 1786). */}
              <Wordmark
                className={
                  menus ? 'max-md:[&_[data-logotype]]:hidden' : 'max-sm:[&_[data-logotype]]:hidden'
                }
              />
            </a>
          </SiteSwitcher>
          {listed ? (
            <>
              {/* The switcher's chevron (hidden until hover) holds 22px after the wordmark, so the hairline's
                  right margin is that much wider than its left: the gaps either side of it look equal. */}
              <span
                aria-hidden
                className="ml-1 mr-[26px] h-6 w-px rotate-12 bg-slate-300 max-sm:hidden dark:bg-slate-700"
              />
              <a
                href={host === app ? '/' : listed.url}
                {...{ [`data-${marker}-from`]: app }}
                aria-label={`Back to ${listed.name}`}
                className="relative touch-target-y inline-flex items-center rounded-md transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-500"
              >
                <AppLogo app={listed} size="md" />
              </a>
            </>
          ) : null}
        </div>
        {/* The middle takes only the room the row leaves. It is a container the search box measures itself against
            (SearchField's `@max-[2.25rem]/search:hidden`): narrower than its square, the square leaves the header to
            the bottom bar's Search, so it never sits over Product or the logo, whatever stands beside it (Work Tracker
            1786: fixed widths let it lie over Product at 375 to 429px once the Which apps switch joined the row). */}
        <div className="@container/search flex min-w-0 flex-1 justify-center">
          {center ? <div className="w-full max-w-md">{center}</div> : null}
        </div>
        {/* It gives way before it spills past the screen's edge, never below its controls' least widths: a long name
            on the account control truncates (Work Tracker 1786). */}
        <div className={`ml-auto flex items-center ${menus ? COMPACT_RIGHT : 'gap-2 sm:gap-3'}`}>
          {/* As the site's header sets them: its words and the gap to the account control. */}
          {menus ? <div className="text-sm font-medium">{menus}</div> : null}
          {end}
          {host ? (
            <AppAccountControl settings={settings} />
          ) : (
            <AccountControl settings={settings} subscribed={subscribed} />
          )}
        </div>
      </div>
    </header>
  );
}
