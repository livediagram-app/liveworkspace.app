// The images a review's pictures show (docs/specs/027-repositories/repository-link.md "Pull request review",
// "Pictures" and "Placeholders"): the bytes a sync saved beside a mirror file, read from git at the picture's own
// commit, else at the other one (an image's bytes never change under its id), as data URLs the renderer inlines; and
// why each image without them is a placeholder.

import { embedTabImages } from '@livediagram/api-schema';
import type { Tab } from '@livediagram/document';
import type { CliIo } from '../io';
import type { ImageSkip } from '../sync/pull-file';
import { REVIEW_IMAGE_PIXELS, SYNC_IMAGE_MAX_BYTES } from './constants';
import { imagesDirOf } from './mirror-paths';
import type { ReviewFile } from './review-diff';
import { blobAt, blobSizeAt } from './review-git';
import { recordedImage } from './sync-images';

export type PlaceholderReason = ImageSkip | 'unsaved' | 'uncommitted' | 'past-budget';

// Image id to what its element calls it and why it is a placeholder.
export type Placeholders = ReadonlyMap<string, { name: string; why: PlaceholderReason }>;

export type TabImages = {
  // Image id to data URL.
  hrefs: ReadonlyMap<string, string>;
  placeholders: Placeholders;
};

// A mirror file as one commit holds it; null when that commit has none.
export type CommittedFile = { commit: string; at: ReviewFile | null };

// `own` is the picture's side, `other` the one it is compared with.
export async function reviewImages(
  io: CliIo,
  tab: Tab,
  own: CommittedFile,
  other: CommittedFile,
): Promise<TabImages> {
  const reasons = new Map<string, PlaceholderReason>();
  const load = async (id: string) => {
    let why: PlaceholderReason = 'unsaved';
    for (const { at } of [other, own]) {
      const { file, skipped } = recordedImage(at?.file.livediagramSync.images, id);
      if (file !== null) why = 'uncommitted';
      else if (skipped !== null) why = skipped;
    }
    for (const { commit, at } of [own, other]) {
      const { file } = recordedImage(at?.file.livediagramSync.images, id);
      if (!at || file === null) continue;
      const path = `${imagesDirOf(at.path)}/${file}`;
      const size = await blobSizeAt(io, commit, path);
      if (size === null) continue;
      if (size > SYNC_IMAGE_MAX_BYTES) {
        why = 'too-large';
        continue;
      }
      const bytes = await blobAt(io, commit, path);
      if (bytes === null) continue;
      // Replaced below when the bytes are drawn: what is left is no image the renderer can read.
      reasons.set(id, 'unsupported');
      return { bytes, contentType: null };
    }
    reasons.set(id, why);
    return null;
  };
  const hrefs = await embedTabImages(tab, load, {
    totalBudgetPixels: REVIEW_IMAGE_PIXELS,
    onOverLimit: (id) => void reasons.set(id, 'past-budget'),
  });
  const placeholders = new Map<string, { name: string; why: PlaceholderReason }>();
  for (const el of tab.elements) {
    if (el.type !== 'image' || !el.imageId || hrefs.has(el.imageId)) continue;
    placeholders.set(el.imageId, { name: el.alt || 'Image', why: reasons.get(el.imageId)! });
  }
  return { hrefs, placeholders };
}
