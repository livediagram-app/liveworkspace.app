// The team card's rules (packages/explorer/README.md "Teams"): who shows in what order, the last-admin rule as the
// server keeps it, and how each removal is worded by who goes.

import type { TeamMember } from '../data/teams';

/** What a member is called: their name, else their email's local part made readable ("anna.smith" → "Anna Smith"). */
export function memberName(m: Pick<TeamMember, 'name' | 'email'>, self: boolean): string {
  if (m.name?.trim()) return m.name.trim();
  if (m.email) {
    const local = m.email.split('@')[0] ?? m.email;
    const words = local.split(/[._\-+]+/).filter(Boolean);
    if (words.length > 0) return words.map((w) => w[0]!.toUpperCase() + w.slice(1)).join(' ');
    return m.email;
  }
  return self ? 'You' : 'Member';
}

type MemberState = 'joined' | 'invited' | 'declined' | 'expired';

export function memberState(m: Pick<TeamMember, 'status' | 'expired'>): MemberState {
  if (m.status === 'joined') return 'joined';
  if (m.status === 'declined') return 'declined';
  return m.expired ? 'expired' : 'invited';
}

/** Joined members first (admins, then by name), then the invitations waiting (oldest first), then the ones turned
 *  down or expired. */
export function orderMembers(members: readonly TeamMember[]): TeamMember[] {
  const rank: Record<MemberState, number> = { joined: 0, invited: 1, declined: 2, expired: 2 };
  return [...members].sort((a, b) => {
    const ra = rank[memberState(a)];
    const rb = rank[memberState(b)];
    if (ra !== rb) return ra - rb;
    if (ra === 0) {
      return (
        Number(b.role === 'admin') - Number(a.role === 'admin') ||
        memberName(a, false).localeCompare(memberName(b, false))
      );
    }
    return (a.createdAt ?? 0) - (b.createdAt ?? 0);
  });
}

/** The last-admin rule, as the server keeps it (liveworkspace/docs/specs/003-accounts/accounts.md "Teams"): a team always keeps a joined
 *  admin. So the only one can't step down, and can't leave while anyone else is in it; alone, leaving deletes the
 *  team. */
export function lastAdmin(members: readonly TeamMember[], myMemberId: string | null) {
  const joined = members.filter((m) => m.status === 'joined');
  const admins = joined.filter((m) => m.role === 'admin');
  const onlyAdmin = admins.length === 1 && admins[0]!.id === myMemberId;
  const alone = joined.length === 1 && joined[0]!.id === myMemberId;
  return { onlyAdmin, alone, canLeave: !onlyAdmin || alone };
}

type Removal = 'self' | 'invite' | 'declined' | 'member';

export function removalOf(m: TeamMember, self: boolean): Removal {
  if (self) return 'self';
  const state = memberState(m);
  if (state === 'invited') return 'invite';
  if (state === 'declined' || state === 'expired') return 'declined';
  return 'member';
}

// Where a deleted team's work goes (one-explorer-contracts.md "A deleted team"), as whoever deletes it reads it: an admin,
// its organisation's, or the last member leaving.
const workGoes = (word: SpaceWord) =>
  `Work kept in the ${word === 'Team' ? 'team' : 'space'} goes to whoever made it, or to you if their account is closed.`;

export type SpaceWord = 'Team' | 'Space' | 'My Work';

/** The question asked before a removal, and its button. */
export function removalCopy(
  kind: Removal,
  name: string,
  teamName: string,
  alone = false,
  // What the space is called to somebody leaving it: a team, a space made for a person, or a My Work that isn't one yet.
  word: SpaceWord = 'Team',
): { title: string; message: string; confirm: string } {
  // A My Work's name already says whose work it is.
  const access = word === 'My Work' ? teamName : `${teamName}’s work`;
  switch (kind) {
    case 'self':
      return alone
        ? {
            title: `Leave ${word}?`,
            message: `You’re the only member of ${teamName}, so leaving deletes the ${word === 'Team' ? 'team' : 'space'}. ${workGoes(word)} Any paid plan of its own ends straight away.`,
            confirm: 'Leave and Delete',
          }
        : {
            title: `Leave ${word}?`,
            message: `You’ll lose access to ${access} in every app. You can be invited back.`,
            confirm: `Leave ${word}`,
          };
    case 'invite':
      return {
        title: 'Withdraw Invite?',
        message: `${name} won’t be able to join ${teamName} with this invitation.`,
        confirm: 'Withdraw Invite',
      };
    case 'declined':
      return {
        title: 'Remove from List?',
        message: `${name} is taken off ${teamName}’s list. You can invite them again.`,
        confirm: 'Remove',
      };
    case 'member':
      return {
        title: 'Remove Member?',
        message: `${name} loses access to ${access} in every app. You can invite them back.`,
        confirm: 'Remove Member',
      };
  }
}

export function deleteCopy(teamName: string, word: SpaceWord = 'Team') {
  return {
    title: `Delete ${word}?`,
    message: `${teamName} goes from every app, for everyone in it. ${workGoes(word)} Any paid plan of its own ends straight away.`,
    confirm: `Delete ${word}`,
  };
}

export const TEAM_NAME_MAX = 80;
export const ORGANISATION_MAX = 80;

/** What New Team's Organisation Name field says under it (organisations.md). */
export const ORGANISATION_HINT =
  'Name it as your company is known. You run it, and can rename it later.';

/** What New Team's Organisation field says when its name is already an organisation's (organisations.md "Organisation
 *  names are unique"): shared with the welcome's Team step and Change Organisation. */
export const ORGANISATION_TAKEN_HINT =
  'An organisation with this name already exists. Ask its admins to add this team.';

/** What it says when the name is an organisation the person runs: the team is made in it. */
export const organisationRunsHint = (name: string) => `You run ${name}, so the team is made in it.`;

/** What a typed organisation name turned out to be: nothing typed (or not yet checked), being checked, free, another's
 *  (Ask to Join is the only way on), or one the person runs (made in it). */
export type OrganisationMatch =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'free' }
  | { state: 'taken'; organisation: { id: string; name: string } }
  | { state: 'runs'; organisation: { id: string; name: string } };

/** New Team's create call: in the organisation it is made from (its admins), else by what the typed name turned out to
 *  be: in one the person runs, on its own asking a taken one's admins (Ask to Join), or in a new one, named by the
 *  Organisation field or, left empty, by the server after the team. The dialog and the welcome's Team step both send
 *  this, so a team is made the same way from either. */
export function newTeamInput(
  input: { name: string; organisation: string | null; onItsOwn?: boolean },
  inOrganisation: { id: string } | null,
  match: OrganisationMatch = { state: 'idle' },
): {
  name: string;
  organisation?: string | null;
  organisationId?: string;
  joinOrganisationId?: string;
  onItsOwn?: boolean;
} {
  if (inOrganisation) return { name: input.name, organisationId: inOrganisation.id };
  // Add to Organisation left off: the team stands on its own, no organisation made (organisations.md).
  if (input.onItsOwn && !input.organisation) return { name: input.name, onItsOwn: true };
  if (input.organisation && match.state === 'runs')
    return { name: input.name, organisationId: match.organisation.id };
  if (input.organisation && match.state === 'taken')
    return { name: input.name, joinOrganisationId: match.organisation.id };
  return { name: input.name, organisation: input.organisation };
}
