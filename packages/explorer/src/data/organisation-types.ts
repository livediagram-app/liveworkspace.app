// The shapes the account API answers of an organisation (liveworkspace/docs/specs/003-accounts/organisations.md): its
// page, its people and requests, and Import From CSV. Read through ./teams.ts, whose host sends the changes.

import type { TeamRole } from './teams';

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
    /** Community publishing turned off: no file in its teams can be in the Community (organisations.md "Community
     *  publishing"). Absent from an older accounts, which has no switch. */
    communityOff?: boolean;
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
