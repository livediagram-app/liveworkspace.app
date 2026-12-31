// Site Pictures in words, and which pictures it offers (docs/specs/040-publishing/publishing.md "Site Pictures"). Pure.
import {
  HOME_ROUTE,
  drawnPictures,
  pagesWithOwnPicture,
  type Site,
  type SitePictureKind,
} from '@livesites/design/site';
import type { ImageSummary } from '@livesites/api-schema';
import type { PublishStatus } from '@livesites/api-schema/publish';
import { siteNameOf } from '@livesites/site-build';

export type SitePictureChoice = { src: string; name: string };

/** How many of the site's pictures a window shows before All. */
export const OFFERED = 3;

/** The site's pictures, each named: by its alt text, else what it is. The logo leads for a favicon, and comes last for a
 *  shared link's wide picture. */
export function sitePictureChoices(site: Site, kind: SitePictureKind): SitePictureChoice[] {
  const drawn = drawnPictures(site);
  const logos = drawn.filter((p) => p.logo);
  const rest = drawn.filter((p) => !p.logo);
  return (kind === 'favicon' ? [...logos, ...rest] : [...rest, ...logos]).map((p, i) => ({
    src: p.src,
    name: p.name ?? (p.logo ? 'Your Logo' : `Picture ${i + 1}`),
  }));
}

/** The ones a window shows: the first few, the chosen one always among them. */
export function offeredPictures(
  choices: readonly SitePictureChoice[],
  chosen: string | undefined,
): SitePictureChoice[] {
  const at = choices.findIndex((c) => c.src === chosen);
  if (at < OFFERED) return choices.slice(0, OFFERED);
  return [...choices.slice(0, OFFERED - 1), choices[at]!];
}

const nameOf = (site: Site, kind: SitePictureKind, src: string) =>
  sitePictureChoices(site, kind).find((c) => c.src === src)?.name ?? 'Uploaded';

export function faviconWords(site: Site): string {
  const { favicon } = site.settings;
  return favicon ? nameOf(site, 'favicon', favicon) : 'Automatic, the site’s initial';
}

export function socialPictureWords(site: Site): string {
  const own = pagesWithOwnPicture(site);
  if (own.length === 1) return `${own[0]!.title.trim() || 'Untitled'} has its own`;
  if (own.length > 1) return `${own.length} pages have their own`;
  const { socialImage } = site.settings;
  return socialImage ? nameOf(site, 'social', socialImage) : 'None, links show words only';
}

/** How many pages use the site's, under the pages with their own. */
export function otherPagesWords(site: Site): string {
  const own = pagesWithOwnPicture(site).length;
  const rest = site.pages.length - own;
  if (own === 0) return 'Every page uses the site’s. Set one of its own in a page’s Page Settings.';
  if (rest === 0) return 'Every page has its own.';
  return rest === 1
    ? 'The other page uses the site’s. Set one in its Page Settings.'
    : `The other ${rest} pages use the site’s. Set one in its Page Settings.`;
}

/** The home page as its shared link's card reads: the domain, the title and the description. */
export function sharedCardWords(
  site: Site,
  status: Pick<PublishStatus, 'domain' | 'freeAddressBase'>,
): { domain: string; title: string; description: string } {
  const home = site.pages.find((p) => p.route === HOME_ROUTE);
  const host =
    status.domain?.state === 'live'
      ? status.domain.hostname
      : new URL(status.freeAddressBase).hostname;
  return {
    domain: host.replace(/^www\./, ''),
    title: siteNameOf(site),
    description: home?.seo?.description ?? site.settings.description ?? '',
  };
}

/** The gallery with a picture uploaded just now, so its name and size and All's count need no second read. */
export function withUploaded(
  gallery: ImageSummary[] | null,
  uploaded: ImageSummary | undefined,
): ImageSummary[] | null {
  if (!gallery || !uploaded || gallery.some((g) => g.id === uploaded.id)) return gallery;
  return [uploaded, ...gallery];
}

/** "24 KB", "1.8 MB". */
export function fileSizeWords(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
