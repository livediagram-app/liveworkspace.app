// livehuddle sends no phone notifications (docs/specs/014-identity/phone-notifications.md). What stays is the index's
// answer on who may open a canvas, which the email notices ask.

import { requestGrant } from '../index-service';
import type { Env } from '../types';

// Whether the index grants this person the document with no team in hand (a share link they opened before).
export async function indexGrants(
  env: Env,
  documentId: string,
  personId: string,
): Promise<boolean> {
  const grant = await requestGrant(
    env,
    { kind: 'delegate', personId, teams: [] },
    documentId,
    null,
  );
  // A link with a password still lets them in once they type it.
  return grant.ok || grant.error === 'password_required';
}
