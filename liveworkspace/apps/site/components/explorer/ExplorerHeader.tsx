'use client';

// The Explorer's header on liveworkspace.app (liveworkspace/docs/specs/010-site/site.md "The Explorer"): the shared
// `liveworkspace | app` header (AppPageHeader.tsx), with the search box in the middle (on Home the hero holds it
// instead) and, opened for an app, the Which apps switch beside the account menu (Work Tracker 1671). In no app the site header's Product and Support menus stand on its right too (HeaderMenus, the same
// component, its open menu still lazy). Search, Settings and Appearance are on the bottom bar (ExplorerBottomBar.tsx).
// Either way the account menu's Settings opens the Explorer's own Settings panel in place (`settings`).
//
// The logo's site switcher keeps the person on the Explorer: each site's row opens that site's Explorer at the same
// view (liveworkspace/docs/specs/010-site/site-switcher.md "On an Explorer page"), worked out from this page's address.

import { useMemo, type ReactNode } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { explorerSwitchHref, type AppName } from '@liveworkspace/sites';
import type { SettingsControl } from '@/components/AccountControl';
import { AppPageHeader } from '@/components/AppPageHeader';
import { lazyPanel } from '@liveworkspace/ui/lazy-panel';
import { pageApp } from '@/lib/explorer/page-app';

// The site header's Product and Support menus (HeaderMenus, the same component): in a chunk of their own here, as the
// Explorer's first load has no room for them (liveworkspace/docs/specs/010-site/blueprints/site.md "Performance and
// limits"). Fetched as this module loads on liveworkspace.app's own address, where they may show, so they are in by
// the time the header draws; on an app's address they never show, and nothing is fetched. A failed fetch draws none.
const HeaderMenus = lazyPanel<object>('explorer-header-menus', () =>
  import('@/components/HeaderMenus').then((m) => m.HeaderMenus),
);
if (typeof window !== 'undefined' && !pageApp()) void HeaderMenus.preload();

export function ExplorerHeader({
  app,
  search,
  scope = null,
  settings = null,
}: {
  app: AppName | null;
  search: ReactNode;
  // This app's items or every app's (@liveworkspace/explorer's HeaderScope), beside the account control; none in no app.
  scope?: ReactNode;
  // The Explorer's Settings panel, for whoever has settings here (null: a guest on liveworkspace.app has none).
  settings?: SettingsControl | null;
}) {
  // Each site's row: its Explorer at this view, recomputed only when the view moves.
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const hrefFor = useMemo(() => explorerSwitchHref(pathname, query), [pathname, query]);
  // One Explorer, on liveworkspace.app (one-explorer.md "One Explorer, on liveworkspace.app", owner 2026-12-12): its
  // header is liveworkspace's alone, with no second app logo, whichever app the person came from; the apps shown are
  // the Which apps picker's to say. Offline's page, still on an app's address, keeps that app's logo.
  const shownApp = pageApp() ? app : null;
  return (
    <AppPageHeader
      app={shownApp}
      center={search}
      // liveworkspace's own Product and Support menus, as its other pages' header has them, except on an app's address.
      menus={shownApp ? null : <HeaderMenus />}
      end={scope}
      hrefFor={hrefFor}
      settings={settings}
      // ExplorerShell has SiteSubscription around the whole page.
      subscribed
      // The Explorer fills the window, so its header does too.
      wide
      marker="explorer"
    />
  );
}
