// A team item's connections pause the moment their creator's standing in the team drops, not at their next delivery
// (liveworkspace/docs/specs/004-index/webhooks.md "Security", Work Tracker 1944): accounts tells the index of a role
// changed or a member removed or leaving (POST /internal/events, event-push.ts), and in the same batch that stores the
// event every connection that person added to the team's items pauses, what was waiting given up, as a pause at
// delivery does (dispatch.ts pauseStatements):
//
//   - an admin made a member: `creator_not_admin` ("whoever added it is no longer one of the team's admins");
//   - a member removed, or leaving: `creator_left`, as the dispatcher's own check would at the next delivery.
//
// Only an event the index has not stored yet pauses anything: accounts resends a batch until it lands, and a resend
// must not pause a connection someone resumed since. So these statements go before the event's own insert.

import { myWorkOwner } from '../my-work';
import type { WebhookPauseReason } from '@liveworkspace/index-client';

/** The parts of an account event this reads. */
export type StandingEvent = {
  id: string;
  type: string;
  detail?: Record<string, string | null> | null;
};

/** Which pause, if any, the event means for the connections its person added to its team's items. */
function standingPause(
  event: StandingEvent,
): { teamId: string; personId: string; reason: WebhookPauseReason } | null {
  const teamId = event.detail?.teamId;
  const personId = event.detail?.personId;
  if (!teamId || !personId) return null;
  if (event.type === 'team_member_removed') return { teamId, personId, reason: 'creator_left' };
  if (event.type === 'team_role_changed' && event.detail?.role === 'member') {
    return { teamId, personId, reason: 'creator_not_admin' };
  }
  return null;
}

// The connections an event reaches: live ones its person added to an item of its team, while the event is new.
// `?3` is the team, or a shared My Work's owner (my-work.ts).
const reachedIn = (where: string) => `paused_at IS NULL AND created_by = ?2
  AND item_id IN (SELECT id FROM items WHERE ${where})
  AND NOT EXISTS (SELECT 1 FROM events WHERE id = ?4)`;

/** The statements that pause what the events reach, to run before the events are stored. */
export function creatorStandingStatements(
  db: D1Database,
  events: readonly StandingEvent[],
  now: number,
): D1PreparedStatement[] {
  return events.flatMap((event) => {
    const pause = standingPause(event);
    if (!pause) return [];
    const owner = myWorkOwner(pause.teamId);
    const reached = reachedIn(
      owner ? "(team_id = 'my_' || ?3 OR (owner_id = ?3 AND team_id IS NULL))" : 'team_id = ?3',
    );
    const args = [now, pause.personId, owner ?? pause.teamId, event.id] as const;
    return [
      // What was waiting is given up first, while the connections still read as live.
      db
        .prepare(
          `UPDATE webhook_deliveries SET state = 'failed', error = 'paused', next_at = ?1
           WHERE state = 'pending' AND webhook_id IN (SELECT id FROM webhooks WHERE ${reached})`,
        )
        .bind(...args),
      db
        .prepare(`UPDATE webhooks SET paused_at = ?1, paused_reason = ?5 WHERE ${reached}`)
        .bind(...args, pause.reason),
    ];
  });
}
