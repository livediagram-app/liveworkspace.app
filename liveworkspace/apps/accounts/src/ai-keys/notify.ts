// What a change of a space's AI key tells (liveworkspace/docs/specs/003-accounts/ai-keys.md "Changes are deliberate"): it
// goes to the space's audit log, in the change's own batch; a key set, replaced or removed is emailed to the space's
// admins after the answer, and so is one that went with the person who added it (`aiKeyLeavingStep`). None holds any part
// of a key, its hint included: only the space, the provider, what changed, who and when.
import { MODEL_PROVIDERS, type KeyProviderId } from '@liveworkspace/ai';
import { escapeHtml, frame, paragraph, button, workspaceBrand } from '../email-layout.ts';
import { sendEmail, sendToEach } from '../email.ts';
import { whenIn } from '../email-when.ts';
import type { Env } from '../env.ts';
import { DEFAULT_TIME_ZONE, readerTimeZone } from '../send-window.ts';
import { teamEvent } from '../teams/shared.ts';
import type { LeavingStep } from '../teams/leaving.ts';
import { readSpaceKey } from './store.ts';
import { myWorkOwner } from '@liveworkspace/api-schema/my-work';
import { readOwnSpace } from '../teams/own-space.ts';
import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';

export type AiKeyChange = 'set' | 'replaced' | 'model' | 'removed';

/** The audit log's `team_ai_key_changed`, for the batch that makes the change. */
export function teamAiKeyEvent(
  db: D1Database,
  change: {
    teamId: string;
    teamName: string;
    actor: { id: string; name?: string | null };
    change: AiKeyChange;
    provider: KeyProviderId;
    at: number;
  },
  // Written only when the batch's change took (teamEvent's guard).
  guard?: { sql: string; args: unknown[] },
): D1PreparedStatement {
  return teamEvent(
    db,
    {
      // Two changes in one millisecond are two events: the outbox ignores an id it has.
      id: `team_ai_key_changed:${change.teamId}:${change.at}:${crypto.randomUUID()}`,
      type: 'team_ai_key_changed',
      teamId: change.teamId,
      teamName: change.teamName,
      actor: change.actor,
      at: change.at,
      detail: { change: change.change, provider: change.provider },
    },
    guard,
  );
}

const providerName = (provider: KeyProviderId) =>
  MODEL_PROVIDERS.find((p) => p.id === provider)?.name ?? provider;

const WHAT: Record<Exclude<AiKeyChange, 'model'>, string> = {
  set: 'added',
  replaced: 'replaced',
  removed: 'removed',
};

/** Who can use a key and who pays, as every email about a new one says it. */
const whoCanUse = (provider: KeyProviderId) =>
  `Everyone in this space, and anyone who joins later, can use this key in every app. ${providerName(provider)} bills the key’s owner for what they use.`;

type Letter = { subject: string; lead: string; advice: string[]; footer: string };

function letter(baseUrl: string, { subject, lead, advice, footer }: Letter) {
  const link = `${withoutTrailingSlashes(baseUrl)}/explorer?settings=ai`;
  const text = [
    lead,
    '',
    ...advice.flatMap((line) => [line, '']),
    `Your AI settings: ${link}`,
    '',
    footer,
  ].join('\n');
  const html = frame(workspaceBrand({ BASE_URL: baseUrl }), {
    preheader: escapeHtml(lead),
    heading: escapeHtml(subject),
    body: `${paragraph(escapeHtml(lead))}
        ${advice.map((line) => paragraph(escapeHtml(line), 16)).join('\n        ')}
        ${button('Open AI settings', escapeHtml(link))}`,
    footer: escapeHtml(footer),
  });
  return { subject, text, html };
}

/** "<Space>’s AI Key Was Changed": what changed, the provider, who, when. No key, no hint. */
export function aiKeyChangedEmail(
  baseUrl: string,
  change: {
    change: Exclude<AiKeyChange, 'model'>;
    provider: KeyProviderId;
    actorName: string;
    at: number;
    // The space as the reader knows it: "My Work" to its owner.
    space: string;
  },
  timeZone: string = DEFAULT_TIME_ZONE,
) {
  const who = change.actorName.trim() || 'Someone signed in to your account';
  const when = whenIn(change.at, timeZone);
  return letter(baseUrl, {
    subject: `${change.space}’s AI key was changed`,
    lead: `${change.space}’s AI key for ${providerName(change.provider)} was ${WHAT[change.change]} by ${who} on ${when}.`,
    advice: [
      ...(change.change === 'removed' ? [] : [whoCanUse(change.provider)]),
      "If this wasn't you, or an admin you know, remove the key in Settings, under AI, and revoke it with the provider.",
    ],
    footer: 'You’re receiving this because you run a space whose AI key changed.',
  });
}

/** "<Space> no longer has an AI key": it went with the person who added it. No key, no hint. */
export function aiKeyGoneEmail(
  baseUrl: string,
  gone: { space: string; provider: KeyProviderId; name: string; closed: boolean },
) {
  const { space, name } = gone;
  const company = providerName(gone.provider);
  return letter(baseUrl, {
    subject: `${space} no longer has an AI key`,
    lead: `The ${company} key ${name} added to ${space} was removed, because ${name} ${gone.closed ? 'closed their account' : 'is no longer in it'}. ${company} billed it to them.`,
    advice: [
      'AI there now runs on the AI included with liveworkspace. To use a key again, an admin can add one in Settings, under AI.',
    ],
    footer: 'You’re receiving this because you run a space whose AI key was removed.',
  });
}

type Recipient = { id: string; email: string; timeZone: string | null; space: string };

/** Who hears of a space's key, each with their time zone and the space's name to them: its joined admins with a verified
 *  address, and the owner of a My Work not converted yet, whether or not they have shared it. */
async function aiKeyRecipients(
  db: D1Database,
  spaceId: string,
  except: string | null = null,
): Promise<Recipient[]> {
  const whose = myWorkOwner(spaceId);
  const owner = whose && !(await readOwnSpace(db, whose)) ? whose : '';
  const { results } = await db
    .prepare(
      `SELECT u.id AS id, u.email AS email, u.timeZone AS timeZone, t.name AS space
       FROM "user" u LEFT JOIN team t ON t.id = ?1
       WHERE u.emailVerified = 1 AND u.id IS NOT ?3 AND (u.id = ?2 OR (t.deletedAt IS NULL AND EXISTS (
         SELECT 1 FROM team_member m
         WHERE m.teamId = t.id AND m.userId = u.id AND m.status = 'joined' AND m.role = 'admin'))) LIMIT 50`,
    )
    .bind(spaceId, owner, except)
    .all<Omit<Recipient, 'space'> & { space: string | null }>();
  return (results ?? []).map((row) => ({
    ...row,
    space: row.id === owner ? 'My Work' : (row.space ?? 'Your space'),
  }));
}

/** Emails a change to everyone it concerns. A failed send is logged with no address and no key, and never fails
 *  the change. */
export async function sendAiKeyChanged(
  env: Env,
  spaceId: string,
  change: Omit<Parameters<typeof aiKeyChangedEmail>[1], 'space'>,
): Promise<void> {
  try {
    const to = await aiKeyRecipients(env.AUTH_DB, spaceId);
    await sendToEach(to, async ({ email, timeZone, space }) =>
      sendEmail(env, {
        to: email,
        ...aiKeyChangedEmail(env.BASE_URL, { ...change, space }, readerTimeZone(env, timeZone)),
      }),
    );
  } catch {
    console.error('[ai-keys] change email failed');
  }
}

/** Tells a space's remaining admins that its key went with the person who added it (teams/leaving.ts). What they had
 *  added is read while they are still here; the batch that ends their place deletes it, and the emails go once they have
 *  gone, only for a space left with no key. */
export const aiKeyLeavingStep = (env: Env): LeavingStep => ({
  refusal: 'ai_keys_unavailable',
  async stop(leaving) {
    const db = env.AUTH_DB;
    const { results } = await db
      .prepare(
        `SELECT k.owner_id AS spaceId, k.provider AS provider,
                (SELECT COALESCE(NULLIF(p.name, ''), NULLIF(u.name, '')) FROM "user" u
                   LEFT JOIN profile p ON p.owner_id = u.id WHERE u.id = k.set_by) AS name
         FROM ai_key k WHERE k.owner_kind = 'team' AND k.set_by = ?1
           AND k.owner_id IN (SELECT value FROM json_each(?2))`,
      )
      .bind(leaving.userId, JSON.stringify(leaving.spaces))
      .all<{ spaceId: string; provider: KeyProviderId; name: string | null }>();
    if (!results?.length) return null;
    return async () => {
      for (const { spaceId, provider, name } of results) {
        try {
          if (await readSpaceKey(db, spaceId)) continue;
          const to = await aiKeyRecipients(db, spaceId, leaving.userId);
          await sendToEach(to, async ({ email, space }) =>
            sendEmail(env, {
              to: email,
              ...aiKeyGoneEmail(env.BASE_URL, {
                space,
                provider,
                name: name ?? 'Someone',
                closed: leaving.reason === 'closed',
              }),
            }),
          );
        } catch {
          console.error('[ai-keys] removed email failed');
        }
      }
    };
  },
});
