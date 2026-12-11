// What AI drafts on a tab wearing a brand kit (docs/specs/011-theme/brand-kit.md "AI page building", Work Tracker
// 1662): Describe a Page's page and Describe a Document's pages in the kit the tab wears, among those the document
// offers this person. The kit and its placed logos are found before the edit (draftBrand, async: the read and the
// upload), then put on the draft by a pure transform (withDraftBranded) that the edit and its rebuild on a peer's
// newer tab both run, so every peer sees the same pages.
import type { Tab } from '@livedocuments/document';
import { brandLogoFor, type BrandKit } from '@liveworkspace/settings/brand-kit';
import {
  brandLogoSide,
  withBrandFacesOn,
  withBrandKitApplied,
  type PlacedLogo,
} from './apply-brand-kit';
import { offeredKits } from './offered-kits';
import { wornKit } from './template-brand';

/** The kit a draft lands in, and (for a deck's title slide) its logos as the document names them, by page side. */
export type DraftBrand = {
  kit: BrandKit;
  logos?: { light: PlacedLogo | null; dark: PlacedLogo | null };
};

/**
 * The kit the tab wears, for a draft about to land on it: null on a tab wearing none, or one this person can't read.
 * With `titleSlide` (a deck built on its blank tab) the kit's light-pages and dark-pages logos are placed through
 * `placeLogo`, once when they are the same picture, so the built title slide can take its side's.
 */
export async function draftBrand({
  tab,
  teamId,
  titleSlide = false,
  placeLogo,
  read = offeredKits,
}: {
  tab: Pick<Tab, 'theme'>;
  teamId: string | null;
  titleSlide?: boolean;
  placeLogo?: (logo: string) => Promise<PlacedLogo | null>;
  read?: typeof offeredKits;
}): Promise<DraftBrand | null> {
  const kit = await wornKit(tab.theme, teamId, read);
  if (!kit) return null;
  if (!titleSlide || !placeLogo) return { kit };
  const light = brandLogoFor(kit, false);
  const dark = brandLogoFor(kit, true);
  const placedLight = light ? await placeLogo(light) : null;
  const placedDark = !dark ? null : dark === light ? placedLight : await placeLogo(dark);
  return { kit, logos: { light: placedLight, dark: placedDark } };
}

/**
 * The drafted tab `made` (built on `before`) in the kit: a build that took a blank tab's place and dressed it in the
 * outline's Look (`restyled`) has the whole kit applied over it, the title slide's logo of its side; any other draft
 * has the kit's faces on what it made (its new elements and `flow`, its new article). As made with no kit.
 */
export function withDraftBranded(
  before: Tab,
  made: Tab,
  brand: DraftBrand | null | undefined,
  opts: { flow?: string | null | undefined; restyled?: boolean } = {},
): Tab {
  if (!brand) return made;
  const { kit, logos } = brand;
  if (opts.restyled) {
    // A logo that couldn't be placed leaves the slide without one, as Apply's does.
    const logo = logos?.[brandLogoSide(made)] ?? undefined;
    return withBrandKitApplied(made, kit, { logo });
  }
  const had = new Set(before.elements.map((el) => el.id));
  const ids = new Set(made.elements.filter((el) => !had.has(el.id)).map((el) => el.id));
  return withBrandFacesOn(made, kit, ids, opts.flow ? [opts.flow] : []);
}
