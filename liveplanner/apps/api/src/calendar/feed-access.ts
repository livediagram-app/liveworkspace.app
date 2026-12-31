// Whether a calendar feed's person may still read its plan (docs/specs/026-plan/calendar-feed.md "Who may have one";
// blueprint calendar-feed.md "Behaviour and state"), asked on every fetch: their teams from accounts now, and their
// grant on the plan from the index now (person/grant-now.ts), as the owner or a team member, never from a cache.

import { isAccountId } from '@liveworkspace/auth-client';
import { grantNow } from '../person/grant-now';
import type { Env } from '../types';

// `ok`: serve the feed; `refused`: answer as an unknown token; `unavailable`: accounts or the index could not say.
type FeedAccess = 'ok' | 'refused' | 'unavailable';

export async function calendarFeedAccess(
  env: Env,
  planId: string,
  personId: string,
): Promise<FeedAccess> {
  // An account only: the index never acts for a guest, and a guest's identity lapses with its token.
  if (!isAccountId(personId)) return 'refused';
  const grant = await grantNow(env, planId, personId, 'calendar-feed');
  if (typeof grant === 'string') return grant;
  // A plan in the Trash serves no feed; a grant confined to one tab is a link's, never an owner's or a team's.
  return grant.trashed || grant.tabId !== null ? 'refused' : 'ok';
}
