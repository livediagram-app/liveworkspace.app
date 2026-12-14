'use client';

import { useEffect, useState, type ComponentType, type CSSProperties } from 'react';
import { GlyphDisc } from '@liveworkspace/ui';
import type { AccessLevel } from '@liveworkspace/api-schema/access-levels';
import { MOTION_MS } from '@liveworkspace/style-guards/motion';
import type { RosterParticipant } from '../../lib/collaborator-roster';

// Compact stack of participant faces, sitting between the tab label and the ellipsis menu in the tab bar. Rendered
// smaller than the header's avatars so it doesn't dominate the tab. The last avatar uses 0 negative margin so the
// stack sits fully inside the pill's right padding. One copy for every editor
// (liveworkspace/docs/specs/011-workbench/peer-activity.md "One presence code"): each binds its own participant
// avatar and badges once, at module scope, in its components/chrome/TabPresenceStack.tsx.
//
// Arriving and leaving (peer-activity.md "Arriving and leaving"): someone who joins after the stack has settled gives
// one quiet pulse, a thin ring in their colour (no scale, no toast); someone who leaves fades and slides out, held
// mounted for exactly as long (an exit hold, docs/specs/004-interface-design/motion.md). Those already here when the
// stack mounts (the first roster, a tab switch) arrive with a plain fade.
//
// Clicking any avatar, or the "+N" overflow badge, opens the Collaborators modal
// (docs/specs/012-collaboration/collaborator-enhancements.md), which lists everyone by tab and is where Follow lives
// (docs/specs/012-collaboration/follow-me-viewport.md). On a touch screen the faces are too small to tell apart under
// a thumb, so the whole stack is one tap target instead, at least 44px wide (liveworkspace/docs/specs/
// 022-interface-design/tab-bar-touch-targets.md): it opens the modal on the one person here, or on everyone.

/** How long a leaver stays mounted: its fade and slide out. */
export const PRESENCE_LEAVE_MS = MOTION_MS.short;
/** Arrivals in the stack's first moments are the room's first roster, not people joining: no pulse for them. */
export const PRESENCE_SETTLE_MS = 2000;

/** What the stack reads of a participant: the roster's fields and the colour the pulse wears. */
export type StackParticipant = RosterParticipant & { color: string };

export type StackAvatarProps<P> = {
  participant: P;
  size?: number;
  withHoverCard?: boolean;
  badges?: string[];
};

export type TabPresenceStackProps<P extends StackParticipant> = {
  participants: P[];
  selfId: string;
  selfRole: AccessLevel;
  // Who we are following (docs/specs/012-collaboration/follow-me-viewport.md), for the ring + hover card chip.
  followingId?: string | null;
  // How many follow us (follow-me-viewport.md "Who follows whom"): a count on our own avatar, so a presenter knows
  // to narrate rather than mouse in silence.
  followerCount?: number;
  // Opens the Collaborators modal with the clicked person highlighted (null from the "+N" badge). Absent leaves the
  // avatars as plain indicators.
  onOpenCollaborators?: (participantId: string | null) => void;
};

export type TabPresenceStackKit<P extends StackParticipant> = {
  // The editor's participant face (its picture, initials, status ring and hover card).
  Avatar: ComponentType<StackAvatarProps<P>>;
  // The chips beside a name in the hover card (lib/collaborator-roster's participantBadges, or the editor's).
  badges: (
    p: P,
    selfId: string,
    selfRole: AccessLevel,
    followingId?: string | null,
    opts?: { followerCount?: number },
  ) => string[];
  // A guided tour's anchor on the stack (livehuddle's Receptionist), where the editor has one.
  tourId?: string;
};

type Slot<P> = { p: P; leaving: boolean; joined: boolean };

const VISIBLE_CAP = 3;

export function createTabPresenceStack<P extends StackParticipant>(kit: TabPresenceStackKit<P>) {
  const { Avatar, badges: badgesOf, tourId } = kit;

  return function TabPresenceStack({
    participants,
    selfId,
    selfRole,
    followingId,
    followerCount = 0,
    onOpenCollaborators,
  }: TabPresenceStackProps<P>) {
    const [rendered, setRendered] = useState<Slot<P>[]>(() =>
      participants.map((p) => ({ p, leaving: false, joined: false })),
    );
    // The settle window starts with the first roster, not with the mount: a room that takes longer than the window
    // to connect still lands its first roster (ourselves and those already here) without a pulse.
    const [settled, setSettled] = useState(false);
    const hasRoster = participants.length > 0;
    useEffect(() => {
      if (!hasRoster || settled) return;
      const id = window.setTimeout(() => setSettled(true), PRESENCE_SETTLE_MS);
      return () => window.clearTimeout(id);
    }, [hasRoster, settled]);

    // Reconciled during render, so an arrival shows on the render that brings it rather than a frame later.
    const [seenParticipants, setSeenParticipants] = useState(participants);
    if (participants !== seenParticipants) {
      setSeenParticipants(participants);
      setRendered((prev) => reconcileSlots(prev, participants, settled, selfId));
    }

    useEffect(() => {
      const leavers = rendered.filter((s) => s.leaving);
      if (leavers.length === 0) return;
      const id = window.setTimeout(() => {
        setRendered((prev) => prev.filter((s) => !s.leaving));
      }, PRESENCE_LEAVE_MS);
      return () => window.clearTimeout(id);
    }, [rendered]);

    if (rendered.length === 0) return null;
    // Visible slots: leavers count for layout (they're still animating out) but the overflow badge only considers
    // active arrivals, so a departing participant doesn't keep the +N up.
    const active = rendered.filter((s) => !s.leaving);
    const overflow = Math.max(0, active.length - VISIBLE_CAP);
    const shown = rendered
      .filter((s) => !s.leaving || rendered.indexOf(s) < VISIBLE_CAP)
      .slice(0, VISIBLE_CAP + leavingExtra(rendered, VISIBLE_CAP));
    const slots = overflow > 0 ? shown.length + 1 : shown.length;

    // The one person the stack's touch target opens the modal on; with several, it opens on everyone.
    const only = active.length === 1 ? active[0]!.p.id : null;

    return (
      // ml-2 keeps the avatar stack off the tab name it sits beside in the tab bar (the row only uses gap-1, which
      // crowds the initials). On a touch screen the stack is at least 44px wide, its faces centred, and that box is
      // the tap target, so the margin goes: the box's own room keeps the faces off the name.
      <div
        data-tour-id={tourId}
        data-presence-stack=""
        className="relative ml-2 flex items-center pointer-coarse:ml-0 pointer-coarse:min-w-11 pointer-coarse:justify-center"
      >
        {shown.map((slot, i) => {
          const following = followingId === slot.p.id;
          const followed = slot.p.id === selfId ? followerCount : 0;
          const badges = badgesOf(slot.p, selfId, selfRole, followingId, {
            followerCount: followed,
          });
          const face = (
            <Avatar
              participant={slot.p}
              size={16}
              withHoverCard
              badges={badges.length > 0 ? badges : undefined}
            />
          );
          const avatar =
            followed > 0 ? (
              <span className="relative inline-flex">
                {face}
                <span
                  role="img"
                  aria-label={`${followed} following you`}
                  className="pointer-events-none absolute -right-1 -top-1.5 flex h-3 min-w-3 items-center justify-center rounded-full bg-brand-700 px-0.5 text-[8px] font-semibold leading-none text-white dark:bg-brand-500"
                >
                  <span className="text-optical-centre">{followed}</span>
                </span>
              </span>
            ) : (
              face
            );
          return (
            <span
              key={slot.p.id}
              data-presence-slot={slot.leaving ? 'leaving' : slot.joined ? 'joined' : 'here'}
              // On a touch screen a face takes no tap of its own: the stack's one target below takes them all.
              className={`inline-flex rounded-full pointer-coarse:pointer-events-none ${i === slots - 1 ? '' : '-mr-0.5'} ${
                slot.leaving ? 'presence-leave' : slot.joined ? 'presence-join' : 'presence-arrive'
              }`}
              // An agent's mark sits over the person beside it, so the overlap never hides its star
              // (docs/specs/024-agents/agent-presence.md "Presence"). The pulse's ring wears their colour.
              style={
                {
                  zIndex: slot.p.agent ? slots + 1 : slots - i,
                  '--presence-colour': slot.p.color,
                } as CSSProperties
              }
            >
              {onOpenCollaborators ? (
                <button
                  type="button"
                  onClick={() => onOpenCollaborators(slot.p.id)}
                  aria-haspopup="dialog"
                  aria-label={`Collaborators, showing ${slot.p.name}`}
                  // A mouse picks one face; a finger taps the stack's one target (below).
                  className={`relative inline-flex cursor-pointer rounded-full transition ${
                    following
                      ? 'ring-2 ring-brand-400 ring-offset-1 dark:ring-offset-slate-900'
                      : ''
                  }`}
                >
                  {avatar}
                </button>
              ) : (
                avatar
              )}
            </span>
          );
        })}
        {overflow > 0 ? (
          // Under a mouse the button opens everyone; on a touch screen the stack's one target takes the tap.
          <button
            type="button"
            onClick={onOpenCollaborators ? () => onOpenCollaborators(null) : undefined}
            disabled={!onOpenCollaborators}
            aria-haspopup="dialog"
            aria-label={`${overflow} more participant${overflow === 1 ? '' : 's'} on this tab`}
            className="presence-arrive group relative inline-flex cursor-pointer disabled:cursor-default pointer-coarse:pointer-events-none"
          >
            <GlyphDisc
              size={16}
              className="border-2 border-white bg-slate-200 text-[8px] font-semibold text-slate-600 shadow-sm transition group-enabled:group-hover:bg-slate-300 dark:border-slate-800 dark:bg-slate-700 dark:text-slate-200 dark:group-enabled:group-hover:bg-slate-600"
            >
              +{overflow}
            </GlyphDisc>
          </button>
        ) : null}
        {onOpenCollaborators ? (
          // The touch target: the stack's box (44px wide at least), padded to 44px tall from the strip's foot up
          // (`touch-target-foot`). Drawn only under a coarse pointer, over the faces. Hidden from assistive tech and
          // out of the tab order, which keep the per-face buttons above with their names.
          <button
            type="button"
            tabIndex={-1}
            aria-hidden
            data-presence-touch=""
            onClick={() => onOpenCollaborators(only)}
            className="absolute inset-0 z-10 hidden cursor-pointer touch-target-foot pointer-coarse:block"
          />
        ) : null}
      </div>
    );
  };
}

// The slots after `participants` changes: the ones still here refreshed, the ones gone marked leaving, arrivals
// appended (marked joined once the stack has settled, never ourselves). The same array when nothing changed, so an identical list
// costs no re-render.
export function reconcileSlots<P extends { id: string }>(
  prev: Slot<P>[],
  participants: P[],
  settled: boolean,
  selfId?: string,
): Slot<P>[] {
  const incoming = new Map(participants.map((p) => [p.id, p] as const));
  const stable = new Set(prev.map((s) => s.p.id));
  const next: Slot<P>[] = [];
  // Preserve current entries: mark leaving the ones no longer present, refresh the participant payload for the ones
  // that are. A leaver who comes back is here again (the leaving timer would otherwise yank them back out).
  for (const slot of prev) {
    const fresh = incoming.get(slot.p.id);
    if (fresh) next.push({ p: fresh, leaving: false, joined: slot.joined });
    else if (!slot.leaving) next.push({ p: slot.p, leaving: true, joined: false });
    else next.push(slot);
  }
  for (const p of participants) {
    // We never pulse for ourselves: our own face is not someone arriving.
    if (!stable.has(p.id)) next.push({ p, leaving: false, joined: settled && p.id !== selfId });
  }
  // No-op if nothing actually changed; a cheap reference check saves a re-render storm when the parent computes the
  // same identity on every animation frame.
  if (
    next.length === prev.length &&
    next.every(
      (s, i) =>
        s.p === prev[i]!.p && s.leaving === prev[i]!.leaving && s.joined === prev[i]!.joined,
    )
  ) {
    return prev;
  }
  return next;
}

// The visible slice keeps any leavers that occupy a slot inside the cap (so they can finish their exit) without also
// showing leavers past the cap.
function leavingExtra(slots: { leaving: boolean }[], cap: number): number {
  let extra = 0;
  let active = 0;
  for (const s of slots) {
    if (active >= cap) break;
    if (s.leaving) extra++;
    else active++;
  }
  return extra;
}
