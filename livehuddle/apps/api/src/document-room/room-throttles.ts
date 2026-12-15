// A room's per-sender throttles, memory only: what DocumentRoom holds as `throttles`, read by room-message.ts (inbound
// frames), room-roster.ts (forgetting whoever leaves) and room-call-sessions.ts (nudges).
import {
  BELL_THROTTLE_MS,
  MEETING_INVITE_THROTTLE_MS,
  createGameEventThrottle,
  createKnockThrottle,
  createNudgeLedger,
} from '@livehuddle/api-schema';

export function createRoomThrottles() {
  return {
    // Knocks pass one per sender per window (docs/specs/012-collaboration/knock.md "The wire").
    knocks: createKnockThrottle(),
    // Rings of a Reception Desk's bell pass one per sender per 5 seconds (docs/specs/009-elements/workday-pieces.md
    // "The wire"), the knock's throttle with its own window.
    bells: createKnockThrottle(BELL_THROTTLE_MS),
    // A side meeting's invites pass one per sender and invitee per 5 seconds (docs/specs/012-collaboration/meetings.md
    // "Side meetings"), the knock's throttle keyed by the pair, pruned as it goes.
    meetingInvites: createKnockThrottle(MEETING_INVITE_THROTTLE_MS),
    // Game moments pass at most GAME_EVENT_CAP per sender per second (docs/specs/009-elements/social-pieces.md "A cap
    // per sender"), well above a fast rally.
    gameEvents: createGameEventThrottle(),
    // Nudges pass once per 2 minutes per sender and target (docs/specs/012-collaboration/nudge.md "The wire"), keyed by
    // stable identity so a second tab or a reconnect does not reopen the window.
    nudges: createNudgeLedger(),
  };
}

export type RoomThrottles = ReturnType<typeof createRoomThrottles>;
