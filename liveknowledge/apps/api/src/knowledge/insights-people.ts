// The people Insights names (docs/specs/030-knowledgebase/insights.md "Connected agents", "Knowledge Health", "The
// cards"): the person each agent acts for, who asked for each waiting approval, and each best page's owner. Their
// account ids are turned into names and colours here, in one profile read for the whole overview (remembered a minute
// an isolate, person/profiles.ts), and never sent: the client gets the name alone, as Created and Updated give it.
import type { KnowledgePersonShown } from '@liveknowledge/api-schema';
import { getParticipants } from '../person/profiles';
import type { DocumentEnv } from '../types';

/** Each named id's name and colour; an id with no profile, or none at all, is left out (its row names nobody). */
export async function insightsPeople(
  env: DocumentEnv,
  ids: Iterable<string | null | undefined>,
): Promise<Map<string, KnowledgePersonShown>> {
  const unique = [...new Set([...ids].filter((id): id is string => !!id))];
  const people = new Map<string, KnowledgePersonShown>();
  if (unique.length === 0) return people;
  const found = await getParticipants(env, unique);
  for (const [id, person] of found) {
    const name = person.name.trim();
    if (name) people.set(id, person.color ? { name, color: person.color } : { name });
  }
  return people;
}
