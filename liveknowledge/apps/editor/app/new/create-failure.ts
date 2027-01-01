// The card a failed create on /new shows (docs/specs/007-editor/new-document-route.md "Placement
// rides the create"). A refused placement will not clear on a retry, so it says why and offers
// another place; any other failure keeps the connection copy and Try again.

import { PICK_DEFAULT_SPACE } from '@liveworkspace/index-client';
import { isPlacementRejection, type PlacementRejection } from '@liveknowledge/api-schema';
import { MAX_KNOWLEDGEBASE_PAGES } from '@liveknowledge/document';
import { ApiError } from '@/lib/api-client';

export type CreateFailure = {
  // `retry` re-runs the same create; `choose` reopens /new without the refused placement; `explorer` goes back to the
  // Explorer, for a refusal no retry or other place clears.
  action: 'retry' | 'choose' | 'explorer';
  eyebrow: string;
  title: string;
  message: string;
  actionLabel: string;
};

const PLACEMENT_MESSAGES: Record<PlacementRejection, string> = {
  team_forbidden:
    'You’re not a member of that team, so the knowledgebase can’t be filed in its library.',
  folder_not_found: 'That folder no longer exists, or isn’t yours.',
  folder_scope_mismatch: 'That folder belongs to a different space from the one you chose.',
  placement_invalid: 'That isn’t a place a knowledgebase can be filed.',
};

const CONNECTION_FAILURE: CreateFailure = {
  action: 'retry',
  eyebrow: 'Connection error',
  title: 'Couldn’t create the knowledgebase',
  message:
    'We couldn’t reach the server to create your knowledgebase. Check your connection and try again.',
  actionLabel: 'Try again',
};

// A knowledgebase made with more pages than one holds (docs/specs/030-knowledgebase/tiers.md): never the connection,
// since a retry is refused again.
const PAGES_FULL: CreateFailure = {
  action: 'explorer',
  eyebrow: 'Too many pages',
  title: 'Couldn’t create the knowledgebase',
  message: `A knowledgebase holds ${MAX_KNOWLEDGEBASE_PAGES.toLocaleString('en-US')} pages at most.`,
  actionLabel: 'Back to Explorer',
};

// They closed "Where Should New Files Go?" without picking: nothing was sent wrong and nothing is
// made. Try again asks again (liveworkspace/docs/specs/003-accounts/ending-a-space.md).
const NOT_PICKED: CreateFailure = {
  action: 'retry',
  eyebrow: 'No space picked',
  title: 'Your knowledgebase wasn’t made',
  message: 'Pick where new files go, and it’s made there.',
  actionLabel: 'Pick a Space',
};

export function createFailureCopy(error: unknown): CreateFailure {
  if ((error as { code?: unknown } | null)?.code === PICK_DEFAULT_SPACE) return NOT_PICKED;
  const code = error instanceof ApiError ? error.code : null;
  if (code === 'page_limit') return PAGES_FULL;
  if (!isPlacementRejection(code)) return CONNECTION_FAILURE;
  return {
    action: 'choose',
    eyebrow: 'Placement refused',
    title: 'Couldn’t file the knowledgebase there',
    message: PLACEMENT_MESSAGES[code],
    actionLabel: 'Choose another place',
  };
}

// The ids a create writes under. Minted once per attempt and kept for its Retry: a create that
// reached the server but whose answer was lost would, retried under fresh ids, make a second
// document. Retried under the same ids, the api takes it as the re-commit of an id the caller
// already owns (docs/specs/007-editor/new-document-route.md "Retry").
export type CreateIds = { documentId: string; tabId: string };

export function createIdsFor(retrying: CreateIds | null): CreateIds {
  return retrying ?? { documentId: crypto.randomUUID(), tabId: crypto.randomUUID() };
}
