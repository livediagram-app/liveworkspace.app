// Diagrams kept in GitHub on the wire (docs/specs/027-repositories/github-diagrams.md): where a diagram stands, what
// a person may see of it, their connections, and the refusals.

/** `locked`: main's version. `editing`: one person holds it. `review`: its pull request waits. `clash`: that pull
 *  request conflicts with main. `file_problem`: main's file can't be read, so the last good version stays. */
export const GITHUB_KEEP_STATES = ['locked', 'editing', 'review', 'clash', 'file_problem'] as const;
export type GithubKeepState = (typeof GITHUB_KEEP_STATES)[number];

/** What is wrong with a kept diagram's file. `too_large`: the version on screen can't be kept in History first, so
 *  it isn't replaced. */
export const GITHUB_FILE_PROBLEMS = [
  'not_json',
  'not_a_diagram',
  'other_diagram',
  'file_too_large',
  'deleted',
  'duplicate',
  'too_large',
] as const;
export type GithubFileProblemKind = (typeof GITHUB_FILE_PROBLEMS)[number];

/** A diagram's read carries this when it is kept in GitHub, so the editor's first paint and the CLI know. */
export type GithubKeepSummary = { state: GithubKeepState };

/** One changed tab, as the panel lists it: the names of at most a few of its changed elements. */
export type GithubTabChange = {
  tab: string;
  kind: 'added' | 'removed' | 'changed' | 'renamed';
  added: string[];
  removed: string[];
  changed: string[];
  // How many elements changed in all; the lists above are cut short.
  total: number;
};

export type GithubKeepView = {
  state: GithubKeepState;
  // The pull request is being made right now.
  locking: boolean;
  // The three below are absent for a reader who may not see a private repository's names.
  repository?: { name: string; url: string; private: boolean };
  branch?: string;
  file?: { path: string; url: string };
  pull?: {
    number: number;
    title: string;
    url: string;
    by: string;
    byYou: boolean;
    openedAt: number;
  };
  holder?: { name: string; since: number; you: boolean };
  // Main's file as it stands: who last changed it, said only of a clash, and when. `ahead`: it changed since this edit or pull request began.
  main?: { by: string | null; at: number | null; ahead: boolean };
  problem?: {
    kind: GithubFileProblemKind;
    line: number | null;
    by: string | null;
    at: number | null;
    url?: string;
  };
  // What the holder changed, or what the waiting pull request changes; only for those who may edit.
  changes?: GithubTabChange[];
  // To the holder: whether locking now would send nothing. Not the same as no `changes`, which leave out the order of
  // the tabs and the deck, and name what a waiting pull request already holds.
  unchanged?: boolean;
  // What last happened here, for the toast an open editor shows once.
  notice?: GithubKeepNotice;
  // Whether this person may try to unlock (an Editor of the whole diagram, signed in); GitHub has the last word.
  mayUnlock: boolean;
  // Their GitHub sign-in, once made: null before.
  login: string | null;
};

export type GithubKeepNotice = {
  id: string;
  kind: 'merged' | 'closed' | 'idle' | 'main_changed';
  at: number;
  pull?: number;
};

/** Why a move was refused, as `{ error, message }`. */
export const GITHUB_KEEP_ERRORS = [
  'github_sign_in',
  'github_no_push',
  'github_unavailable',
  'github_refused',
  'github_held',
  'github_file_problem',
  'github_not_holder',
  'github_busy',
  'github_needs_pro',
  'github_late',
  'kept_in_github',
] as const;
export type GithubKeepError = (typeof GITHUB_KEEP_ERRORS)[number];

export type GithubKeepRefusal = {
  error: GithubKeepError;
  message: string;
  // Who GitHub says is asking (`github_no_push`), and who holds it (`github_held`).
  login?: string;
  holder?: string;
};

/** The answer of every move: where the diagram stands now. */
export type GithubKeepResponse = { github: GithubKeepView | null };

/** `POST /api/documents/<id>/github/late`: what became of edits not saved when the diagram locked. `history`: a
 *  version there holds them. `same`: they changed nothing. `open`: this person isn't locked out of it. */
export type GithubLateResponse = { kept: 'history' | 'same' | 'open' };

/** Why a diagram a repository lists did not lock. */
export const GITHUB_NOT_KEPT_REASONS = [
  'no_access',
  'needs_pro',
  'no_file',
  'file_problem',
  'other_repository',
  'shared_tab',
] as const;
export type GithubNotKeptReason = (typeof GITHUB_NOT_KEPT_REASONS)[number];

/** Why a repository locks nothing: its link file is missing, doesn't put it in charge, or can't be used. */
export const GITHUB_LINK_STATES = [
  'waiting',
  'in_charge',
  'no_link_file',
  'not_in_charge',
  'other_host',
  'unreadable',
  'too_many_files',
] as const;
export type GithubLinkState = (typeof GITHUB_LINK_STATES)[number];

export type GithubRepositoryView = {
  id: number;
  name: string;
  private: boolean;
  branch: string;
  link: GithubLinkState;
  // What is wrong with livediagram.toml, in the CLI's words (`unreadable`).
  linkError?: string;
  diagrams: {
    // Absent for a diagram this person may not manage: only that there is one is said.
    id?: string;
    name?: string;
    state?: GithubKeepState;
    pull?: number;
    reason?: GithubNotKeptReason;
    // The space that needs Pro (`p:<id>` or `t:<id>`), which the page's offer is for (`needs_pro`).
    space?: string;
  }[];
};

export type GithubConnectionView = {
  installationId: number;
  account: string;
  connectedAt: number;
  // GitHub's page for this installation, where its repositories are chosen.
  manageUrl: string;
  repositories: GithubRepositoryView[];
};

/** `GET /api/github`. */
export type GithubAccountResponse = {
  login: string | null;
  connections: GithubConnectionView[];
  // The space that needs Pro before this person may connect from here (`p:<id>` or `t:<id>`): that of the diagram named in `?document=`,
  // or their own. Absent when they may connect, and when the plan can't be read.
  needsPro?: string;
};

/** `POST /api/github/connect` and `/sign-in`: where to send the person. */
export type GithubStartResponse = { url: string };

/** How a trip to GitHub ended, on the page it came back to: `#github=<outcome>`. */
export const GITHUB_OUTCOMES = [
  'connected',
  'signed-in',
  'requested',
  'failed',
  'no-push',
  'needs-pro',
] as const;
export type GithubOutcome = (typeof GITHUB_OUTCOMES)[number];

/** The room's word that a kept diagram's standing changed: open editors read it again. */
export const GITHUB_KEEP_CHANGED_OP = 'github-keep-changed';

/** The longest pull request title sent; GitHub's own limit is 256. */
export const GITHUB_PULL_TITLE_MAX = 200;
