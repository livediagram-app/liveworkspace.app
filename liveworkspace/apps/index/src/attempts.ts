// Making a new item once an attempt (liveworkspace/docs/specs/004-index/send-to.md "Trying again"; blueprint "One item an
// attempt"). The new item's id follows from the attempt the browser named, the person, the app and everything asked
// for, so a repeat names the very item an earlier try made, and nothing else can: another person's attempt, another
// kind of send or a changed ask names another. The app's door then makes it, fills it when the earlier try never did,
// or leaves it as the person has it (packages/index-app import-item.ts).

import { ATTEMPT_NAMES_MAX, type App } from '@liveworkspace/index-client';
import { loadItem } from './access';
import type { Person } from './auth';
import type { Env } from './env';
import { getItemRow } from './rows';

// An item the person has since put away, or begun something else in, is not handed back: the next id is tried.
const NAMES_MAX = ATTEMPT_NAMES_MAX;

/** What an attempt's item, or tab, is known by: a UUID from everything named. */
export async function attemptId(parts: readonly unknown[]): Promise<string> {
  const text = new TextEncoder().encode(JSON.stringify(parts));
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', text)).slice(0, 16);
  // Version 8 (made from the namer's own data), the usual variant.
  bytes[6] = (bytes[6]! & 0x0f) | 0x80;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

/** The ids an attempt's page may be made under in a knowledgebase there already, in turn, for its door to choose from
 *  (`newIds`): what `makeOnce` does for a new item, whose rows the index holds. None when no attempt was named. */
export async function attemptPageIds(
  person: Person,
  attempt: string | undefined,
  ask: readonly unknown[],
): Promise<{ newIds?: string[] }> {
  if (!attempt) return {};
  const names = Array.from({ length: NAMES_MAX }, (_, n) =>
    attemptId(['liveknowledge', person.id, attempt, n, ...ask]),
  );
  return { newIds: await Promise.all(names) };
}

type AppAnswer = { ok: true; body: Record<string, unknown> } | { ok: false; error: string };

/** `make` asked with the attempt's item id, or with none when the caller named no attempt (a new item every time).
 *  `resumed`: the item was there before this call. */
export async function makeOnce(
  env: Env,
  person: Person,
  app: App,
  // What is asked for, `attempt` left out: the same parts in the same order each time.
  ask: readonly unknown[],
  attempt: string | undefined,
  make: (named: { newId?: string }) => Promise<AppAnswer>,
): Promise<{ answer: AppAnswer; resumed: boolean }> {
  if (!attempt) return { answer: await make({}), resumed: false };
  for (let n = 0; n < NAMES_MAX; n += 1) {
    const newId = await attemptId([app, person.id, attempt, n, ...ask]);
    const held = await getItemRow(env, newId);
    if (held) {
      const mine = await loadItem(env, newId, { person, share: null }, 'edit');
      if (mine instanceof Response) {
        await mine.body?.cancel();
        continue;
      }
      if (held.owner_id !== person.id || held.app !== app) continue;
      if (held.trashed_at !== null || held.archived_at !== null) continue;
    }
    const answer = await make({ newId });
    if (!answer.ok && answer.error === 'status_409') continue;
    return { answer, resumed: held !== null };
  }
  // Every name put away or begun anew: a plain new item, as with no attempt.
  return { answer: await make({}), resumed: false };
}
