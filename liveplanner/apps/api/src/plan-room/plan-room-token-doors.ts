// The token doors (plan-room.ts): a rule's address, a typed-in address's unsubscribe, GitHub's connect and deliveries,
// and a calendar feed. Each takes the room, and a plan nothing has written stays empty.
import { bindStoredPlan } from './plan-room-content';
import { answerHookCall, type HookAnswer, type HookCall } from './automations/automation-incoming';
import { optOutAddress } from './automations/automation-addresses';
import { answerGithubCall, type GithubRoomAnswer, type GithubRoomCall } from './github/github-room';
import { answerFeedCall, type FeedRoomAnswer, type FeedRoomCall } from '../calendar/feed-room';
import type { PlanRoom } from './plan-room';

// One call to a rule's address. An id nothing has written answers 401 and stays empty; a stored plan's schema is
// brought up to date first (V20 holds the secrets).
export async function incomingHook(
  room: PlanRoom,
  planId: string,
  ruleId: string,
  call: HookCall,
): Promise<HookAnswer> {
  const schema = bindStoredPlan(room, planId);
  const env = room.requireEnv();
  return answerHookCall(
    { env, planId, automations: room.automations, schema, putAway: room.standing.putAway },
    ruleId,
    call,
    Date.now(),
  );
}

// One typed-in address's unsubscribe, by the token its email carried. An id nothing has written answers false and
// stays empty; a stored plan's schema is brought up to date first (V28 holds the tokens).
export async function emailOptOut(room: PlanRoom, planId: string, token: string): Promise<boolean> {
  if (!bindStoredPlan(room, planId)) return false;
  return optOutAddress(room.state.storage.sql, token, Date.now());
}

// A connect's callback or a verified delivery. An id nothing has written answers without making a schema.
export async function github(
  room: PlanRoom,
  planId: string,
  call: GithubRoomCall,
): Promise<GithubRoomAnswer> {
  const schema = bindStoredPlan(room, planId);
  return answerGithubCall({ env: room.requireEnv(), planId, schema }, call, Date.now());
}

// The feed a token's hash names, or its calendar once the worker checked access. An id nothing has written answers
// null and stays empty; a stored plan's schema is brought up to date first (V30 holds the feeds).
export async function calendarFeed(
  room: PlanRoom,
  planId: string,
  call: FeedRoomCall,
): Promise<FeedRoomAnswer> {
  return bindStoredPlan(room, planId) ? answerFeedCall(room.requireEnv(), planId, call) : null;
}
