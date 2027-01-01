// Teams, run in the Explorer (liveworkspace/docs/specs/004-index/one-explorer.md "Teams are run in the Explorer"): the person's
// teams and the invitations waiting for them, one team's members and join link, and every change to a team. They
// are liveworkspace accounts' routes (liveworkspace/docs/specs/003-accounts/accounts.md "The API"), the same team in every app. The host
// hands them over as a `TeamsHost`, built here once for every host: on liveworkspace.app by the session cookie, on an
// app's address and in an editor through the app's router (`/api/workspace/account`) by the app's access token.

import { myWorkOwner } from '@liveworkspace/api-schema/my-work';
import type { BrandKit, BrandKitAnswer } from '@liveworkspace/settings/brand-kit';
import type { TeamRef } from '../types';
import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';
import type {
  OrganisationRef,
  MergeChoice,
  OrganisationPage,
  ImportReport,
  ImportDone,
  ImportPeopleInput,
} from './organisation-types';
export type {
  OrganisationRole,
  OrganisationRef,
  MergeChoice,
  OrganisationTeam,
  OrganisationPerson,
  OrganisationRequest,
  OrganisationPage,
  ImportRowInput,
  ImportSkipReason,
  ImportRowOutcome,
  ImportReport,
  ImportDone,
  ImportPeopleInput,
} from './organisation-types';

export { joinRequestErrorMessage, teamErrorMessage } from './team-errors';
export { TEAM_CREATE_UNCONFIRMED } from './team-unconfirmed';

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
    /** Made for a person when they signed up (own-space.md "The mark"): it can't be deleted or put in an organisation. */
    madeForPerson?: boolean;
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
  /** The person's own space (liveworkspace/docs/specs/003-accounts/own-space.md), never among `teams`; null (or absent,
   *  from an older accounts) while it is still the My Work it was. */
  own?: OwnSpace | null;
  /** They have no space of their own (ending-a-space.md): with `own` null alone, theirs isn't converted. */
  noOwn?: boolean;
  /** Where their new files go when nothing says where: `id` null is their own. `ask`: they are out of the one they had. */
  defaultSpace?: DefaultSpace;
  /** The organisations the person is in (a team of theirs is in it, or they run it), with their role in each. */
  organisations?: OrganisationRef[];
  /** What waits on them from organisations: requests to answer and notices (none from an older accounts). */
  organisationInbox?: OrganisationInbox;
};

/** The person's own space as accounts' list answers it. `renamed` until they have been told of the name it took. */
export type OwnSpace = {
  id: string;
  name: string;
  /** Theirs in it: an admin of it may have made them a member. */
  role: TeamRole;
  memberCount: number;
  invitedCount: number;
  renamed: boolean;
};

export type DefaultSpace = { id: string | null; ask: boolean };

/** What someone chose as they delete or leave a space (ending-a-space.md). `files`, of their own space alone. */
export type SpaceEnding = {
  files?: 'move' | 'delete';
  /** For `move`: the space they go to. */
  to?: string;
  /** For `delete`: how many they were told. */
  count?: number;
  /** And how many of those other people may have made, where there are any. */
  unknown?: number;
  /** Their new default space, where this was it. */
  defaultSpaceId?: string;
};

export type SharedMyWork = { id: string; members: number; invited: number };

/** A change's answer: what it made, or the account API's error code (teamErrorMessage words it). A taken organisation
 *  name names the organisation that holds it (`organisation_name_taken`), to ask it instead. */
export type TeamResult<T> =
  { ok: true; value: T } | { ok: false; error: string; organisation?: NamedOrganisation };

/** Whether a space was made for a person when they signed up (own-space.md "The mark"), and is an ordinary one: accounts
 *  says whose My Work one is while it isn't (`myWorkOf`). */
export function isMadeForPerson(
  team: Pick<TeamDetails['team'], 'id' | 'madeForPerson'>,
  mine: MyTeams | null,
): boolean {
  if (team.madeForPerson) return true;
  if (myWorkOwner(team.id) === null) return false;
  if (mine?.own?.id === team.id) return true;
  const listed = mine?.teams.find((t) => t.id === team.id);
  return listed !== undefined && !listed.myWorkOf;
}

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

/** Whose AI key a space has, by company. */
export type SpaceAiKeyCompany = 'Anthropic' | 'OpenAI';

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
  remove: (teamId: string, ending?: SpaceEnding) => Promise<TeamResult<null>>;
  /** Sets where the person's new files go: null for their own space. A host without it offers no choice. */
  setDefaultSpace?: (spaceId: string | null) => Promise<TeamResult<null>>;
  invite: (
    teamId: string,
    input: { email: string; role: TeamRole },
  ) => Promise<TeamResult<TeamMember>>;
  setRole: (teamId: string, memberId: string, role: TeamRole) => Promise<TeamResult<null>>;
  /** Removes a member, withdraws or clears an invitation, or (one's own row) leaves. */
  removeMember: (
    teamId: string,
    memberId: string,
    ending?: Pick<SpaceEnding, 'defaultSpaceId'>,
  ) => Promise<TeamResult<RemovedMember>>;
  /** Emails an open invitation again and starts its 28 days over (admins; not within 10 minutes of the last). */
  resendInvite: (teamId: string, memberId: string) => Promise<TeamResult<null>>;
  /** The person accepts that whoever they add to My Work sees and edits everything in it (accounts.md "Sharing My
   *  Work"): until this is sent nobody can be added. A host without it offers no People on My Work. */
  shareMyWork?: () => Promise<TeamResult<SharedMyWork>>;
  /** The person has read what their own space is called now (own-space.md "Its name"): the notice isn't shown again. */
  ownSpaceNameSeen?: () => Promise<TeamResult<null>>;
  /** The company of the AI key `spaceId` has, or null for none or a space whose keys can't be read: whoever adds people
   *  there is told they can use it (ai-keys.md "What adding a key says"). Never a key. */
  spaceAiKey?: (spaceId: string) => Promise<SpaceAiKeyCompany | null>;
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
  /** Community Publishing: its teams' files kept out of the Community, or let back in (its admins only). */
  setOrganisationCommunityOff?: (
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

// What nobody needs until they act, or open an organisation's page or a dialog: data/team-calls.ts, out of the Explorer's
// first load (site.md "Performance and limits").
const READS = [
  'organisation',
  'searchOrganisations',
  'mergeChoices',
  'spaceAiKey',
  'teamLogos',
] as const satisfies readonly (keyof TeamsHost)[];
const CHANGES = [
  'renameOrganisation',
  'setOrganisationDomains',
  'setOrganisationAdmin',
  'addTeamToOrganisation',
  'joinEnteredTeam',
  'requestForOrganisation',
  'answerOrganisationRequest',
  'changeOrganisation',
  'checkPeopleImport',
  'importPeople',
  'setOrganisationAiOff',
  'setOrganisationCommunityOff',
  'removeFromOrganisation',
  'dismissOrganisationNotice',
  'deleteOrganisation',
  'mergeOrganisations',
  'create',
  'update',
  'remove',
  'setDefaultSpace',
  'invite',
  'setRole',
  'removeMember',
  'resendInvite',
  'resetInviteLink',
  'shareMyWork',
  'ownSpaceNameSeen',
  'clearInviteLink',
  'answer',
  'brandKit',
  'saveBrandKit',
  'ownBrandKit',
  'saveOwnBrandKit',
  'setTeamLogo',
  'setOrganisationLogo',
] as const satisfies readonly (keyof TeamsHost)[];
type Later = (typeof READS | typeof CHANGES)[number];
export type LaterCalls = Required<Pick<TeamsHost, Later>>;
/** How the host sends one of accounts' calls, and reads one. */
export type Send = (
  path: string,
  method: string,
  body?: unknown,
  signal?: AbortSignal,
) => Promise<Response>;
export type Read = <T>(path: string, signal?: AbortSignal) => Promise<T>;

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

  // Every other call, from its own chunk with the first that is made.
  let loading: Promise<LaterCalls> | null = null;
  const load = () =>
    (loading ??= import('./team-calls').then(
      (m) => m.laterCalls(send, read),
      (error: unknown) => {
        loading = null;
        throw error;
      },
    ));
  const later =
    (name: Later) =>
    async (...sent: unknown[]) => {
      const calls = await load().catch((error: unknown) => {
        // A read fails as one that never arrived; a change answers that it wasn't made.
        if ((READS as readonly string[]).includes(name)) throw error;
        return null;
      });
      if (!calls) return { ok: false, error: 'offline' };
      return (calls[name] as (...args: unknown[]) => unknown)(...sent);
    };

  return {
    ...(Object.fromEntries(
      [...READS, ...CHANGES].map((name) => [name, later(name)]),
    ) as LaterCalls),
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
        own: res.own
          ? {
              id: res.own.id,
              name: res.own.name,
              role: res.own.role === 'member' ? 'member' : 'admin',
              memberCount: res.own.memberCount,
              invitedCount: res.own.invitedCount,
              renamed: res.own.renamed === true,
            }
          : null,
        noOwn: res.noOwn === true,
        defaultSpace: res.defaultSpace ?? { id: null, ask: false },
        organisations: res.organisations ?? [],
        organisationInbox: {
          requests: res.organisationInbox?.requests ?? [],
          notices: res.organisationInbox?.notices ?? [],
        },
      };
    },
    team: async (teamId, signal) => {
      try {
        return await read<TeamDetails>(`/teams/${id(teamId)}/members`, signal);
      } catch (e) {
        if (e instanceof TeamsError && (e.status === 404 || e.status === 403)) return null;
        throw e;
      }
    },
    onTeamsChanged,
  };
}
