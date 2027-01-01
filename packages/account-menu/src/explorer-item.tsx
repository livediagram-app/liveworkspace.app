import {
  appOfAnyOrigin,
  appOfSite,
  EXPLORER_APPS_PARAM,
  EXPLORER_PATH,
  explorerUrl,
  workspaceOriginFor,
} from '@liveworkspace/sites';

// The account menu's Explorer item, the same everywhere anyone, signed in or a guest, opens an account menu: liveworkspace.app's
// header, the Explorer, every app's marketing pages (AccountMenu) and every editor (the workbench's AuthControls)
// (liveworkspace/docs/specs/010-site/site.md "The header", Work Tracker 1877). One label, one icon, one address.

export const EXPLORER_ITEM_LABEL = 'Explorer';
export const EXPLORER_ITEM_HINT = 'Your work in every app';

type Here = { origin: string; host: string };

// The query the liveworkspace Explorer reads the open item from (@liveworkspace/explorer ITEM_PARAM, restated so this
// package needs no Explorer).
const ITEM_PARAM = 'item';

/** Where the Explorer item goes from the page at `here`: the one Explorer, on liveworkspace.app. On liveworkspace.app
 *  itself (or an address that is no app's) its own `/explorer`; from an app, the liveworkspace Explorer opened from
 *  that app (its logo in the header), on the matching deployment's origin (staging's from a staging app). */
export function explorerHrefHere(
  // Null outside a browser (a server render).
  here: Here | null = (globalThis as { location?: Here }).location ?? null,
): string {
  return explorerAt(here, '');
}

/** The same Explorer opened on the item `id` (the place that holds it: liveworkspace/docs/specs/004-index/one-explorer.md
 *  "Opening from an open item"), as the app's own `/explorer?item=<id>` redirect would. With no id, `explorerHrefHere`. */
export function explorerItemHrefHere(
  id: string | null | undefined,
  here: Here | null = (globalThis as { location?: Here }).location ?? null,
): string {
  return explorerAt(here, id ? `${ITEM_PARAM}=${encodeURIComponent(id)}` : '');
}

/** The same Explorer from one of the app's own pages (its landing page, help or dashboard; AppAccountMenu): Which apps
 *  starts on that app (`?apps=<app>`, owner 2026-12-29, Work Tracker 2051), as the header's Explorer link does. An
 *  editor's menu keeps `explorerHrefHere`, which starts on All Apps. */
export function explorerLandingHrefHere(
  here: Here | null = (globalThis as { location?: Here }).location ?? null,
): string {
  const site = here ? appOfAnyOrigin(here.origin) : null;
  const app = site ? appOfSite(site) : null;
  return explorerAt(here, app ? `${EXPLORER_APPS_PARAM}=${app}` : '');
}

function explorerAt(here: Here | null, search: string): string {
  const site = here ? appOfAnyOrigin(here.origin) : null;
  if (!here || !site) return `${EXPLORER_PATH}${search ? `?${search}` : ''}`;
  return explorerUrl(appOfSite(site), '', search, '', workspaceOriginFor(here.host));
}

// Four tiles: the Explorer, every app's work in one place. The icon set has no such glyph.
export function ExplorerIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}
