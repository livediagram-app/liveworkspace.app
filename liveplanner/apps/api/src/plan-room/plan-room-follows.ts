// Who follows whom in a plan (docs/specs/012-collaboration/follow-me-viewport.md "Wire"): each session's `follow` op
// names the presence id it follows, kept on its attachment and never relayed; the person followed hears, on their own
// socket alone, who follows them. The rules are @liveworkspace/api-kit's (room-follows.ts), shared by every product.
import { followerIdsOf, followTargetOf } from '@liveworkspace/api-kit/room-follows';
import type { SessionAttachment } from '../room-session';
import type { PlanRoom } from './plan-room';
import { sendTo } from './plan-room-sockets';

// Tell `target` who follows them, on their socket alone; `except` is a socket on its way out.
export function sendFollowers(room: PlanRoom, target: string, except?: WebSocket): void {
  const sockets = room.state.getWebSockets().filter((s) => s !== except);
  const sessions = sockets.map((s) => room.readSession(s));
  const ids = followerIdsOf(
    sessions.map((s) => ({ presenceId: s?.presence?.id, following: s?.following ?? null })),
    target,
  );
  sockets.forEach((s, i) => {
    if (sessions[i]?.presence?.id === target) sendTo(room, s, { kind: 'followers', ids });
  });
}

// Who this session follows now: kept on the session, then the person it stopped following and the one it now
// follows each hear their new list.
export function noteFollow(
  room: PlanRoom,
  ws: WebSocket,
  session: SessionAttachment,
  sender: NonNullable<SessionAttachment['presence']>,
  op: unknown,
): void {
  const target = followTargetOf(op, sender.id);
  const before = session.following ?? null;
  if (before === target) return;
  const { following: _drop, ...rest } = session;
  ws.serializeAttachment({
    ...rest,
    presence: sender,
    ...(target ? { following: target } : {}),
  } satisfies SessionAttachment);
  if (before) sendFollowers(room, before);
  if (target) sendFollowers(room, target);
}
