'use client';

// The header's Which apps picker (liveworkspace/docs/specs/004-index/one-explorer.md "Which apps", owner 2026-12-12):
// one button beside the account menu showing the chosen apps' logos (liveworkspace's for All Apps), which opens a
// list of the apps by category to tick, several at once, with All Apps at the top. Exactly one category's apps chosen, it
// shows that category's name. The one place on the Explorer's pages the
// scope changes; the choice rides in the address (`?apps=`). Below `lg` the button is the logos alone.

import { lazy, Suspense, useState } from 'react';
import type { App } from '@liveworkspace/index-client';
import { APP_SITES, type AppSite } from '@liveworkspace/sites';
import { siteOf } from '../words';
import { useExplorer } from './context';
import { LOGO_BOX } from '../ui/classes';
import { appOf, categoryOf, scopeOf } from './scope-choice';

const ALL_APPS = 'All Apps';

// In a crowded host header on a phone (`data-compact-search`, below 450px) the first chosen app's logo alone, so the
// switch keeps to the room the row has (Work Tracker 1786); its name says how many are chosen. Wider, up to three and
// a count past them.
const WIDE_ONLY = 'flex [[data-compact-search]_&]:max-[450px]:hidden';

const nameOf = (sites: readonly AppSite[], app: App) =>
  (sites.find((site) => appOf(site) === app) ?? siteOf(app)).name;

const HeaderScopePanel = lazy(() =>
  import('./HeaderScopePanel').then((m) => ({ default: m.HeaderScopePanel })),
);

export function HeaderScope({
  sites = APP_SITES,
}: {
  // The apps it offers; only a test hands in others.
  sites?: readonly AppSite[];
}) {
  const { apps, setApps: setAppsNow, renderAppLogo, onWorkspace } = useExplorer();
  // Each choice reported by its shape (one, several, all), never which apps.
  const setApps = (next: readonly App[] | null) => {
    onWorkspace?.(next === null ? 'Apps.All' : next.length === 1 ? 'Apps.One' : 'Apps.Several');
    setAppsNow(next);
  };
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const chosen = apps ?? [];
  const label =
    chosen.length === 0
      ? ALL_APPS
      : (categoryOf(sites, chosen)?.name ??
        (chosen.length === 1 ? nameOf(sites, chosen[0]!) : `${chosen.length} Apps`));
  const shown = chosen.length === 0 ? (['all'] as const) : chosen.slice(0, 3);
  const logoIcons = shown.map((a, i) => {
    const logoIcon = renderAppLogo?.(a);
    return (
      <span
        key={a}
        className={`${i === 0 ? 'flex' : WIDE_ONLY} size-6 items-center justify-center rounded-full bg-white ring-2 ring-white dark:bg-slate-900 dark:ring-slate-900 ${LOGO_BOX}`}
      >
        {logoIcon}
      </span>
    );
  });
  return (
    <div data-header-scope="" className="flex shrink-0 items-center">
      <button
        ref={setAnchor}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Which apps: ${label}`}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-white pr-3 pl-1.5 text-[13px] font-semibold text-slate-800 transition duration-micro hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
      >
        <span className="flex items-center [&>*+*]:-ml-1.5" aria-hidden>
          {logoIcons}
          {chosen.length > 3 ? (
            <span
              className={`${WIDE_ONLY} size-6 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600 ring-2 ring-white dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-900`}
            >
              <span className="text-optical-centre">+{chosen.length - 3}</span>
            </span>
          ) : null}
        </span>
        <span className="text-optical-centre hidden lg:inline">{label}</span>
        {/* `data-chevron`: a crowded host header (liveworkspace.app's, with its menus) hides it on a phone. */}
        <svg
          viewBox="0 0 12 12"
          data-chevron=""
          className="size-3 text-slate-400"
          aria-hidden
          fill="none"
        >
          <path d="m3 4.5 3 3 3-3" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" />
        </svg>
      </button>
      {/* The panel loads on first open, so the Explorer's first load carries no popover or sheet (site.md
          "Performance and limits"). */}
      {open ? (
        <Suspense fallback={null}>
          <HeaderScopePanel
            open={open}
            onClose={() => setOpen(false)}
            anchor={anchor}
            chosen={chosen}
            sites={sites}
            onChoose={(next) => setApps(scopeOf(sites, next))}
          />
        </Suspense>
      ) : null}
    </div>
  );
}
