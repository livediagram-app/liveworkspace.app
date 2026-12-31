// A signed delivery read down to the only thing it is trusted for: which installation, and which of its repositories
// to read again (docs/specs/027-repositories/github-diagrams.md "No lost work"). Nothing a payload says about a file,
// a branch or a pull request is acted on.
import { field, githubId } from '@liveworkspace/github-app';
import type { InstallationHint } from './github-installation';

/** What a delivery asks to be looked at again, or null for one that asks nothing. */
export function readHint(
  event: string,
  delivery: string,
  payload: unknown,
): InstallationHint | null {
  const installationId = githubId(field(field(payload, 'installation'), 'id'));
  if (installationId === undefined) return null;
  const hint = (repositories: number[] | 'all', reach: boolean): InstallationHint => ({
    delivery,
    installationId,
    repositories,
    reach,
  });
  const repository = field(payload, 'repository');
  const id = githubId(field(repository, 'id'));
  switch (event) {
    case 'push': {
      // The default branch alone: another branch's push reaches a waiting pull request as `pull_request`.
      const branch = field(repository, 'default_branch');
      const ours = typeof branch === 'string' && field(payload, 'ref') === `refs/heads/${branch}`;
      return ours && id !== undefined ? hint([id], false) : null;
    }
    case 'pull_request':
      return id === undefined ? null : hint([id], false);
    case 'installation':
    case 'installation_repositories':
      return hint([], true);
    default:
      return null;
  }
}
