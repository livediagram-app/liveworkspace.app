// Add from Photo's read on the wire (docs/specs/026-plan/card-from-photo.md "The read"; blueprint card-from-photo.md
// "The api"): the photo made small (a JPEG data URL) and which card type and column it is for, answered with the
// suggestions to check, or why the photo can't be read. The route writes nothing but Ask's count. `POST
// /api/card-photo`.

import type { CardPhotoSuggestion, CardPhotoUnreadable } from '@liveplanner/items';

export interface CardPhotoRequest {
  projectId: string;
  // The card type the card will be: the server reads its fields from the plan, never from here.
  typeId: string;
  // The column's name, for the model's context alone.
  column: string;
  // The AI copy: `data:image/jpeg;base64,…`, at most CARD_PHOTO_AI_MAX_BYTES.
  image: string;
  // The team the page says it is in. It never picks a key: the api reads the space from the item's own record.
  teamId?: string;
  // The person picked built-in AI in Ask's pill, though a key applies.
  ai?: 'built-in';
}

export type CardPhotoResponse =
  // The suggestions: words, labels and field values by field id, each fitting the type.
  | { card: Omit<CardPhotoSuggestion, 'dropped'>; dropped: number; provider: string }
  // The photo can't be read, and why.
  | { unreadable: CardPhotoUnreadable; provider: string };

export const CARD_PHOTO_ERRORS = [
  // A guest (403): a read is for signed-in people only, as Ask is.
  'card_photo_needs_account',
  // No such plan, or no access to it (403).
  'card_photo_no_access',
  // A Viewer (403): only someone who may add cards reads a photo for one.
  'card_photo_not_allowed',
  // A body or photo that can't be read, or a type the plan doesn't have (400).
  'card_photo_invalid',
  // A body or photo over its bound (413).
  'card_photo_too_large',
  // A reply that never read (422).
  'card_photo_unreadable',
  // Built-in AI's questions for the day spent (429), shared with Ask.
  'ask_built_in_limit',
  // No model, one that erred or was slow, or a count that couldn't be read (503).
  'card_photo_unavailable',
  // On a key: the provider refused it or it will not open (422), with `aiKey`.
  'ai_key_failed',
  // The person has No AI on (403): nothing ran.
  'ai_off',
  // With Pro on: the month's AI credits used (429), or the plan's day of questions by others spent.
  'ai_credits_used',
  'ask_by_others_limit',
] as const;
export type CardPhotoError = (typeof CARD_PHOTO_ERRORS)[number];
