// What the Brand card and the Brand Fonts card are handed (docs/specs/011-theme/brand-kit.md "The Brand card"): the
// tab being styled, the team whose kit the document offers, the one-step restyle, Undo, and how a kit's logo becomes a
// picture the document names (uploaded through the editor's image upload in a cloud document, inline offline).
import type { Tab } from '@livedocuments/document';
import type { PlacedLogo } from '@/lib/brand-kit/apply-brand-kit';
import { addImageFileForDocument } from '@/lib/upload-image';
import { dataUrlToFile } from '@liveworkspace/workbench/lib/blob-data-url';

export type BrandRestyle = (
  restyle: (tab: Tab) => Tab,
  type: 'BrandKit' | 'BrandFonts' | 'BrandLogo',
) => void;

export type BrandDoor = {
  tab: Tab;
  teamId: string | null;
  restyle: BrandRestyle;
  undo: () => void;
  // The kit's logo as the document names it, or null when it couldn't be placed.
  placeLogo: (logo: string) => Promise<PlacedLogo | null>;
};

/** The door, with the logo placed through `upload` (the editor's own by default). */
export function brandDoor({
  tab,
  teamId,
  restyle,
  undo,
  ownerId,
  documentId,
  upload = addImageFileForDocument,
}: {
  tab: Tab;
  teamId: string | null;
  restyle: BrandRestyle;
  undo: () => void;
  ownerId: string | null;
  documentId: string | null;
  upload?: typeof addImageFileForDocument;
}): BrandDoor {
  return {
    tab,
    teamId,
    restyle,
    undo,
    placeLogo: (logo) => placeBrandLogo(ownerId, documentId, logo, upload),
  };
}

/** A kit's logo as a document names it: uploaded through the editor's image upload (inline in an Offline document),
 *  or null when it can't be. */
export async function placeBrandLogo(
  ownerId: string | null,
  documentId: string | null,
  logo: string,
  upload: typeof addImageFileForDocument = addImageFileForDocument,
): Promise<PlacedLogo | null> {
  const file = dataUrlToFile(logo, 'brand-logo');
  if (!file || !ownerId) return null;
  try {
    const { image } = await upload(ownerId, documentId, file);
    return { imageId: image.id, width: image.width, height: image.height };
  } catch {
    return null;
  }
}
