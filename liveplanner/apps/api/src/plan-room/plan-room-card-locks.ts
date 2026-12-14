// The card lock's release (docs/specs/012-collaboration/README.md "The card lock"): a card someone is editing or
// dragging shows locked to everyone else, and an Editor may free it, as livediagram's Release frees a selection. The
// room never relays the ask: it checks it and tells the holder alone, whose editor lets go of the card.
import type { SessionAttachment } from '../room-session';
import type { PlanRoom } from './plan-room';
import { sendTo } from './plan-room-sockets';

/** An item or presence id longer than this is none of ours; the clamp the room puts on ids elsewhere. */
const MAX_ID_LEN = 128;

/** The release's own fields, or null when it is not one the room will pass on from this sender. */
export function cardReleaseOf(
  op: unknown,
  sender: { id: string; role?: string },
  tabScope: string | null,
): { itemId: string; holder: string } | null {
  const o = (op ?? {}) as { itemId?: unknown; holder?: unknown };
  // An Editor's alone, never a tab-scoped link's (it cannot see whose hold it would free on another tab), and never
  // one's own (letting go is closing the card).
  if (sender.role !== 'edit' || tabScope) return null;
  if (typeof o.itemId !== 'string' || o.itemId.length === 0 || o.itemId.length > MAX_ID_LEN)
    return null;
  if (typeof o.holder !== 'string' || o.holder.length === 0 || o.holder.length > MAX_ID_LEN)
    return null;
  if (o.holder === sender.id) return null;
  return { itemId: o.itemId, holder: o.holder };
}

// Tell the holder their hold on the card was freed, on their own sockets alone.
export function releaseCardHold(
  room: PlanRoom,
  session: SessionAttachment,
  sender: NonNullable<SessionAttachment['presence']>,
  op: unknown,
): void {
  const release = cardReleaseOf(op, sender, session.tabScope ?? null);
  if (!release) return;
  for (const s of room.state.getWebSockets()) {
    if (room.readSession(s)?.presence?.id !== release.holder) continue;
    sendTo(room, s, { kind: 'card-released', itemId: release.itemId, by: sender.id });
  }
}
