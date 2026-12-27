// The new-token email (liveworkspace/docs/specs/003-accounts/accounts.md "A new token tells its owner"): a token acts as
// its account for six months, so its owner hears of each one made, in Settings, by connecting an AI tool or by a CLI
// signing in. Someone using a session that isn't theirs can't make a lasting one unseen. It can't be turned off.
import type { ApiTokenSource } from '@liveworkspace/api-schema/api-tokens';
import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';
import type { WaitUntil } from './account-api/http.ts';
import { button, escapeHtml, frame, paragraph, workspaceBrand } from './email-layout.ts';
import { whenIn } from './email-when.ts';
import { sendEmail } from './email.ts';
import type { Env } from './env.ts';
import { DEFAULT_TIME_ZONE, readerTimeZone } from './send-window.ts';
import type { ApiToken } from './tokens.ts';

const HOUR_MS = 60 * 60 * 1000;
// Emails one account gets in an hour: making and revoking tokens over and over can't fill its inbox, and the first
// ones have already told it.
export const TOKEN_CREATED_EMAILS_PER_HOUR = 5;

type Made = Pick<ApiToken, 'id' | 'name' | 'readOnly' | 'createdAt' | 'expiresAt' | 'source'>;

const HEADINGS: Record<ApiTokenSource, string> = {
  manual: 'A new API token was made',
  mcp: 'An AI tool was connected',
  cli: 'A command line tool signed in',
};

/** What was made, what it may do, for how long and when. Never any part of its secret. */
export function tokenCreatedEmail(
  baseUrl: string,
  token: Omit<Made, 'id'>,
  timeZone: string = DEFAULT_TIME_ZONE,
) {
  const link = `${withoutTrailingSlashes(baseUrl)}/explorer?settings=tokens`;
  const what: Record<ApiTokenSource, string> = {
    manual: `An API token called ${token.name} was made on your liveworkspace account`,
    mcp: `${token.name} was connected to your liveworkspace account`,
    cli: `${token.name} signed in to your liveworkspace account`,
  };
  const lead = `${what[token.source]} on ${whenIn(token.createdAt, timeZone)}.`;
  const until = new Intl.DateTimeFormat('en-US', { timeZone, dateStyle: 'long' }).format(
    token.expiresAt,
  );
  const reach = `It can ${token.readOnly ? 'read' : 'read and change'} your work in the liveworkspace apps until ${until}.`;
  const advice =
    "If this was you, there's nothing to do. If it wasn't, revoke it in Settings, under API Tokens, then sign out your other devices there.";
  const footer =
    'You’re receiving this because something new can reach your liveworkspace account.';
  const heading = HEADINGS[token.source];
  const text = [lead, '', reach, '', advice, '', `Check your tokens: ${link}`, '', footer].join(
    '\n',
  );
  const html = frame(workspaceBrand({ BASE_URL: baseUrl }), {
    preheader: escapeHtml(lead),
    heading,
    body: `${paragraph(escapeHtml(lead))}
        ${paragraph(escapeHtml(reach), 16)}
        ${paragraph(escapeHtml(advice), 16)}
        ${button('Check your tokens', escapeHtml(link))}`,
    footer,
  });
  return { subject: `${heading} on your liveworkspace account`, text, html };
}

/** Emails the owner's verified address, at most TOKEN_CREATED_EMAILS_PER_HOUR an hour. A failed send is logged with no
 *  address and no name, and never fails the token. */
export async function sendTokenCreated(env: Env, owner: string, token: Made): Promise<void> {
  try {
    // The hour's tokens up to this one, any revoked since included, by the account's index. Never those made after it:
    // several made at once are all in before the first is counted, and the first five are still told.
    const row = await env.AUTH_DB.prepare(
      `SELECT u.email, u.timeZone,
         (SELECT COUNT(*) FROM api_token t WHERE t.userId = u.id AND t.createdAt > ?
           AND (t.createdAt < ? OR (t.createdAt = ? AND t.id <= ?))) AS made
       FROM "user" u WHERE u.id = ? AND u.emailVerified = 1`,
    )
      .bind(token.createdAt - HOUR_MS, token.createdAt, token.createdAt, token.id, owner)
      .first<{ email: string; timeZone: string | null; made: number }>();
    if (!row || row.made > TOKEN_CREATED_EMAILS_PER_HOUR) return;
    await sendEmail(env, {
      to: row.email,
      ...tokenCreatedEmail(env.BASE_URL, token, readerTimeZone(env, row.timeZone)),
    });
  } catch {
    console.error('[tokens] new token email failed', { source: token.source });
  }
}

/** Tells the owner after the answer, so a slow send never slows making the token. */
export function tellTokenCreated(env: Env, owner: string, token: Made, waitUntil: WaitUntil): void {
  waitUntil(sendTokenCreated(env, owner, token));
}
