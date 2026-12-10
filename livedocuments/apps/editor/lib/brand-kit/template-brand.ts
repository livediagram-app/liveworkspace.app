// A template picked on a tab that wears a brand kit (docs/specs/011-theme/brand-kit.md "New documents in a team start
// branded"): a team document started branded opens on a blank tab already wearing the kit, and the template a person
// then picks on its Start screen lands in the kit too, its fonts set and a deck's title slide given the logo, rather
// than in the template's own dress.
import { isKitThemeId, type Tab } from '@livedocuments/document';
import { brandLogoFor, type BrandKit } from '@liveworkspace/settings/brand-kit';
import {
  brandKitThemeId,
  brandLogoSide,
  hasTitleSlide,
  withBrandKitApplied,
  type PlacedLogo,
} from './apply-brand-kit';
import { offeredKits } from './offered-kits';

/** The kit a tab on theme `themeId` wears, among those the document offers; null on any other theme. */
export async function wornKit(
  themeId: string | undefined,
  teamId: string | null,
  read = offeredKits,
): Promise<BrandKit | null> {
  if (!isKitThemeId(themeId)) return null;
  const kits = await read(teamId).catch(() => []);
  return kits.find((k) => brandKitThemeId(k.kit) === themeId)?.kit ?? null;
}

/** The logo a tab dressed like `probe` would carry: its title slide's side of the kit's logos, or null with no deck. */
export function templateLogo(kit: BrandKit, probe: Tab): string | null {
  return hasTitleSlide(probe) ? brandLogoFor(kit, brandLogoSide(probe) === 'dark') : null;
}

/** The tabs with those in `ids` wearing the kit again, the logo placed on a deck's title slide (undefined: none). */
export function withTemplateBranded(
  tabs: readonly Tab[],
  ids: readonly string[],
  kit: BrandKit,
  logo: PlacedLogo | null | undefined,
): Tab[] {
  return tabs.map((t) => (ids.includes(t.id) ? withBrandKitApplied(t, kit, { logo }) : t));
}
