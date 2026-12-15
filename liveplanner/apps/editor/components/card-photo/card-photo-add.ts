// Add Card in Add from Photo (docs/specs/026-plan/card-from-photo.md "The photo on the card"): the only press that
// makes anything. With the photo kept it uploads the card copy first (only now: Decision 4), turns on Attachments for
// the type where an Editor's type can't hold it (its own undo step, before the card's), then makes the card in one
// write through the cell's own add (after the run's last card, so a run lands in the order taken), the photo its
// cover attachment or in its first Image field. A refused upload is said, and nothing is made.
import {
  attachmentName,
  imageFieldValue,
  isPictureAttachmentType,
  typeIn,
  type ItemAttachment,
  type ItemFields,
  type ItemTypeDef,
} from '@liveplanner/items';
import type { NewCard } from '@/components/plan/card-template-start';
import { reviewFields, type PhotoHome, type Review } from './card-photo-review';

export const PHOTO_UPLOAD_FAILED =
  'The photo couldn’t be added. Try again, or turn off Keep Photo on Card.';

export type PhotoAddDeps = {
  types: readonly ItemTypeDef[];
  // Uploads the card copy for the plan, answering the stored picture; throws with words to show.
  upload: (file: File) => Promise<{ id: string; size: number; type: string }>;
  // Turns on Attachments for the type (an Editor); false when it couldn't be (said by the caller's own words).
  turnOnAttachments: (typeId: string) => boolean;
  // The cell's own add (PlanBoardView addInto): the new card's id.
  add: (card: NewCard, how: { open: boolean; after: string | null }) => string;
};

export async function addCardFromPhoto(
  review: Review,
  photo: { home: PhotoHome; keep: boolean; card: File | null },
  how: { open: boolean; after: string | null },
  deps: PhotoAddDeps,
): Promise<{ ok: true; id: string } | { ok: false; said: string }> {
  const fields: ItemFields = reviewFields(review);
  const type = typeIn(deps.types, review.typeId);
  const keep = photo.keep && photo.home.kind !== 'none' && photo.card;
  if (keep && photo.card) {
    let stored: { id: string; size: number; type: string };
    try {
      stored = await deps.upload(photo.card);
    } catch (error) {
      return {
        ok: false,
        said: error instanceof Error && error.message ? error.message : PHOTO_UPLOAD_FAILED,
      };
    }
    if (photo.home.kind === 'image') {
      const field = type.custom?.find((f) => f.id === (photo.home as { fieldId: string }).fieldId);
      const value = imageFieldValue(field, [stored.id]);
      if (value !== undefined) fields[photo.home.fieldId] = value;
    } else {
      if (photo.home.kind === 'turn-on' && !deps.turnOnAttachments(type.id))
        return { ok: false, said: `${type.label} cards can’t take Attachments.` };
      const entry: ItemAttachment = {
        id: stored.id,
        name: attachmentName(photo.card.name),
        size: stored.size,
        type: isPictureAttachmentType(stored.type) ? stored.type : 'image/jpeg',
        cover: true,
      };
      fields['attachments'] = [entry];
    }
  }
  const id = deps.add({ type: type.id, fields }, how);
  return { ok: true, id };
}
