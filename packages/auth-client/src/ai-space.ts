// Which space an item's AI runs in (liveworkspace/docs/specs/003-accounts/ai-keys.md "Which space: the item's, never the
// caller's"), as an app's server works it out before it asks accounts for that space's key (ai-key.ts personAiKey).
import { itemSpaceId } from '@liveworkspace/api-schema/my-work';

/** The page says the item is in a team, and the index would not confirm the item: which key applies, and whether AI is
 *  off there, can't be known, so a person's call is refused in words rather than run on a guess. */
export const UNCONFIRMED_SPACE = Symbol('unconfirmed space');
export type AiSpace = string | null | typeof UNCONFIRMED_SPACE;

/** The space an item's AI runs in (ai-keys.md "Which space: the item's, never the caller's"), from the index's grant on it
 *  as the app's server holds it. `pageTeamId` is what the request's body says: it never picks a space, and only turns an
 *  item the index won't confirm into a refusal. With neither, the item is kept in the browser alone, or there is none. */
export function aiSpaceOf(
  grant: { owner?: string | null; team?: string | null } | Response | null,
  pageTeamId?: unknown,
): AiSpace {
  if (grant && !(grant instanceof Response))
    return itemSpaceId({ ownerId: grant.owner, teamId: grant.team });
  return typeof pageTeamId === 'string' && pageTeamId ? UNCONFIRMED_SPACE : null;
}
