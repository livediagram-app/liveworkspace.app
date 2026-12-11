'use client';

// The header's Which apps switch (liveworkspace/docs/specs/004-index/one-explorer.md "Which apps", Work Tracker 1671): the
// app's own name and All Apps, each with its logo, beside the account menu, the one place on the Explorer's pages the
// scope changes. It opens on All Apps every time. Below `lg`, where the header has no room for both names, each side
// is its logo alone (its name still read out and in its hover card), so nothing moves as the page loads or narrows.
// Left out in no app (liveworkspace.app reached from no app), where there is no app to narrow to.

import { possessive } from '@liveworkspace/sites';
import { AppScopeToggle } from '@liveworkspace/ui';
import { siteOf } from '../words';
import { useExplorer } from './context';

// The every-app side's name, as the Community page's switch has it. Kept out of the help's printed-label table
// (ui-labels-in-articles): Settings' shared rows print "All apps" in their own words, which the articles quote as is.
const ALL_APPS = 'All Apps';

export function HeaderScope() {
  const { app, inApp, filter, setFilter, kind, renderAppLogo } = useExplorer();
  if (!inApp) return null;
  const name = siteOf(app).name;
  return (
    <div data-header-scope="" className="flex shrink-0 items-center">
      <AppScopeToggle
        // Not "Show": a page's own Show chips (the Gallery's) keep that name.
        label="Which apps"
        value={filter}
        onChange={setFilter}
        logoOnlyBelowLg
        app={{
          label: name,
          logo: renderAppLogo?.(app),
          description: `Only ${possessive(name)} ${kind.lowerMany}, on every page.`,
        }}
        all={{
          label: ALL_APPS,
          logo: renderAppLogo?.('all'),
          description: 'Every app’s items, on every page.',
        }}
      />
    </div>
  );
}
