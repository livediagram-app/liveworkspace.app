// livemanage as the shared agent verbs name it (@liveworkspace/agent-verbs): its words, and its library sweep, addresses
// and refusals bound to them.
import { ApiError, type ApiClient } from '@liveworkspace/api-client';
import type { PersonDTO, PersonSummary } from '@livemanage/api-schema';
import { createAddressing } from '@liveworkspace/agent-verbs/addressing';
import { createApiRefusal, type ApiRefusal } from '@liveworkspace/agent-verbs/api-refusal';
import { createFind } from '@liveworkspace/agent-verbs/find';
import type { FolderLibraries } from '@liveworkspace/agent-verbs/folders';
import type { AgentProduct } from '@liveworkspace/agent-verbs/product';

export const AGENT_PRODUCT = {
  cli: 'livemanage',
  noun: 'person',
  collection: 'persons',
  words: 'people',
} as const satisfies AgentProduct;

type Folder = FolderLibraries['personal']['folders'][number];
const { listAllFiles, readLibraries, searchFiles, sharedFiles } = createFind<
  PersonSummary,
  Folder,
  'persons'
>(AGENT_PRODUCT);
export { listAllFiles as listPeople, readLibraries, searchFiles as searchPeople };

export const { parseFileUrl, resolveFile } = createAddressing({
  product: AGENT_PRODUCT,
  listAllFiles,
  sharedFiles,
});

export const personPath = (id: string, ...rest: string[]) =>
  `/${['persons', id, ...rest].map(encodeURIComponent).join('/')}`;

export const readPerson = (api: ApiClient, id: string) => api.json<PersonDTO>(personPath(id));

const ID = /^(?:person:)?([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i;

/** The person a name, the start of an id, a whole id or a link names. */
export async function resolvePerson(
  api: ApiClient,
  given: string,
  host: string,
  log?: (line: string) => void,
): Promise<{ id: string; name: string }> {
  const url = parseFileUrl(given, host);
  if (url && 'shareCode' in url)
    return api.json<{ id: string; name: string }>(`/share/${encodeURIComponent(url.shareCode)}`);
  const id = url?.id ?? ID.exec(given)?.[1];
  if (!id) return resolveFile(api, given, host, log);
  const { name } = await readPerson(api, id);
  return { id, name };
}

const shared = createApiRefusal(AGENT_PRODUCT);

const HUMAN =
  'only a human may do that: sharing someone, putting them in a space other people are in, marking a part to share, setting up their summary email, changing the address it goes to, or sending their actions to a plan board. Ask the person you work for to do it in livemanage.';
const SAID: Readonly<Record<string, string>> = {
  needs_a_person: HUMAN,
  automation_needs_a_person: HUMAN,
  forbidden: 'your access to this person doesn’t allow that.',
  reviews_limit:
    'this person has as many reviews as the Free plan keeps. Nothing was changed; Pro has no limit.',
  scale_limit: 'your own rating scale is part of Pro. The usual 1 to 5 can always be used.',
  unrated: 'a review needs a rating before it is completed.',
  'off-scale': 'that rating isn’t on this person’s scale.',
  review_completed: 'a completed review is only changed by reopening it: set its status first.',
  kind_fixed: 'a record can’t change kind: add a new one instead.',
  file_full: 'this person’s file is full.',
};

function bodyOf(error: ApiError): { field?: unknown; current?: unknown; max?: unknown } {
  try {
    return (JSON.parse(error.body) as object | null) ?? {};
  } catch {
    return {};
  }
}

/** A no only livemanage gives, in words saying what to do about it; null for any other failure. */
export function ownRefusalOf(error: unknown): ApiRefusal | null {
  if (error instanceof ApiError && error.code && error.status < 500) {
    const { code } = error;
    const { field, current, max } = bodyOf(error);
    if (code === 'conflict')
      return {
        code,
        message: `It has changed since you read it, so nothing was saved. This is it now: ${JSON.stringify(current)}`,
      };
    if (code === 'invalid') return { code, message: `The api refused it: check ${String(field)}.` };
    if (code.startsWith('too_many_'))
      return {
        code,
        message: `The api refused it: a person holds at most ${String(max)} of those.`,
      };
    if (SAID[code]) return { code, message: `The api refused it: ${SAID[code]}` };
  }
  return null;
}

/** The API's no in words. Null for a failure that isn't a refusal. */
export const apiRefusalOf = (error: unknown): ApiRefusal | null =>
  ownRefusalOf(error) ?? shared(error);
