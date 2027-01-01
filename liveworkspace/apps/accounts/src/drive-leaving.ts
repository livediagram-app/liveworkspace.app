// A person's Google Drive sync stops before they leave (liveworkspace/docs/specs/005-drive/drive.md "When it stops"):
// `POST /app/people/<id>/leaving` on the Drive service, with `DRIVE_KEY_ACCOUNTS` through the DRIVE service binding. Its
// answer means that nothing more reaches their Drive, the files already there left where they are. It names the spaces
// whose sync ended, and each one's other admins are emailed once the person has gone. A stop whose answer was lost is asked
// for again by the same `leaving` id, and is named again, so the emails still go out.
import { sendDriveStoppedEmails } from './email.ts';
import type { Env } from './env.ts';
import { TURN, type Leaving, type LeavingStep } from './teams/leaving.ts';

// The service's people route, reached through the binding (the host is never looked up).
const PEOPLE_URL = 'https://drive/app/people/';
// The service waits for a request to Google already on its way, at most GOOGLE_CALL_TIMEOUT_MS (10 s).
const TIMEOUT_MS = 20_000;
// Tries before the person is kept in and told to try again: a Durable Object restarting answers the next.
const TRIES = 2;
// The most spaces one call names (the service's LEAVING_SPACES_MAX).
const SPACES_PER_CALL = 100;

type Stopped = { space: string };

/** The step for `teams/leaving.ts`. Without the binding or the key there is no Drive here, so nothing to stop. */
export const driveLeavingStep = (env: Env): LeavingStep => ({
  refusal: 'drive_unavailable',
  turn: () => TURN.refusing,
  async stop(leaving) {
    const key = env.DRIVE_KEY_ACCOUNTS?.trim();
    if (!env.DRIVE || !key) return null;
    const id = await leavingId(leaving);
    const stopped: Stopped[] = [];
    for (let i = 0; i < leaving.spaces.length; i += SPACES_PER_CALL) {
      const spaces = leaving.spaces.slice(i, i + SPACES_PER_CALL);
      const answer = await stopIn(env.DRIVE, key, { ...leaving, spaces }, id);
      if (!answer) return 'failed';
      stopped.push(...answer);
    }
    if (stopped.length === 0) return null;
    // Read while they are still here: a closed account has no name.
    const name = await nameOf(env.AUTH_DB, leaving.userId);
    return () => tellAdmins(env, leaving, stopped, name);
  },
});

// The same for the same leaving however often it is tried, another for the next one, and nothing of who in it: the service
// keeps it once they have gone.
async function leavingId({ userId, reason, place }: Leaving): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify([userId, reason, place ?? null]));
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...digest].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function stopIn(
  drive: Fetcher,
  key: string,
  leaving: Leaving,
  id: string,
): Promise<Stopped[] | null> {
  const { userId, spaces, reason, actorId } = leaving;
  for (let attempt = 1; attempt <= TRIES; attempt++) {
    try {
      const response = await drive.fetch(`${PEOPLE_URL}${encodeURIComponent(userId)}/leaving`, {
        method: 'POST',
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify({ spaces, reason, actorId, leaving: id }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const body = (await response.json().catch(() => null)) as {
        stopped?: Stopped[];
        error?: string;
      } | null;
      if (response.ok && Array.isArray(body?.stopped)) return body.stopped;
      // This deployment has no Google client: no space has a sync.
      if (body?.error === 'drive_not_configured') return [];
      console.warn('[accounts] drive leaving not taken', { status: response.status, attempt });
    } catch (error) {
      console.warn('[accounts] drive leaving failed', {
        error: error instanceof Error ? error.name : 'fetch_failed',
        attempt,
      });
    }
  }
  return null;
}

async function nameOf(db: D1Database, userId: string): Promise<string> {
  const row = await db
    .prepare(
      `SELECT COALESCE(NULLIF(p.name, ''), NULLIF(u.name, '')) AS name
       FROM "user" u LEFT JOIN profile p ON p.owner_id = u.id WHERE u.id = ?`,
    )
    .bind(userId)
    .first<{ name: string | null }>();
  return row?.name ?? 'Someone';
}

// Each space's admins now, whoever left aside (a space that closed with an account has none). A failed email is logged:
// the space's card and its audit log say it stopped too.
async function tellAdmins(
  env: Env,
  leaving: Leaving,
  stopped: readonly Stopped[],
  name: string,
): Promise<void> {
  for (const { space } of stopped) {
    try {
      const { results } = await env.AUTH_DB.prepare(
        `SELECT u.id, u.email, t.name AS space, t.madeForPerson FROM team t
         JOIN team_member m ON m.teamId = t.id AND m.status = 'joined' AND m.role = 'admin'
         JOIN "user" u ON u.id = m.userId
         WHERE t.id = ?1 AND t.deletedAt IS NULL AND u.id <> ?2 LIMIT 50`,
      )
        .bind(space, leaving.userId)
        .all<{ id: string; email: string; space: string; madeForPerson: number }>();
      await sendDriveStoppedEmails(env, results, {
        spaceId: space,
        name,
        closed: leaving.reason === 'closed',
      });
    } catch (cause) {
      console.error('[accounts] drive stopped email failed', String(cause));
    }
  }
}
