// The site's favicon and social pictures (docs/specs/040-publishing/publishing.md "Site Pictures"): the size and shape
// each needs, the edits that set them, and the pictures the site draws, offered for either. The editor, the build and
// an agent's changes all read these. Pure.
import { updatePage } from './edit';
import { sectionRoot, walkNodes } from './tree';
import { SITE_HEADER, type Site, type SitePage } from './types';

export type SitePictureKind = 'favicon' | 'social';
export type PictureSize = { width: number; height: number };

/** What each is shown at: its shape (width over height), and the least size that is not
 *  blurred. The host cuts each to the size it is sent out at (hosting.md "Pictures"). */
export const PICTURE_NEEDS: Readonly<
  Record<SitePictureKind, { aspect: number; min: PictureSize }>
> = {
  favicon: {
    aspect: 1,
    min: { width: 180, height: 180 },
  },
  social: {
    aspect: 1200 / 630,
    min: { width: 600, height: 315 },
  },
};

/** How far off its shape a picture may be before a crop is offered (blueprint DEFAULTS P15). */
const SHAPE_TOLERANCE = 0.02;

export function pictureTooSmall(kind: SitePictureKind, size: PictureSize): boolean {
  const { min } = PICTURE_NEEDS[kind];
  return size.width < min.width || size.height < min.height;
}

/** Whether a picture is the shape it is shown in, near enough to need no crop. */
export function pictureFits(kind: SitePictureKind, size: PictureSize): boolean {
  if (!(size.width > 0) || !(size.height > 0)) return false;
  const off = size.width / size.height / PICTURE_NEEDS[kind].aspect;
  return Math.abs(off - 1) <= SHAPE_TOLERANCE;
}

function withSetting(site: Site, key: 'favicon' | 'socialImage', src: string | null): Site {
  if ((site.settings[key] ?? null) === (src || null)) return site;
  const { [key]: _old, ...rest } = site.settings;
  return { ...site, settings: src ? { ...rest, [key]: src } : rest };
}

/** The favicon set to a picture address, or back to the automatic one (null). */
export const setFavicon = (site: Site, src: string | null): Site =>
  withSetting(site, 'favicon', src);

/** The site's social picture set, or none (null). */
export const setSocialPicture = (site: Site, src: string | null): Site =>
  withSetting(site, 'socialImage', src);

/** A page's own social picture set, or back to the site's (null). */
export function setPageSocialPicture(site: Site, pageId: string, src: string | null): Site {
  const page = site.pages.find((p) => p.id === pageId);
  if (!page || (page.seo?.image ?? null) === (src || null)) return site;
  const { image: _old, ...rest } = page.seo ?? {};
  return updatePage(site, pageId, { seo: src ? { ...rest, image: src } : rest });
}

/** The pages shared with a picture of their own, in the site's order. */
export const pagesWithOwnPicture = (site: Pick<Site, 'pages'>): SitePage[] =>
  site.pages.filter((p) => !!p.seo?.image);

export type DrawnPicture = {
  src: string;
  /** Its alt text, when it has any. */
  name: string | null;
  /** The header's logo. */
  logo: boolean;
};

/** The pictures the site's sections draw, each once, in the order met. One kept inside an Offline site (`data:`) has no
 *  address to share, so it is left out. */
export function drawnPictures(site: Site): DrawnPicture[] {
  const out = new Map<string, DrawnPicture>();
  const add = (src: string | undefined, name: string | undefined, logo: boolean) => {
    if (!src || src.startsWith('data:')) return;
    const words = name?.trim() || null;
    const known = out.get(src);
    if (!known) out.set(src, { src, name: words, logo });
    else {
      known.name ??= words;
      known.logo ||= logo;
    }
  };
  for (const section of site.sections) {
    const header = section.pageId === SITE_HEADER;
    for (const node of walkNodes(sectionRoot(site, section))) {
      add(node.props.bgSrc, undefined, false);
      if (node.type === 'image') add(node.props.src, node.props.alt, header);
      if (node.type === 'link') add(node.props.src, undefined, header);
    }
  }
  return [...out.values()];
}
