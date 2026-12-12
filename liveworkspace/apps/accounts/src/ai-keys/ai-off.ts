// No AI (liveworkspace/docs/specs/003-accounts/ai-keys.md "No AI"): a person's choice to see and run no AI feature in
// any app. Kept as `noAi: true` in the account's `all` settings row (NO_AI_KEY), the store every app already reads,
// so it needs no table of its own; only these routes write it (RESERVED_ALL_KEYS), for a signed-in person.
import { NO_AI_KEY } from '@liveworkspace/settings';
import { writeSettings } from '../settings.ts';

/** Whether the account has No AI on: one read of its `all` row by the primary key. */
export async function readAiOff(db: D1Database, userId: string): Promise<boolean> {
  const row = await db
    .prepare(
      `SELECT json_extract(prefs, '$.${NO_AI_KEY}') AS off FROM settings WHERE owner_id = ? AND scope = 'all'`,
    )
    .bind(userId)
    .first<{ off: unknown }>();
  // SQLite answers a JSON true as 1.
  return row?.off === 1 || row?.off === true;
}

/** Turns No AI on or off: on writes `true`, off takes the key out, so an account that never chose has no key. */
export async function writeAiOff(
  db: D1Database,
  userId: string,
  off: boolean,
  now = Date.now(),
): Promise<boolean> {
  const result = await writeSettings(
    db,
    userId,
    null,
    { all: { [NO_AI_KEY]: off ? true : null } },
    now,
    true,
  );
  return result.ok;
}
