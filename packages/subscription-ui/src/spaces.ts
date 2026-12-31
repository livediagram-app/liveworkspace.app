// The spaces a person is in, as everything about Pro lists them (liveworkspace/docs/specs/019-subscription/
// subscription.md "What people see"): My Work first, then the rest by the service's order. Each pays for its own
// members, so they are one list with one set of rules. Plain data from the person's own subscription.
import { MY_WORK_NAME, spacesHere } from '@liveworkspace/ui/own-space';
import {
  sameSpace,
  type MeResponse,
  type OwnerScope,
  type PriceList,
  type SubscriptionSummary,
  type TeamRequests,
} from '@liveworkspace/subscription';
import { membersTotal } from './price';

export type Space = {
  owner: OwnerScope;
  /** Null for the person's own space. */
  teamId: string | null;
  name: string;
  /** The person's own space. */
  mine: boolean;
  /** Whether they may subscribe it and see its bills. */
  admin: boolean;
  members: number;
  summary: SubscriptionSummary & { members: number; requests?: TeamRequests; askedAt?: number };
  /** The organisation that pays for it, its id. */
  paidBy: string | null;
};

export function myWorkSpace(me: MeResponse): Space {
  const { personal } = me;
  return {
    owner: personal.owner,
    teamId: null,
    // As the page says it everywhere, which hears of a rename first; else as the service does.
    name: spacesHere().own?.name ?? personal.name ?? MY_WORK_NAME,
    mine: true,
    // Once it is an ordinary space another admin can have made them a member of it.
    admin: personal.role !== 'member',
    members: personal.members,
    summary: personal,
    paidBy: null,
  };
}

export function spacesOf(me: MeResponse): Space[] {
  return [
    myWorkSpace(me),
    ...me.teams.map((team) => ({
      owner: team.owner,
      teamId: team.teamId,
      name: team.name,
      mine: false,
      admin: team.role === 'admin',
      members: team.members,
      summary: team,
      paidBy: team.paidBy ?? null,
    })),
  ];
}

/** The space a page about subscribing starts on: the one it was opened for, else My Work, else (once that has Pro) the
 *  first the person could subscribe. */
export function initialSpace(spaces: readonly Space[], owner?: OwnerScope | null): Space | null {
  return (
    (owner ? spaces.find((space) => sameSpace(space.owner, owner)) : undefined) ??
    spaces.find((space) => space.admin && space.summary.tier === 'free') ??
    spaces[0] ??
    null
  );
}

/** "Just you", "1 member", "8 members". */
export function membersWords(space: Pick<Space, 'members' | 'mine'>): string {
  if (space.mine && space.members <= 1) return 'Just you';
  return `${space.members} ${space.members === 1 ? 'member' : 'members'}`;
}

/** What a space's row says under its name: who is in it and what Pro would cost, or where it stands. */
export function spaceLine(space: Space, prices: PriceList | null): string {
  if (space.summary.tier !== 'free') return 'Already on Pro';
  const members = membersWords(space);
  if (!space.admin) return `${members}. Only an admin can subscribe`;
  return prices ? `${members}, ${membersTotal(prices, space.members)} a month` : members;
}
