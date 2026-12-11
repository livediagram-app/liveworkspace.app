// A card's comment threads across plans (plan-room.ts; card-thread-store.ts): what the room answers when another plan
// reads or writes a thread this plan stores or lists. Each takes the room.
import type { CardThread } from '@liveplanner/project';
import {
  threadsForVia,
  threadsRelayed as relayThreads,
  writeThread,
  type ThreadOp,
  type ThreadsRelay,
  type ThreadWriteResult,
} from './card-thread-store';
import type { PlanRoom } from './plan-room';

// On the home: the threads of `ids` listing a card of `via`. A plan with nothing stored holds none.
export async function threadsFor(
  room: PlanRoom,
  planId: string,
  ids: string[],
  via: string,
): Promise<CardThread[]> {
  if (room.holdsNothing()) return [];
  room.bindPlan(planId);
  return threadsForVia(room.requireEnv(), planId, ids, via);
}

// On the home: one write on a thread it stores, made through plan `via` (which checked the caller's role there).
export async function threadWrite(
  room: PlanRoom,
  planId: string,
  threadId: string,
  op: ThreadOp,
  via: string,
): Promise<ThreadWriteResult> {
  if (room.holdsNothing()) return { ok: false, error: 'thread_not_found' };
  room.bindPlan(planId);
  return writeThread(room.requireEnv(), planId, threadId, op, via, (p) => room.state.waitUntil(p));
}

// Another plan's write on a thread on this plan's cards. A plan with nothing stored holds no link to any.
export async function threadsRelayed(
  room: PlanRoom,
  planId: string,
  relay: ThreadsRelay,
): Promise<string[]> {
  if (room.holdsNothing()) return relay.upserts.map((t) => t.id);
  room.bindPlan(planId);
  return relayThreads(room.requireEnv(), planId, relay);
}
