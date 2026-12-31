// livediagram's own GitHub App (docs/specs/027-repositories/github-diagrams.md "The App"): its settings, off while any
// is missing, and the numbers this feature runs by ("Limits"). What every product's App shares is
// @liveworkspace/github-app's.
import { githubAppOf, type GithubApp } from '@liveworkspace/github-app';
import { sealKeyBytes } from '@liveworkspace/api-kit/sealed';
import { appBaseUrl } from '../email/client';
import type { Env } from '../types';

/** An unlock nobody has touched for this long is released, its edits kept in History. */
export const UNLOCK_IDLE_MS = 60 * 60 * 1000;
/** The versions holding edits that were not merged a diagram keeps in History. */
export const EDIT_SNAPSHOTS_MAX = 5;
/** How long after a diagram locked what somebody had not saved by then is still taken into History: long enough for a
 *  laptop closed overnight. It never reaches the diagram, so a long wait opens nothing. */
export const LATE_EDITS_MS = 24 * 60 * 60 * 1000;
/** The versions of unsaved edits History keeps: from one person for one lock (their other tabs and devices), and in all. */
export const LATE_EDITS_EACH_MAX = 3;
export const LATE_EDITS_MAX = 10;
/** How often the holder's activity is written down. */
export const ACTIVITY_WRITE_MS = 60_000;
/** How long making a pull request may take before the diagram is its holder's to edit again. Longer than a slow
 *  GitHub (about ten calls), short enough that a crash frees the diagram. */
export const LOCKING_MAX_MS = 2 * 60 * 1000;
/** How often a repository that keeps a diagram is read again with no webhook. */
export const REPOSITORY_RECHECK_MS = 60 * 60 * 1000;
/** The largest mirror file read. */
export const GITHUB_FILE_MAX_BYTES = 8 * 1024 * 1024;
/** The largest livediagram.toml read. */
export const LINK_FILE_MAX_BYTES = 64 * 1024;
/** The most mirror files read in one repository. */
export const GITHUB_FILES_MAX = 200;
/** The most repositories one installation connects. */
export const GITHUB_REPOSITORIES_MAX = 100;
/** The most people who connect one installation. */
export const GITHUB_CONNECTIONS_MAX = 20;
/** A sync that failed is tried again after this, doubling up to SYNC_RETRY_MAX_MS. */
export const SYNC_RETRY_MS = 30_000;
export const SYNC_RETRY_MAX_MS = 60 * 60 * 1000;
/** A sync asked again soon: GitHub still working out a merge, or a diagram whose pull request is being made. */
export const SYNC_SOON_MS = 5_000;
/** How often a look at the GitHub page may ask again whether a diagram's space has Pro. */
export const TIER_RECHECK_MS = 60_000;
/** How many times "soon" is asked before the answer in hand is taken. */
export const SYNC_SOON_TRIES = 3;
/** How many trips to GitHub one person may have open at once; the oldest goes. */
export const GITHUB_STATES_MAX = 10;
/** The binder cookie's name before its state's hash. */
export const GITHUB_COOKIE_PREFIX = 'ld_github_';

export type GithubKeepConfig = { app: GithubApp; tokenKey: string };

const LOCAL = /^http:\/\/localhost(?::\d+)?$/;

type ConfigEnv = Pick<
  Env,
  | 'GITHUB_INSTALLATION'
  | 'GITHUB_APP_ID'
  | 'GITHUB_APP_SLUG'
  | 'GITHUB_APP_PRIVATE_KEY'
  | 'GITHUB_APP_CLIENT_ID'
  | 'GITHUB_APP_CLIENT_SECRET'
  | 'GITHUB_WEBHOOK_SECRET'
  | 'GITHUB_TOKEN_KEY'
  | 'GITHUB_API_URL'
  | 'GITHUB_WEB_URL'
  | 'APP_BASE_URL'
>;

/** The App, or null when any setting is missing or the sealing key is not 32 bytes: the feature off. */
export function githubKeepConfig(env: ConfigEnv): GithubKeepConfig | null {
  // A stand-in GitHub only ever where this app itself is on localhost: a deployed Worker sends tokens to GitHub alone.
  const local = LOCAL.test(env.APP_BASE_URL ?? '');
  const app = githubAppOf(
    env,
    'livediagram',
    local ? { api: env.GITHUB_API_URL, web: env.GITHUB_WEB_URL } : {},
  );
  if (!app || !env.GITHUB_INSTALLATION || !env.GITHUB_TOKEN_KEY) return null;
  return sealKeyBytes(env.GITHUB_TOKEN_KEY) ? { app, tokenKey: env.GITHUB_TOKEN_KEY } : null;
}

/** This livediagram's own origin, as links and `host` in a link file name it. */
export const githubOrigin = (env: Pick<Env, 'APP_BASE_URL'>): string => appBaseUrl(env as Env);
