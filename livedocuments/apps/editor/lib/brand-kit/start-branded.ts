// A new team document starting branded (docs/specs/011-theme/brand-kit.md "New documents in a team start branded"):
// when the team's kit has Start New Team Documents Branded on, every tab the document starts with wears the kit before
// it is first saved, so it opens branded and nothing needs undoing. The kit is asked for once, for at most a moment:
// a slow or failed read makes the document as it would have been.
import type { Tab } from '@livedocuments/document';
import { brandLogoFor, type BrandKit } from '@liveworkspace/settings/brand-kit';
import {
  brandLogoSide,
  hasTitleSlide,
  withBrandKitApplied,
  type PlacedLogo,
} from './apply-brand-kit';
import { offeredKits } from './offered-kits';

/** How long the create waits for the team's kit. */
export const START_BRANDED_WAIT_MS = 2500;

/** The team's kit, when it starts new documents branded; null otherwise, or once `wait` has passed. */
export async function startBrandedKit(
  teamId: string | null | undefined,
  wait = START_BRANDED_WAIT_MS,
  read = offeredKits,
): Promise<BrandKit | null> {
  if (!teamId) return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), wait);
  });
  try {
    const kits = await Promise.race([read(teamId).catch(() => []), late]);
    const team = kits?.find((k) => k.owner === 'team')?.kit;
    return team?.startBranded ? team : null;
  } finally {
    clearTimeout(timer);
  }
}

/** The tabs wearing `kit`, the title slides' logo placed once through `placeLogo` (none when it can't be). */
export async function brandedTabs(
  tabs: readonly Tab[],
  kit: BrandKit,
  placeLogo: (logo: string) => Promise<PlacedLogo | null>,
): Promise<Tab[]> {
  const placed = new Map<string, PlacedLogo | null>();
  const out: Tab[] = [];
  for (const tab of tabs) {
    const logo = hasTitleSlide(tab) ? brandLogoFor(kit, brandLogoSide(tab) === 'dark') : null;
    if (logo && !placed.has(logo)) placed.set(logo, await placeLogo(logo));
    out.push(withBrandKitApplied(tab, kit, { logo: logo ? (placed.get(logo) ?? null) : null }));
  }
  return out;
}
