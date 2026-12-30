'use client';
// Remove Background on a site's pictures (docs/specs/004-interface-design/site-editor.md "Right panel", Remove
// Background; docs/specs/009-elements/images.md "Remove Background"): an image's picture, a logo's, a header's logo
// and a background picture or poster. The run is @liveworkspace/workbench's (`cutOutPicture`, the one every editor
// shares); this file binds the site's parts: reading the picture (the gallery's with the person's token, an Offline
// site's in place, a link's through the api), keeping the cut-out (a new gallery picture, or an Offline site's own),
// and the swap, one undo step that remembers the original in `originalSrc` (`bgOriginalSrc` behind a section).
import {
  cutOutPicture,
  cutoutName,
} from '@liveworkspace/workbench/hooks/canvas/useRemoveBackground';
import {
  findNode,
  resolveProps,
  setPropsAt,
  updateNode,
  type Breakpoint,
  type NodeProps,
  type Site,
  type SiteSection,
} from '@livesites/design/site';
import { apiFetchImageBlob, apiFetchPictureLink } from '@/lib/api/images';
import { addImageFileForSite, ImageUploadError } from '@/lib/upload-image';
import { fitSitePicture } from './fit-site-picture';
import { parseSitePicture, sitePictureAddress } from './site-pictures';

/** Which of a node's pictures: its own (`src`) or the one behind it (`bgSrc`). */
export type PictureSlot = 'picture' | 'background';

const FIELDS: Record<
  PictureSlot,
  { src: 'src' | 'bgSrc'; original: 'originalSrc' | 'bgOriginalSrc' }
> = {
  picture: { src: 'src', original: 'originalSrc' },
  background: { src: 'bgSrc', original: 'bgOriginalSrc' },
};

/** Where a picture is: the node, which of its pictures, at which breakpoint. */
export type PictureAt = { sectionId: string; nodeId: string; slot: PictureSlot; bp: Breakpoint };

/** The run's key in the shared store, so the card finds its own run again after it is shown anew. */
export function cutoutKey(at: Pick<PictureAt, 'nodeId' | 'slot' | 'bp'>): string {
  return `site:${at.nodeId}:${at.slot}:${at.bp}`;
}

/** Whether a picture address can be cut out: one of the editor's own, an Offline site's, or an https link. Built-in
 *  art and marks have no address and never offer it. */
export function cutsOut(src: string | undefined): src is string {
  if (!src) return false;
  return !!parseSitePicture(src) || /^data:image\//i.test(src) || /^https:\/\//i.test(src);
}

function editRootOf(site: Site, section: SiteSection) {
  if (section.componentId) {
    const c = site.components?.find((x) => x.id === section.componentId);
    if (c) return c.root;
  }
  return section.root;
}

/** The node's props at `at.bp` in `site`, or null when it is gone. */
function propsAt(site: Site, at: PictureAt): NodeProps | null {
  const section = site.sections.find((s) => s.id === at.sectionId);
  const node = section ? findNode(editRootOf(site, section), at.nodeId) : undefined;
  return node ? resolveProps(node, at.bp) : null;
}

/** Whether the site still shows `from` there, not yet cut out. */
export function stillShows(site: Site, at: PictureAt, from: string): boolean {
  const p = propsAt(site, at);
  const f = FIELDS[at.slot];
  return !!p && p[f.src] === from && !p[f.original];
}

/** The site with the cut-out in place of `from`, remembering it; the same site when `from` is no longer shown. */
export function placeCutout(site: Site, at: PictureAt, from: string, cutout: string): Site {
  if (!stillShows(site, at, from)) return site;
  const f = FIELDS[at.slot];
  return updateNode(site, at.sectionId, at.nodeId, (n) =>
    setPropsAt(n, at.bp, { [f.src]: cutout, [f.original]: from }),
  );
}

/** The site with the original picture back (Restore Background); the same site when there is none. */
export function restorePicture(site: Site, at: PictureAt): Site {
  const p = propsAt(site, at);
  const f = FIELDS[at.slot];
  const original = p?.[f.original];
  if (!original) return site;
  return updateNode(site, at.sectionId, at.nodeId, (n) =>
    setPropsAt(n, at.bp, { [f.src]: original, [f.original]: undefined }),
  );
}

/** A site picture's bytes, read with the person's access. */
export async function readSitePicture(ownerId: string, src: string): Promise<Blob | null> {
  if (src.startsWith('data:')) return (await fetch(src)).blob();
  const own = parseSitePicture(src);
  if (own) return apiFetchImageBlob(ownerId, own.imageId, { siteId: own.siteId ?? undefined });
  return apiFetchPictureLink(ownerId, src);
}

const OFFLINE_TOO_LARGE =
  'That cut-out is too large to keep in an Offline site. Try a smaller picture.';

/** Removes the background of the picture at `at`: the shared run, shown on the card (`inline`). */
export function removeSiteBackground(opts: {
  at: PictureAt;
  src: string;
  alt: string | undefined;
  ownerId: string;
  siteId: string;
  /** The site as it is now (the run checks it once the cut-out is ready). */
  site: () => Site | null;
  commit: (fn: (site: Site) => Site) => void;
}): Promise<boolean> {
  const { at, src, ownerId, siteId } = opts;
  let address = '';
  return cutOutPicture({
    key: cutoutKey(at),
    inline: true,
    read: () => readSitePicture(ownerId, src),
    name: cutoutName(opts.alt),
    upload: async (file) => {
      const { image } = await addImageFileForSite(ownerId, siteId, file);
      if (image.id.startsWith('data:')) {
        const kept = await fitSitePicture(image.id, { alpha: true });
        if (!kept) throw new ImageUploadError(OFFLINE_TOO_LARGE);
        address = kept;
      } else address = sitePictureAddress(image.id, siteId);
      return { id: image.id, width: image.width, height: image.height };
    },
    uploadErrorMessage: (e) => (e instanceof ImageUploadError ? e.message : null),
    stillShown: () => {
      const site = opts.site();
      return !!site && stillShows(site, at, src);
    },
    place: () => opts.commit((s) => placeCutout(s, at, src, address)),
  });
}
