// Add from Photo's read, `POST /api/card-photo` (docs/specs/026-plan/blueprints/card-from-photo.md "The api"): the AI
// copy, the card type and the column, answered with suggestions or why the photo can't be read. A refusal the api
// names throws a DraftRefusal carrying its fixed words (and, for a key, whose key failed); anything else is a failure
// the dialog says in its own words.
import {
  CARD_PHOTO_ERRORS,
  type CardPhotoError,
  type CardPhotoRequest,
  type CardPhotoResponse,
} from '@liveplanner/api-schema';
import { API_BASE, apiFetch, apiHeaders, expectOk } from '@/lib/api/core';
import { DraftRefusal, refusalOf } from '@/components/describe/draft-client';

const make = (status: number, code: CardPhotoError, message: string) =>
  new DraftRefusal(status, code, message);

/** Reads a photo as `ownerId` (their account's token rides apiHeaders); `signal` stops it. */
export async function readPhoto(
  ownerId: string,
  body: CardPhotoRequest,
  signal?: AbortSignal,
): Promise<CardPhotoResponse> {
  const res = await apiFetch(`${API_BASE}/card-photo`, {
    method: 'POST',
    headers: await apiHeaders(ownerId, { body: true }),
    body: JSON.stringify(body),
    ...(signal ? { signal } : {}),
  });
  if (!res.ok) {
    const refusal = await refusalOf(res, CARD_PHOTO_ERRORS, make);
    if (refusal) throw refusal;
  }
  return expectOk<CardPhotoResponse>(res, 'read a photo');
}
