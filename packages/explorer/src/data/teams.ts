// Teams, run in the Explorer (liveworkspace/docs/specs/004-index/one-explorer.md "Teams are run in the Explorer"): the person's
// teams and the invitations waiting for them, one team's members and join link, and every change to a team. They
// are liveworkspace accounts' routes (liveworkspace/docs/specs/003-accounts/accounts.md "The API"), the same team in every app. The host
// hands them over as a `TeamsHost`, built here once for every host: on liveworkspace.app by the session cookie, on an
// app's address and in an editor through the app's router (`/api/workspace/account`) by the app's access token.

import {
  isBrandLogo,
  parseBrandKit,
  type BrandKit,
  type BrandKitAnswer,
} from '@liveworkspace/settings/brand-kit';
import { isSquareLogo } from '@liveworkspace/settings/square-logo';
import type { TeamRef } from '../types';
import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';
import { errorCodeForStatus, ownErrorWords } from '@liveworkspace/ui/error-words';

export type TeamRole = 'admin' | 'member';

export type TeamMember = {
  id: string;
  userId: string | null;
  email: string | null;
  name: string | null;
  role: TeamRole;
  status: 'invited' | 'joined' | 'declined';
  // An invitation nobody answered in 28 days.
  expired?: boolean;
  createdAt?: number;
  // A joined member's published Google picture (liveworkspace/docs/specs/003-accounts/accounts.md "Profile pictures"), read with the
  // members list; null or absent for none.
  picture?: string | null;
  // A joined member's presence colour (Settings › Profile), null or absent for Automatic: their disc wears it.
  color?: string | null;
  // Who sent the invitation, by their display name now; null or absent for none, or a closed account.
  invitedByName?: string | null;
  // When an open invitation's 28 days started (sent, or last resent); null or absent for any other row.
  sentAt?: number | null;
};

/** The team's join link, for its admins: anyone signed in who opens it joins as a member, until it ends. */
export type InviteLink = { url: string; expiresAt: number };

export type TeamDetails = {
  team: {
    id: string;
    name: string;
    organisation: string | null;
    /** The organisation the team is in (liveworkspace/docs/specs/003-accounts/organisations.md). */
    organisationId?: string | null;
    myRole: TeamRole;
    /** Null for an organisation's admin who entered the team without joining it (`via: 'organisation'`). */
    myMemberId: string | null;
    via?: 'team' | 'organisation';
    /** The team's request to join an organisation, while its admins haven't answered (organisations.md "Changing a
     *  team's organisation"): the team stays where it is meanwhile. */
    pendingOrganisation?: PendingOrganisation | null;
    /** The team's square logo (accounts.md "The team's logo"), or null; absent from an older accounts. */
    logo?: string | null;
  };
  members: TeamMember[];
  // Only an admin is told it; null when it is off (or for a member).
  inviteLink?: InviteLink | null;
};

/** A team's request to join an organisation, waiting. */
export type PendingOrganisation = {
  requestId: string;
  organisationId: string;
  name: string;
  createdAt: number;
};

/** An organisation by name, as a search or a taken name answers it: never its members or teams. */
export type NamedOrganisation = { id: string; name: string };

/** A request waiting on an organisation the person runs, in their Inbox (organisations.md "Telling people"). */
export type OrganisationInboxRequest = {
  id: string;
  organisationId: string;
  organisationName: string;
  kind: 'join_team' | 'add_team';
  teamId: string;
  teamName: string;
  userId: string;
  name: string | null;
  createdAt: number;
};

/** Something an organisation told the person: their request declined or approved, a team moved out of one they
 *  run, or one they run renamed because its name was taken. */
export type OrganisationNotice = {
  id: string;
  kind: 'request_declined' | 'request_approved' | 'team_moved_out' | 'renamed_duplicate';
  organisationId: string | null;
  organisationName: string;
  teamId: string | null;
  teamName: string | null;
  previousName: string | null;
  createdAt: number;
};

export type OrganisationInbox = {
  requests: OrganisationInboxRequest[];
  notices: OrganisationNotice[];
};

/** An invitation waiting for the person, answered in the Explorer's Invites. */
export type PendingInvitation = {
  id: string;
  teamId: string;
  teamName: string;
  organisation?: string | null;
  role: TeamRole;
  invitedByName: string | null;
  memberCount: number;
  // When the invitation was sent.
  createdAt?: number;
};

export type MyTeams = {
  teams: {
    id: string;
    name: string;
    memberCount: number;
    /** Its organisation: the sidebar lists each team under it. */
    organisationId?: string | null;
    organisation?: string | null;
    /** The person's role in it: Add a Team offers only the teams they run. */
    role?: TeamRole;
    /** Someone else's My Work the person was added to (accounts.md "Sharing My Work"): whose. */
    myWorkOf?: { id: string; name: string | null };
  }[];
  invitations: PendingInvitation[];
  /** The person's own My Work once they have shared it, with who is in it and who is asked; null (or absent, from an
   *  older accounts) until then. */
  myWork?: SharedMyWork | null;
  /** The organisations the person is in (a team of theirs is in it, or they run it), with their role in each. */
  organisations?: OrganisationRef[];
  /** What waits on them from organisations: requests to answer and notices (none from an older accounts). */
  organisationInbox?: OrganisationInbox;
};

export type SharedMyWork = { id: string; members: number; invited: number };

export type OrganisationRole = 'admin' | 'member';
export type OrganisationRef = { id: string; name: string; role: OrganisationRole };

/** Another organisation the person runs, as Merge Organisations offers it: its live teams and its people. */
export type MergeChoice = { id: string; name: string; teams: number; people: number };

/** One team of an organisation, as its page lists it (organisations.md "The organisation's page"). */
export type OrganisationTeam = {
  id: string;
  name: string;
  memberCount: number;
  /** Its admins' names. */
  admins: string[];
  /** The reader's role in it; null when they are not in it. */
  myRole: TeamRole | null;
  /** The reader asked to join it and it is waiting. */
  requested: boolean;
};

/** Someone in the organisation, for its admins: their teams and whether they run the organisation. */
export type OrganisationPerson = {
  userId: string;
  name: string | null;
  email: string | null;
  picture?: string | null;
  role: OrganisationRole;
  teams: { id: string; name: string; role: TeamRole }[];
};

export type OrganisationRequest = {
  id: string;
  kind: 'join_team' | 'add_team';
  teamId: string;
  teamName: string;
  userId: string;
  name: string | null;
  email?: string | null;
  createdAt: number;
};

export type OrganisationPage = {
  organisation: {
    id: string;
    name: string;
    myRole: OrganisationRole;
    people: number;
    /** Restrict Members: the email domains a person must have to join its teams; empty (or absent from an older
     *  accounts) when anyone may. */
    domains?: string[];
    /** AI in Teams turned off: no AI in any of its teams' work (organisations.md "AI in Teams"). */
    noAi?: boolean;
    /** Its square logo (organisations.md "The organisation's logo"), or null; absent from an older accounts. */
    logo?: string | null;
  };
  teams: OrganisationTeam[];
  people: OrganisationPerson[];
  requests: OrganisationRequest[];
};

/** One row of Import From CSV as the file has it (organisations.md "Importing people from a CSV"): `row` is its line in
 *  the spreadsheet, the header being row 1. */
export type ImportRowInput = {
  row: number;
  firstName: string;
  lastName: string;
  email: string;
  team: string;
  role: string;
};

/** Why accounts skips a row. */
export type ImportSkipReason =
  | 'email_invalid'
  | 'team_missing'
  | 'team_not_found'
  | 'team_ambiguous'
  | 'role_invalid'
  | 'duplicate'
  | 'already_in_team'
  | 'email_domain_restricted'
  | 'team_full'
  | 'organisation_team_limit'
  | 'team_failed';

export type ImportRowOutcome = ImportRowInput & {
  outcome: 'add' | 'skip';
  /** The team as the organisation names it (or will), else the cell as typed. */
  teamName: string;
  newTeam: boolean;
  roleValue: TeamRole | null;
  reason?: ImportSkipReason;
  duplicateOf?: number;
  domain?: string;
};

/** The report, before anything is saved (`check`), and after (`done`, with each team's outcome). */
export type ImportReport = {
  rows: ImportRowOutcome[];
  counts: { add: number; teamsCreated: number; skipped: number };
  newTeams: string[];
};

export type ImportDone = ImportReport & {
  teams: { name: string; added: number; created: boolean; admins: string[] }[];
  failedTeams: string[];
  emailsSent: boolean;
  emailsFailed: number;
};

export type ImportPeopleInput = {
  rows: ImportRowInput[];
  createMissingTeams: boolean;
  /** Teams made even with Create Missing Teams off (the report's "Create <Team>"). */
  createTeams: string[];
  sendEmails: boolean;
  fileName: string;
};

/** A change's answer: what it made, or the account API's error code (teamErrorMessage words it). A taken organisation
 *  name names the organisation that holds it (`organisation_name_taken`), to ask it instead. */
export type TeamResult<T> =
  { ok: true; value: T } | { ok: false; error: string; organisation?: NamedOrganisation };

export type RemovedMember = { teamDeleted: boolean; removed: 'self' | 'invite' | 'member' };

export type AnsweredInvitation = {
  teamId: string;
  teamName: string;
  status: 'joined' | 'declined';
};

/** New Team's create call: in `organisationId` (its admins), on its own asking `joinOrganisationId` (a taken name's
 *  organisation), or in a new organisation named `organisation` (or after the team). */
export type NewTeamInput = {
  name: string;
  organisation?: string | null;
  /** Made in this organisation (its admins); without it, in a new one the maker runs. */
  organisationId?: string | null;
  /** Ask to Join: made on its own, with a request to this organisation's admins. */
  joinOrganisationId?: string | null;
  /** With no organisation named: made on its own, no organisation made (the welcome's empty field). */
  onItsOwn?: boolean;
};

/** A team's logos: its brand kit's, for light pages and for dark ones, and its own square logo (`own`, accounts.md
 *  "The team's logo"), any of them null. */
export type TeamLogos = { light: string | null; dark: string | null; own: string | null };

/** The logos the Explorer keeps, in its one request: each team's, and each organisation's square logo. */
export type SpaceLogos = {
  teams: Record<string, TeamLogos>;
  organisations: Record<string, string>;
};

/** Accounts' logos read through each logo's check: a team with no logo left is dropped, and so is an organisation. */
export function readTeamLogos(raw: unknown): SpaceLogos {
  const answer = (raw ?? {}) as { logos?: unknown; organisations?: unknown };
  const out: SpaceLogos = { teams: {}, organisations: {} };
  const { logos, organisations } = answer;
  if (logos && typeof logos === 'object') {
    for (const [teamId, value] of Object.entries(logos as Record<string, unknown>)) {
      const v = (value ?? {}) as { light?: unknown; dark?: unknown; own?: unknown };
      const light = isBrandLogo(v.light) ? v.light : null;
      const dark = isBrandLogo(v.dark) ? v.dark : null;
      const own = isSquareLogo(v.own) ? v.own : null;
      if (light || dark || own) out.teams[teamId] = { light, dark, own };
    }
  }
  if (organisations && typeof organisations === 'object') {
    for (const [id, url] of Object.entries(organisations as Record<string, unknown>)) {
      if (isSquareLogo(url)) out.organisations[id] = url;
    }
  }
  return out;
}

export type TeamsHost = {
  /** The person's teams with their member counts, and the invitations waiting for them. */
  myTeams: (signal?: AbortSignal) => Promise<MyTeams>;
  /** A team's members (and, for an admin, its join link), or null when the person is not in it. */
  team: (teamId: string, signal?: AbortSignal) => Promise<TeamDetails | null>;
  create: (input: NewTeamInput) => Promise<TeamResult<TeamRef>>;
  update: (
    teamId: string,
    patch: { name?: string; organisation?: string | null },
  ) => Promise<TeamResult<TeamRef & { organisation: string | null }>>;
  remove: (teamId: string) => Promise<TeamResult<null>>;
  invite: (
    teamId: string,
    input: { email: string; role: TeamRole },
  ) => Promise<TeamResult<TeamMember>>;
  setRole: (teamId: string, memberId: string, role: TeamRole) => Promise<TeamResult<null>>;
  /** Removes a member, withdraws or clears an invitation, or (one's own row) leaves. */
  removeMember: (teamId: string, memberId: string) => Promise<TeamResult<RemovedMember>>;
  /** Emails an open invitation again and starts its 28 days over (admins; not within 10 minutes of the last). */
  resendInvite: (teamId: string, memberId: string) => Promise<TeamResult<null>>;
  /** The person accepts that whoever they add to My Work sees and edits everything in it (accounts.md "Sharing My
   *  Work"): until this is sent nobody can be added. A host without it offers no People on My Work. */
  shareMyWork?: () => Promise<TeamResult<SharedMyWork>>;
  /** Turns the join link on, or makes a new one (the old stops working). */
  resetInviteLink: (teamId: string) => Promise<TeamResult<InviteLink>>;
  clearInviteLink: (teamId: string) => Promise<TeamResult<null>>;
  answer: (invitationId: string, accept: boolean) => Promise<TeamResult<AnsweredInvitation>>;
  /** The team's brand kit and whether the reader may change it (liveworkspace/docs/specs/003-accounts/brand-kit.md);
   *  a host without it has no Brand tab. */
  brandKit?: (teamId: string) => Promise<TeamResult<BrandKitAnswer>>;
  /** Saves the team's kit (admins), or removes it with null. */
  saveBrandKit?: (teamId: string, kit: BrandKit | null) => Promise<TeamResult<BrandKitAnswer>>;
  /** The person's own kit, My Work's Brand (brand-kit.md "Where people edit it", owner 2026-12-12): read and saved
   *  by its owner alone. A host without it has no Brand on My Work. */
  ownBrandKit?: () => Promise<TeamResult<BrandKitAnswer>>;
  saveOwnBrandKit?: (kit: BrandKit | null) => Promise<TeamResult<BrandKitAnswer>>;
  /** The logos of every team the person has joined that has one (its own, or its kit's), by team id, and the square
   *  logos of the organisations they run or are in, in one request (brand-kit.md "A team's logo is its icon"); a host
   *  without it draws every team with the team glyph and every organisation with its initials. */
  teamLogos?: (signal?: AbortSignal) => Promise<SpaceLogos>;
  /** Sets (a logo) or removes (null) a team's square logo: its admins and its organisation's (accounts.md "The team's
   *  logo"). */
  setTeamLogo?: (
    teamId: string,
    logo: string | null,
  ) => Promise<TeamResult<{ logo: string | null }>>;
  /** Sets or removes an organisation's square logo: its admins only. */
  setOrganisationLogo?: (
    organisationId: string,
    logo: string | null,
  ) => Promise<TeamResult<{ logo: string | null }>>;
  /** An organisation's page, or null when the reader is not in it (organisations.md "The API"). */
  organisation?: (organisationId: string, signal?: AbortSignal) => Promise<OrganisationPage | null>;
  renameOrganisation?: (organisationId: string, name: string) => Promise<TeamResult<null>>;
  /** Restrict Members: the whole list of allowed email domains, empty to lift it (its admins only). */
  setOrganisationDomains?: (
    organisationId: string,
    domains: string[],
  ) => Promise<TeamResult<{ domains: string[] }>>;
  setOrganisationAdmin?: (
    organisationId: string,
    userId: string,
    admin: boolean,
  ) => Promise<TeamResult<null>>;
  /** Moves a team the reader runs into the organisation they run. */
  addTeamToOrganisation?: (organisationId: string, teamId: string) => Promise<TeamResult<null>>;
  /** An organisation's admin joins a team they entered. */
  joinEnteredTeam?: (organisationId: string, teamId: string) => Promise<TeamResult<null>>;
  /** Asks to join a team in it, or (a team's admin) asks for the team to be added; `added` when it was at once. */
  requestForOrganisation?: (
    organisationId: string,
    kind: 'join_team' | 'add_team',
    teamId: string,
  ) => Promise<TeamResult<{ added: boolean }>>;
  answerOrganisationRequest?: (
    organisationId: string,
    requestId: string,
    accept: boolean,
  ) => Promise<TeamResult<null>>;
  /** The organisation named `query` exactly, and up to 8 whose name (or one of its words) starts with it, from 3
   *  characters: names only (organisations.md "Changing a team's organisation"). */
  searchOrganisations?: (
    query: string,
    signal?: AbortSignal,
  ) => Promise<{ exact: NamedOrganisation | null; matches: NamedOrganisation[] }>;
  /** Change Organisation: a new organisation named `name` with the team in it, or a request to `organisationId`'s
   *  admins (`moved` at once for one of them). */
  changeOrganisation?: (
    teamId: string,
    to: { name: string } | { organisationId: string },
  ) => Promise<TeamResult<{ moved: boolean; requestId: string | null }>>;
  /** Import From CSV's check (its admins): what would happen to each row; nothing is saved. */
  checkPeopleImport?: (
    organisationId: string,
    input: ImportPeopleInput,
  ) => Promise<TeamResult<ImportReport>>;
  /** Import From CSV: the rows that pass, checked again and applied a team at a time. */
  importPeople?: (
    organisationId: string,
    input: ImportPeopleInput,
  ) => Promise<TeamResult<ImportDone>>;
  /** AI in Teams: AI off in every one of its teams' work, or back on (its admins only). */
  setOrganisationAiOff?: (
    organisationId: string,
    off: boolean,
  ) => Promise<TeamResult<{ off: boolean }>>;
  /** Remove From Organisation: the team on its own; `deleted` when that organisation had no other team and closed. */
  removeFromOrganisation?: (
    teamId: string,
  ) => Promise<TeamResult<{ organisationId: string; deleted: boolean }>>;
  /** Dismisses one of the person's organisation notices. */
  dismissOrganisationNotice?: (noticeId: string) => Promise<TeamResult<null>>;
  /** Deletes an organisation left with no team, for its admins. */
  deleteOrganisation?: (organisationId: string) => Promise<TeamResult<null>>;
  /** Merge Organisations' choices: the other organisations the person runs, each with its teams and people counted,
   *  in one read (organisations.md "Merging organisations"). A host without it shows their names alone. */
  mergeChoices?: (organisationId: string, signal?: AbortSignal) => Promise<MergeChoice[]>;
  /** Absorbs `from` into `into`: its teams, admins and open requests move. */
  mergeOrganisations?: (into: string, from: string) => Promise<TeamResult<null>>;
  /** A team was made, joined, renamed, left or deleted: the host renews its token, so it names the teams anew. */
  onTeamsChanged?: () => void | Promise<void>;
};

const MESSAGES: Record<string, string> = {
  name_required: 'Give the team a name.',
  email_invalid: 'That doesn’t look like an email address.',
  already_invited: 'That address is already in the team, or invited.',
  member_limit_reached:
    'A free space holds up to 5 people, invitations included. Pro has no limit.',
  plan_unavailable: 'Couldn’t check this space’s plan just now. Try again in a moment.',
  my_work_not_shared: 'My Work isn’t shared yet. Accept what sharing it means first.',
  warning_not_accepted: 'My Work isn’t shared yet. Accept what sharing it means first.',
  owner_of_my_work: 'This is their My Work, so they’re always in it, as its admin.',
  my_work_fixed: 'That can’t be changed for someone’s My Work.',
  team_limit_reached: 'You can be in up to 50 teams.',
  last_admin: 'A team needs an admin. Make someone else an admin first.',
  admin_only: 'Only the team’s admins can do that.',
  logo_invalid:
    'That logo isn’t a picture we can keep. Choose a PNG, JPEG, WebP or SVG picture and crop it again.',
  logo_too_large:
    'That logo is too detailed to keep. Try a simpler picture, or zoom in on part of it.',
  not_in_organisation: 'The team isn’t in an organisation now.',
  email_domain_restricted:
    'That address isn’t on one of this organisation’s email domains, so it can’t join its teams.',
  domain_invalid: 'That isn’t an email domain. Use one like example.com.',
  domains_invalid: 'Those domains couldn’t be read. Try again.',
  too_many_domains: 'An organisation keeps 20 domains at most.',
  role_invalid: 'Choose Member or Admin.',
  email_unverified: 'Sign in with the invited address to answer this.',
  not_found: 'That’s no longer there. It may have changed elsewhere.',
  resend_too_soon: 'This invitation was just sent. Try again in a few minutes.',
  invite_limit_reached:
    'That’s more invitation emails than one person can send in a day (1,000). Try again tomorrow, or import with Send Email Invitations off.',
  invite_not_found: 'That invitation is no longer open. Invite the address again.',
  rate_limited: 'Too many tries just now. Wait a minute and try again.',
  signed_out: 'You’ve been signed out. Sign in again to carry on.',
  offline: 'Couldn’t reach liveworkspace. Check your connection and try again.',
  // New Team got no answer in time (accounts.md "When the accounts site doesn't answer"): it may exist, so never
  // "try again", which could make a second one. RefreshTeamsButton sits beside it.
  team_create_unconfirmed: 'The team may have been made. Refresh to check.',
  team_not_made: 'No team was made. You can create it now.',
  not_member: 'Only someone in the organisation can be one of its admins.',
  organisation_team_limit: 'An organisation can have up to 200 teams.',
  organisation_not_empty:
    'An organisation with a team in it can’t be deleted. Move or delete its teams first.',
  already_requested: 'That’s already been asked. An admin will answer it.',
  already_in_organisation: 'That team is already in this organisation.',
  already_member: 'You’re already in that team.',
  both_subscribed: 'Both organisations pay for Pro. Cancel one first, so nobody pays twice.',
  organisation_name_taken:
    'An organisation with this name already exists. Ask its admins to add this team.',
  organisation_invalid: 'That organisation can’t be found. Search for it again.',
  too_many_rows: 'Import up to 1,000 people at a time. Split the file and import each part.',
  rows_invalid: 'That file couldn’t be read. Start from the template and try again.',
};

/** The error New Team answers when the outcome is unknown, the one that offers Refresh. */
export const TEAM_CREATE_UNCONFIRMED = 'team_create_unconfirmed';

/** A change's refusal, in words. */
export function teamErrorMessage(error: string): string {
  return ownErrorWords(MESSAGES, error);
}

/** What an admin is told when answering someone's request to join a team: the 50 teams a person may be in are the
 *  requester's, never the admin's (accounts refuses `team_limit_reached` for the person being added). */
export function joinRequestErrorMessage(error: string, who: string | null): string {
  if (error !== 'team_limit_reached') return teamErrorMessage(error);
  return who
    ? `${who} is in 50 teams already, the most anyone can be in.`
    : 'They are in 50 teams already, the most anyone can be in.';
}

export class TeamsError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(`teams: ${status}`);
    this.name = 'TeamsError';
    this.status = status;
  }
}

export type TeamsHostOptions = {
  /** The account API, `/api/account` (liveworkspace.app) by default; `/api/workspace/account` through an app's
   *  router. */
  baseUrl?: string;
  fetch?: typeof fetch;
  /** The person's bearer (an app's access token). Without it the request carries this origin's cookie. */
  token?: () => Promise<string | null>;
  onTeamsChanged?: () => void | Promise<void>;
};

const id = encodeURIComponent;

export function createTeamsHost({
  baseUrl = '/api/account',
  fetch: doFetch,
  token,
  onTeamsChanged,
}: TeamsHostOptions = {}): TeamsHost {
  const base = withoutTrailingSlashes(baseUrl);

  async function send(
    path: string,
    method: string,
    body?: unknown,
    signal?: AbortSignal,
  ): Promise<Response> {
    const headers = new Headers();
    if (body !== undefined) headers.set('content-type', 'application/json');
    const bearer = token ? await token() : null;
    if (token && !bearer) return new Response(null, { status: 401 });
    if (bearer) headers.set('authorization', `Bearer ${bearer}`);
    return (doFetch ?? fetch)(`${base}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: bearer ? 'omit' : 'same-origin',
      signal,
    });
  }

  async function read<T>(path: string, signal?: AbortSignal): Promise<T> {
    const res = await send(path, 'GET', undefined, signal);
    if (!res.ok) throw new TeamsError(res.status);
    return (await res.json()) as T;
  }

  async function change<T>(
    path: string,
    method: string,
    body?: unknown,
    shape: (raw: unknown) => T = (raw) => raw as T,
    // The error for a 504 that names none (the router's own deadline): the change may have happened.
    timedOut = 'failed',
  ): Promise<TeamResult<T>> {
    let res: Response;
    try {
      res = await send(path, method, body);
    } catch {
      return { ok: false, error: 'offline' };
    }
    const raw = (await res.json().catch(() => null)) as { error?: unknown } | null;
    if (!res.ok) {
      const error =
        typeof raw?.error === 'string'
          ? raw.error
          : res.status === 401
            ? 'signed_out'
            : res.status === 504
              ? timedOut
              : // Named by its status, so it reads as its class (error-words.md).
                errorCodeForStatus(res.status);
      const named = (raw as { organisation?: unknown } | null)?.organisation as
        { id?: unknown; name?: unknown } | undefined;
      return typeof named?.id === 'string' && typeof named.name === 'string'
        ? { ok: false, error, organisation: { id: named.id, name: named.name } }
        : { ok: false, error };
    }
    return { ok: true, value: shape(raw) };
  }

  const none = () => null;

  return {
    myTeams: async (signal) => {
      const res = await read<MyTeams>('/teams', signal);
      return {
        teams: res.teams.map((t) => ({
          id: t.id,
          name: t.name,
          memberCount: t.memberCount,
          organisationId: t.organisationId ?? null,
          organisation: t.organisation ?? null,
          ...(t.role === 'admin' || t.role === 'member' ? { role: t.role } : {}),
          ...(t.myWorkOf ? { myWorkOf: t.myWorkOf } : {}),
        })),
        invitations: res.invitations,
        myWork: res.myWork ?? null,
        organisations: res.organisations ?? [],
        organisationInbox: {
          requests: res.organisationInbox?.requests ?? [],
          notices: res.organisationInbox?.notices ?? [],
        },
      };
    },
    organisation: async (organisationId, signal) => {
      try {
        return await read<OrganisationPage>(`/organisations/${id(organisationId)}`, signal);
      } catch (e) {
        if (e instanceof TeamsError && (e.status === 404 || e.status === 403)) return null;
        throw e;
      }
    },
    renameOrganisation: (organisationId, name) =>
      change(`/organisations/${id(organisationId)}`, 'PATCH', { name }, none),
    setOrganisationDomains: (organisationId, domains) =>
      change<{ domains: string[] }>(`/organisations/${id(organisationId)}/domains`, 'PUT', {
        domains,
      }),
    setOrganisationAdmin: (organisationId, userId, admin) =>
      admin
        ? change(`/organisations/${id(organisationId)}/admins`, 'POST', { userId }, none)
        : change(
            `/organisations/${id(organisationId)}/admins/${id(userId)}`,
            'DELETE',
            undefined,
            none,
          ),
    addTeamToOrganisation: (organisationId, teamId) =>
      change(`/organisations/${id(organisationId)}/teams`, 'POST', { teamId }, none),
    joinEnteredTeam: (organisationId, teamId) =>
      change(
        `/organisations/${id(organisationId)}/teams/${id(teamId)}/join`,
        'POST',
        undefined,
        none,
      ),
    requestForOrganisation: (organisationId, kind, teamId) =>
      change(`/organisations/${id(organisationId)}/requests`, 'POST', { kind, teamId }, (raw) => ({
        added: (raw as { added?: unknown } | null)?.added === true,
      })),
    answerOrganisationRequest: (organisationId, requestId, accept) =>
      change(
        `/organisations/${id(organisationId)}/requests/${id(requestId)}/${accept ? 'accept' : 'refuse'}`,
        'POST',
        undefined,
        none,
      ),
    searchOrganisations: async (query, signal) => {
      const found = await read<{ exact?: NamedOrganisation | null; matches?: NamedOrganisation[] }>(
        `/organisations/search?q=${id(query)}`,
        signal,
      );
      return { exact: found.exact ?? null, matches: found.matches ?? [] };
    },
    changeOrganisation: (teamId, to) =>
      change(`/teams/${id(teamId)}/organisation`, 'POST', to, (raw) => {
        const r = raw as { moved?: unknown; requestId?: unknown } | null;
        return {
          moved: r?.moved === true || 'name' in to,
          requestId: typeof r?.requestId === 'string' ? r.requestId : null,
        };
      }),
    checkPeopleImport: (organisationId, input) =>
      change<ImportReport>(`/organisations/${id(organisationId)}/import`, 'POST', {
        ...input,
        check: true,
      }),
    importPeople: (organisationId, input) =>
      change<ImportDone>(`/organisations/${id(organisationId)}/import`, 'POST', {
        ...input,
        check: false,
      }),
    setOrganisationAiOff: (organisationId, off) =>
      change<{ off: boolean }>(`/organisations/${id(organisationId)}/ai-off`, 'PUT', { off }),
    removeFromOrganisation: (teamId) =>
      change(`/teams/${id(teamId)}/organisation`, 'DELETE', undefined, (raw) => {
        const r = raw as { organisationId?: unknown; deleted?: unknown } | null;
        return {
          organisationId: typeof r?.organisationId === 'string' ? r.organisationId : '',
          deleted: r?.deleted === true,
        };
      }),
    dismissOrganisationNotice: (noticeId) =>
      change(`/organisations/notices/${id(noticeId)}/dismiss`, 'POST', undefined, none),
    deleteOrganisation: (organisationId) =>
      change(`/organisations/${id(organisationId)}`, 'DELETE', undefined, none),
    mergeChoices: async (organisationId, signal) =>
      (
        await read<{ choices?: MergeChoice[] }>(
          `/organisations/${id(organisationId)}/merge`,
          signal,
        )
      ).choices ?? [],
    mergeOrganisations: (into, from) =>
      change(`/organisations/${id(into)}/merge`, 'POST', { from }, none),
    team: async (teamId, signal) => {
      try {
        return await read<TeamDetails>(`/teams/${id(teamId)}/members`, signal);
      } catch (e) {
        if (e instanceof TeamsError && (e.status === 404 || e.status === 403)) return null;
        throw e;
      }
    },
    create: ({ name, organisation, organisationId, joinOrganisationId, onItsOwn }) =>
      change(
        '/teams',
        'POST',
        {
          name,
          organisation: organisation ?? null,
          ...(organisationId ? { organisationId } : {}),
          ...(joinOrganisationId ? { joinOrganisationId } : {}),
          ...(onItsOwn ? { onItsOwn: true } : {}),
        },
        (raw) => {
          const t = raw as { id: string; name: string };
          return { id: t.id, name: t.name };
        },
        TEAM_CREATE_UNCONFIRMED,
      ),
    update: (teamId, patch) =>
      change(`/teams/${id(teamId)}`, 'PATCH', patch, (raw) => {
        const t = raw as { id: string; name: string; organisation: string | null };
        return { id: t.id, name: t.name, organisation: t.organisation ?? null };
      }),
    remove: (teamId) => change(`/teams/${id(teamId)}`, 'DELETE', undefined, none),
    invite: (teamId, input) => change(`/teams/${id(teamId)}/members`, 'POST', input),
    setRole: (teamId, memberId, role) =>
      change(`/teams/${id(teamId)}/members/${id(memberId)}`, 'PATCH', { role }, none),
    removeMember: (teamId, memberId) =>
      change(`/teams/${id(teamId)}/members/${id(memberId)}`, 'DELETE', undefined, (raw) => {
        const r = raw as RemovedMember;
        return { teamDeleted: r.teamDeleted === true, removed: r.removed };
      }),
    resendInvite: (teamId, memberId) =>
      change(`/teams/${id(teamId)}/members/${id(memberId)}/resend`, 'POST', undefined, none),
    resetInviteLink: (teamId) => change(`/teams/${id(teamId)}/invite-link`, 'POST'),
    shareMyWork: () => change<SharedMyWork>('/my-work/share', 'POST', { accepted: true }),
    clearInviteLink: (teamId) =>
      change(`/teams/${id(teamId)}/invite-link`, 'DELETE', undefined, none),
    answer: (invitationId, accept) =>
      change(
        `/invitations/${id(invitationId)}/${accept ? 'accept' : 'decline'}`,
        'POST',
        undefined,
        (raw) => {
          const r = raw as AnsweredInvitation;
          return { teamId: r.teamId, teamName: r.teamName, status: r.status };
        },
      ),
    brandKit: (teamId) => change(`/teams/${id(teamId)}/brand-kit`, 'GET', undefined, brandAnswer),
    saveBrandKit: (teamId, kit) =>
      kit
        ? change(`/teams/${id(teamId)}/brand-kit`, 'PUT', { kit }, brandAnswer)
        : change(`/teams/${id(teamId)}/brand-kit`, 'DELETE', undefined, brandAnswer),
    ownBrandKit: () => change('/brand-kit', 'GET', undefined, brandAnswer),
    saveOwnBrandKit: (kit) =>
      kit
        ? change('/brand-kit', 'PUT', { kit }, brandAnswer)
        : change('/brand-kit', 'DELETE', undefined, brandAnswer),
    teamLogos: async (signal) => readTeamLogos(await read('/brand-kit/team-logos', signal)),
    setTeamLogo: (teamId, logo) =>
      change(
        `/teams/${id(teamId)}/logo`,
        logo ? 'PUT' : 'DELETE',
        logo ? { logo } : undefined,
        logoAnswer,
      ),
    setOrganisationLogo: (organisationId, logo) =>
      change(
        `/organisations/${id(organisationId)}/logo`,
        logo ? 'PUT' : 'DELETE',
        logo ? { logo } : undefined,
        logoAnswer,
      ),
    onTeamsChanged,
  };
}

// A logo save's answer: the logo now kept, or none.
const logoAnswer = (raw: unknown): { logo: string | null } => {
  const logo = (raw as { logo?: unknown } | null)?.logo;
  return { logo: isSquareLogo(logo) ? logo : null };
};

// A kit as accounts answered it, read through the kit's parser: the tab holds a valid kit or none.
const brandAnswer = (raw: unknown): BrandKitAnswer => {
  const r = (raw ?? {}) as { kit?: unknown; canEdit?: unknown };
  return { kit: parseBrandKit(r.kit), canEdit: r.canEdit === true };
};
