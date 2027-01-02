'use client';

// How many of a Free space's places are taken (liveworkspace/docs/specs/003-accounts/accounts.md "How many people a
// space holds"): a quiet line over Invite by Email, and at the limit the shared notice. That says Pro has room, with no
// button of its own: the Plan box beside it has one. The people in
// it and the invitations still open both count, as accounts counts them. Nothing on Pro, which has no limit.

import type { OwnerView } from '@liveworkspace/subscription';
import {
  ASK_ADMIN_SENTENCE,
  LimitNotice,
  proOn,
  spacesOf,
  useSubscription,
} from '@liveworkspace/subscription-ui';
import type { TeamMember } from '../../data/teams';
import { MUTED } from '../../ui/classes';
import { memberState } from '../rules';

/** The places a space's list takes: who is in it, and every invitation still open. */
export const placesTaken = (members: readonly TeamMember[]): number =>
  members.filter((m) => {
    const state = memberState(m);
    return state === 'joined' || state === 'invited';
  }).length;

/** The most a space holds on the plan it is on, or null for no limit (Pro, Pro off, or not read yet). */
export function useSpacePlaces(teamId: string | null): { limit: number; view: OwnerView } | null {
  const load = useSubscription();
  if (!proOn() || load.status !== 'ready') return null;
  const space = spacesOf(load.me).find((s) => s.teamId === teamId);
  const limit = space?.summary.limits.spaceMembers;
  if (!space || typeof limit !== 'number') return null;
  const { owner, tier, limits } = space.summary;
  return { limit, view: { owner, tier, limits, action: space.admin ? 'upgrade' : 'ask_admin' } };
}

export function SpacePlaces({
  teamId,
  members,
}: {
  /** The space, or null for the person's own My Work. */
  teamId: string | null;
  members: readonly TeamMember[];
}) {
  const places = useSpacePlaces(teamId);
  if (!places) return null;
  const taken = placesTaken(members);
  const { limit, view } = places;
  return taken >= limit ? (
    <LimitNotice
      limitKey="spaceMembers"
      used={taken}
      owner={{ ...view, action: 'none' }}
      sentence={`${
        taken > limit
          ? `This space has ${taken} people, and Free holds ${limit}. Everyone stays; to add anyone else it needs Pro.`
          : `All ${limit} places on Free are taken, invitations included.`
      } ${view.action === 'upgrade' ? 'Pro has room for everyone.' : ASK_ADMIN_SENTENCE}`}
    />
  ) : (
    <p className={`m-0 text-[13px] ${MUTED}`} data-space-places={taken}>
      {`${taken} of ${limit} places used on Free, invitations included.`}
    </p>
  );
}
