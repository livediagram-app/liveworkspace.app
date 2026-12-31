// liveplanner's GitHub App settings and limits (docs/specs/026-plan/github-pull-requests.md "The App", "Limits";
// blueprint "Part 2" "Configuration"). The feature is on only with every secret set and the GITHUB_LINKS namespace
// bound; otherwise `githubConfig` is null and every GitHub door answers 404, logging nothing.
// What every product's App shares (its secrets, limits on GitHub's own calls, the callback's path) is
// @liveworkspace/github-app's.
import { githubAppOf, type GithubApp } from '@liveworkspace/github-app';
import type { Env } from '../types';

/** The repositories one plan connects. */
export const REPOSITORIES_MAX = 20;
/** The plans one repository connects to: bounds a delivery's fan-out. */
export const PLANS_PER_REPOSITORY_MAX = 20;
/** The plans an uninstall reaches. */
export const INSTALLATION_PLANS_MAX = 100;
/** The live states a plan keeps; the oldest goes past it. */
export const CONNECT_STATES_MAX = 20;

export type GithubConfig = GithubApp & { links: KVNamespace };

/** The App's settings, or null when any is missing: the feature off. */
export function githubConfig(env: Partial<Env>): GithubConfig | null {
  const app = githubAppOf(env, 'liveplanner');
  const { GITHUB_LINKS: links } = env;
  return app && links ? { ...app, links } : null;
}
