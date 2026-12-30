// How each sign-in was made (liveworkspace/docs/specs/003-accounts/sign-in.md "Counting how people sign in"): Email,
// Google or GitHub, or Already Signed In when an app is opened from a session already here.
//
// The method is known in one place, the request that makes the session, and wanted in another, the app's callback
// that counts the sign-in. Between them is a note against the session: the method and the app's OAuth client, in Better
// Auth's own `verification` table (its short-lived keyed values), for an hour. The first time that app reports a
// sign-in from that session the note is spent, and the method is the answer. Any later one, or another app, opened a
// session already there.
//
// An hour, because a new account goes through the welcome before it reaches the app. The note holds no account, address
// or provider id, and nothing but the method's token ever leaves here. Counting never slows or fails a sign-in: the
// note is written after the response, and every failure ends in Not Known.
import {
  ALREADY_SIGNED_IN,
  METHOD_NOT_KNOWN,
  methodOfProvider,
  signInMethodToken,
  type SignInMethodToken,
} from '@liveworkspace/auth-client/sign-in-methods';

export type SignInNote = { method: SignInMethodToken; clientId: string | null };

// How long a session's first arrival in the app it was made for may take.
export const SIGN_IN_NOTE_TTL_MS = 60 * 60_000;
// The most notes one isolate holds between writes, so a database that never answers can't grow it.
const MAX_WAITING = 1_000;
const SPENT = 'spent';

/** The parts of Better Auth's endpoint context that say which route made a session. */
export type RouteOfSession = {
  path?: string;
  params?: unknown;
  body?: unknown;
} | null;

const field = (value: unknown, name: string): unknown =>
  value && typeof value === 'object' ? (value as Record<string, unknown>)[name] : undefined;

/** The method of the route that made a session. Connecting a provider makes no session, so it never gets here. */
export function methodOfRoute(ctx: RouteOfSession): SignInMethodToken {
  switch (ctx?.path) {
    case '/sign-in/email-otp':
      return methodOfProvider('email-otp');
    case '/callback/:id':
      return methodOfProvider(field(ctx.params, 'id'));
    case '/sign-in/social':
      return methodOfProvider(field(ctx.body, 'provider'));
    default:
      return METHOD_NOT_KNOWN;
  }
}

const waiting: { sessionId: string; note: SignInNote; at: number }[] = [];

/** Takes note of a session just made, in memory. */
export function noteSignIn(sessionId: string, note: SignInNote, at = Date.now()): void {
  if (waiting.length < MAX_WAITING) waiting.push({ sessionId, note, at });
}

/** Writes the notes this isolate holds, after the response. Never throws; with none it costs nothing. */
export function keepSignInNotes(db: D1Database, ctx: Pick<ExecutionContext, 'waitUntil'>): void {
  if (waiting.length === 0) return;
  const taken = waiting.splice(0);
  try {
    ctx.waitUntil(writeNotes(db, taken));
  } catch {
    console.warn('[sign-in-method] not kept');
  }
}

const identifierOf = (sessionId: string) => `sign-in-method:${sessionId}`;
const valueOf = ({ method, clientId }: SignInNote) => `${method} ${clientId ?? ''}`;

async function writeNotes(db: D1Database, notes: typeof waiting): Promise<void> {
  try {
    await db.batch(
      notes.map(({ sessionId, note, at }) => {
        const made = new Date(at).toISOString();
        return db
          .prepare(
            `INSERT OR IGNORE INTO verification (id, identifier, value, expiresAt, createdAt, updatedAt)
             VALUES (?1, ?1, ?2, ?3, ?4, ?4)`,
          )
          .bind(
            identifierOf(sessionId),
            valueOf(note),
            new Date(at + SIGN_IN_NOTE_TTL_MS).toISOString(),
            made,
          );
      }),
    );
  } catch {
    console.warn('[sign-in-method] not kept');
  }
}

const timeOf = (value: string | number) => (typeof value === 'number' ? value : Date.parse(value));

/** How the person whose session this is signed in to this app, spending the session's note. Never throws. */
export async function takeSignInMethod(
  db: D1Database,
  { sessionId, userId, clientId }: { sessionId: string; userId: string; clientId: string },
  now = Date.now(),
): Promise<SignInMethodToken> {
  try {
    const row = await db
      .prepare(
        `SELECT s.createdAt AS madeAt, v.value AS value, v.expiresAt AS until
         FROM session s LEFT JOIN verification v ON v.identifier = ?1
         WHERE s.id = ?2 AND s.userId = ?3`,
      )
      .bind(identifierOf(sessionId), sessionId, userId)
      .first<{ madeAt: string | number; value: string | null; until: string | number | null }>();
    if (!row) return METHOD_NOT_KNOWN;
    if (row.value === null || row.until === null) {
      // Every session made here is noted, so a young one with no note lost it (the write failed, or this app was
      // quicker): how is not known. An older one's note has had its hour.
      return now - timeOf(row.madeAt) < SIGN_IN_NOTE_TTL_MS ? METHOD_NOT_KNOWN : ALREADY_SIGNED_IN;
    }
    const [method, client] = row.value.split(' ');
    if (client !== clientId || timeOf(row.until) <= now) return ALREADY_SIGNED_IN;
    // Spent once: two callbacks at the same moment count the method once.
    const spent = await db
      .prepare('UPDATE verification SET value = ? WHERE identifier = ? AND value = ?')
      .bind(SPENT, identifierOf(sessionId), row.value)
      .run();
    return spent.meta.changes === 1 ? signInMethodToken(method) : ALREADY_SIGNED_IN;
  } catch {
    console.warn('[sign-in-method] not read');
    return METHOD_NOT_KNOWN;
  }
}

/** For tests: what is waiting to be written. */
export const waitingSignInNotes = (): readonly { sessionId: string; note: SignInNote }[] => waiting;
