// A person's GitHub connections ended, all or one (docs/specs/027-repositories/github-diagrams.md "Connecting"): the
// installation lets go of the diagrams only they brought, then their own store forgets it, so a failure in between
// leaves something to try again rather than a lock with nobody behind it.
import { personStore } from '../person-client';
import type { Env } from '../types';
import { githubInstallation } from './installation-client';

export async function disconnectGithub(env: Env, personId: string, only?: number): Promise<number> {
  if (!env.GITHUB_INSTALLATION) return 0;
  const store = personStore(env, personId);
  const { installations } = await store.githubAccount();
  const ending = only === undefined ? installations : installations.filter((id) => id === only);
  for (const id of ending) {
    await githubInstallation(env, id)?.disconnect(personId);
    await store.removeGithubInstallation(id);
  }
  return ending.length;
}
