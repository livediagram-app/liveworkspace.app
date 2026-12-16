import {
  appOfAnyOrigin,
  appOfSite,
  EXPLORER_PATH,
  explorerUrl,
  workspaceOriginFor,
} from '@liveworkspace/sites';

// The account menu's Explorer item, the same everywhere a signed-in person opens an account menu: liveworkspace.app's
// header, the Explorer, every app's marketing pages (AccountMenu) and every editor (the workbench's AuthControls)
// (liveworkspace/docs/specs/010-site/site.md "The header", Work Tracker 1877). One label, one icon, one address.

export const EXPLORER_ITEM_LABEL = 'Explorer';
export const EXPLORER_ITEM_HINT = 'Your work in every app';

type Here = { origin: string; host: string };

/** Where the Explorer item goes from the page at `here`: the one Explorer, on liveworkspace.app. On liveworkspace.app
 *  itself (or an address that is no app's) its own `/explorer`; from an app, the liveworkspace Explorer opened from
 *  that app (its logo in the header), on the matching deployment's origin (staging's from a staging app). */
export function explorerHrefHere(
  // Null outside a browser (a server render).
  here: Here | null = (globalThis as { location?: Here }).location ?? null,
): string {
  if (!here) return EXPLORER_PATH;
  const site = appOfAnyOrigin(here.origin);
  if (!site) return EXPLORER_PATH;
  return explorerUrl(appOfSite(site), '', '', '', workspaceOriginFor(here.host));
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
