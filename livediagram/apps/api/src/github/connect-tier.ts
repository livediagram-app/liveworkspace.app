// Whether Connect is open where a person presses it (docs/specs/027-repositories/github-diagrams.md "Pro"). Connecting is
// a person's own act and Pro is a space's, so what is asked is the space of the diagram Connect is pressed from, for
// anyone in that space, and the person's own space everywhere else: from no diagram, or from one that only reached them
// by a link, whose space's tier is never told. A plan that can't be read is no reason to refuse: connecting locks
// nothing by itself, and the sync waits for the same answer before it does.
import { personScope } from '@liveworkspace/subscription';
import type { Env } from '../types';
import { connectorAccess } from './connector-access';
import { keepIncluded } from './keep-tier';

export const CONNECT_NEEDS_PRO = {
  error: 'github_needs_pro',
  message:
    'This space is on Free. Keeping diagrams in GitHub, locked and changed by pull request, comes with Pro.',
} as const;

/** The space that needs Pro before this person may connect from here; null when they may. */
export async function connectNeedsPro(
  env: Env,
  personId: string,
  documentId: string | null,
): Promise<string | null> {
  const tier = keepIncluded(env);
  if (!tier.on) return null;
  const head =
    documentId === null
      ? 'outside'
      : await connectorAccess(env, personId, tier.of).spaceOf(documentId);
  if (head === 'unknown') return null;
  const included = await (head === 'outside' ? tier.ofScope(personScope(personId)) : tier.of(head));
  return included && !included.yes ? included.space : null;
}

/** The diagram a trip comes back to, which is the one Connect was pressed from. */
export const documentOf = (returnTo: string): string | null =>
  /^\/document\/([\w-]+)$/.exec(returnTo)?.[1] ?? null;
