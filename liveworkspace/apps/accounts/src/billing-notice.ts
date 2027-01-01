// The emails about someone whose card paid for a space and who has left it (liveworkspace/docs/specs/003-accounts/
// accounts.md "Telling people about billing"). The subscription service asks for each once Stripe has confirmed that the
// card is safe, and keeps which it asked for. None carries a card, or anyone else's address; none can be turned off.
import { SUBSCRIPTION_API_URL, SUBSCRIPTION_APP_HEADER } from '@liveworkspace/subscription';
import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';
import { nudgeAboutPeople } from './billing-poke.ts';
import { button, escapeHtml, frame, paragraph, workspaceBrand } from './email-layout.ts';
import { sendEmail, sendToEach } from './email.ts';
import { dayIn } from './email-when.ts';
import type { Env } from './env.ts';
import { readerTimeZone } from './send-window.ts';
import type { LeavingStep } from './teams/leaving.ts';

export const BILLING_NOTICES = [
  'stopped',
  'card_needed',
  'reminder',
  'admins_may_manage',
  'cancelled',
] as const;
export type BillingNoticeKind = (typeof BILLING_NOTICES)[number];

/** What was paid for: a space, or an organisation for its spaces. */
type Paid = { id: string; name: string; organisation: boolean };

/** How the person who paid stands to a space, for the words only (who is stopped is the subscription service's): they
 *  were in it, they only ever paid for it from outside, as its organisation's admin, or their account is closed. An
 *  organisation is only ever paid for by its admins, so its words are the same for each. */
export type PayerWas = 'member' | 'outside' | 'closed';

type Letter = {
  subject: string;
  paragraphs: string[];
  action?: { label: string; href: string };
  footer: string;
};

function compose(baseUrl: string, { subject, paragraphs, action, footer }: Letter) {
  const text = [
    ...paragraphs.flatMap((line) => [line, '']),
    ...(action ? [`${action.label}: ${action.href}`, ''] : []),
    footer,
  ].join('\n');
  const html = frame(workspaceBrand({ BASE_URL: baseUrl }), {
    preheader: escapeHtml(paragraphs[0]!),
    heading: escapeHtml(subject),
    body: `${paragraphs.map((line, at) => paragraph(escapeHtml(line), at === 0 ? 0 : 16)).join('\n        ')}
        ${action ? button(action.label, escapeHtml(action.href)) : ''}`,
    footer: escapeHtml(footer),
  });
  return { subject, text, html };
}

/** Where its billing is: an organisation's own tab, or Settings for a space. */
const billingHref = (base: string, paid: Paid) =>
  paid.organisation
    ? `${base}/explorer/organisation?id=${encodeURIComponent(paid.id)}&tab=billing`
    : `${base}/explorer?settings=subscription`;

/** To the person who paid: what stops, when, and that nothing more is taken. */
export function cardStoppedEmail(
  baseUrl: string,
  paid: Paid,
  day: string,
  was: PayerWas = 'member',
) {
  const why =
    was === 'closed'
      ? 'you’ve closed your account'
      : paid.organisation
        ? 'you’re no longer one of its admins'
        : was === 'outside'
          ? 'you no longer run it as an organisation admin'
          : 'you’re no longer in it';
  return compose(baseUrl, {
    subject: `Your card won’t be charged again for ${paid.name}`,
    paragraphs: [
      `Your card paid for Pro in ${paid.name}, and ${why}. It won’t be charged for it again.`,
      `${paid.name} stays on Pro until ${day}. Nothing more is taken from your card, then or later, and there’s nothing you need to do.`,
    ],
    footer: `You’re receiving this because your card paid for ${paid.name}.`,
  });
}

/** To its admins: who paid, the day Pro ends, and how to keep it. */
export function cardNeededEmail(
  baseUrl: string,
  paid: Paid,
  day: string,
  {
    payer,
    free = true,
    reminder = false,
    was = 'member',
  }: {
    payer: string | null;
    was?: PayerWas;
    /** Whether a card added now is charged only from that day. */
    free?: boolean;
    reminder?: boolean;
  },
) {
  const cost = free
    ? 'You pay nothing until that day.'
    : 'It’s charged as you add it, for a month.';
  const base = withoutTrailingSlashes(baseUrl);
  const who = payer ?? 'The person who paid';
  const left = paid.organisation
    ? 'is no longer one of its admins'
    : was === 'closed'
      ? 'has closed their account'
      : was === 'outside'
        ? 'no longer runs it as an organisation admin'
        : 'is no longer in it';
  return compose(baseUrl, {
    subject: reminder
      ? `Reminder: Pro ends in ${paid.name} on ${day}`
      : `Pro ends in ${paid.name} on ${day}`,
    paragraphs: [
      reminder
        ? `Nobody’s card pays for Pro in ${paid.name} yet, so it ends on ${day}.`
        : `${who}${payer ? ` paid for Pro in ${paid.name} and` : ` for Pro in ${paid.name}`} ${left}, so their card won’t be charged again.`,
      reminder
        ? `To keep Pro, add a card before then. ${cost}`
        : `Pro stays on until ${day}. To keep it after that, add a card. ${cost}`,
      `If nobody does, ${paid.name} goes back to Free. Everyone stays in it and nothing is deleted at once, but Free’s smaller limits apply.`,
    ],
    action: {
      label: 'Add a Card',
      href: billingHref(base, paid),
    },
    footer: `You’re receiving this because you’re an admin of ${paid.name}.`,
  });
}

/** To the person whose card pays: what the other admins may do, and from when. */
export function adminsMayManageEmail(baseUrl: string, paid: Paid, day: string) {
  const base = withoutTrailingSlashes(baseUrl);
  const where = paid.organisation ? 'organisation' : 'space';
  return compose(baseUrl, {
    subject: `From ${day}, other admins can cancel Pro in ${paid.name}`,
    paragraphs: [
      `Your card pays for Pro in ${paid.name}. From ${day}, the ${where}’s other admins will be able to cancel it, or pay with their own card instead of yours.`,
      `They can already see what it costs. They’ll never see your card, your address or your invoices, and they can’t charge your card for anything else.`,
      `There’s nothing you need to do. If you’d rather somebody couldn’t, change their role before then.`,
    ],
    action: {
      label: 'See Who’s an Admin',
      href: paid.organisation
        ? `${base}/explorer/organisation?id=${encodeURIComponent(paid.id)}`
        : `${base}/explorer/team?id=${encodeURIComponent(paid.id)}&tab=people`,
    },
    footer: `You’re receiving this because your card pays for ${paid.name}.`,
  });
}

/** To the person whose card pays: who cancelled it, the day it ends, and how to resume it while they may. */
export function cancelledEmail(
  baseUrl: string,
  paid: Paid,
  day: string,
  { by, mayResume }: { by: string | null; mayResume: boolean },
) {
  const base = withoutTrailingSlashes(baseUrl);
  const who = by ? `${by}, another admin,` : 'Another admin';
  return compose(baseUrl, {
    subject: `Pro was cancelled in ${paid.name}`,
    paragraphs: [
      `${who} cancelled Pro in ${paid.name}. It stays on until ${day}.`,
      ...(mayResume
        ? [
            `Your card won’t be charged for it again unless it’s resumed.`,
            `To keep Pro on your card, open Manage Billing and resume it before then. If nobody does, or adds their own card, ${paid.name} goes back to Free.`,
          ]
        : [`Your card won’t be charged for it again.`]),
    ],
    action: mayResume ? { label: 'Manage Billing', href: billingHref(base, paid) } : undefined,
    footer: `You’re receiving this because your card pays for ${paid.name}.`,
  });
}

/** Whether they ever had a place in the space: a row keeps the account's id from when it was joined, left or not. */
async function payerWas(db: D1Database, paid: Paid, account: string): Promise<PayerWas> {
  if (paid.organisation) return 'member';
  const row = await db
    .prepare('SELECT 1 AS found FROM team_member WHERE teamId = ? AND userId = ? LIMIT 1')
    .bind(paid.id, account)
    .first();
  return row ? 'member' : 'outside';
}

async function paidFor(db: D1Database, owner: string): Promise<Paid | null> {
  const organisation = owner.startsWith('o:');
  if (!organisation && !owner.startsWith('t:')) return null;
  const row = await db
    .prepare(
      `SELECT id, name FROM ${organisation ? 'organisation' : 'team'} WHERE id = ? AND deletedAt IS NULL`,
    )
    .bind(owner.slice(2))
    .first<{ id: string; name: string }>();
  return row && { ...row, organisation };
}

type Reader = { email: string; timeZone: string | null };

const ADMINS = {
  team: `SELECT u.email AS email, u.timeZone AS timeZone FROM team_member m JOIN "user" u ON u.id = m.userId
    WHERE m.teamId = ?1 AND m.status = 'joined' AND m.role = 'admin' AND u.emailVerified = 1 AND u.id != ?2 LIMIT 50`,
  organisation: `SELECT u.email AS email, u.timeZone AS timeZone FROM organisation_admin a JOIN "user" u ON u.id = a.userId
    WHERE a.organisationId = ?1 AND u.emailVerified = 1 AND u.id != ?2 LIMIT 50`,
};

// Whoever else may cancel it: in a space, those who run its organisation too, as they may enter it.
const OTHER_ADMIN = {
  team: `SELECT 1 AS found FROM team_member WHERE teamId = ?1 AND status = 'joined' AND role = 'admin' AND userId != ?2
    UNION SELECT 1 FROM organisation_admin a JOIN team t ON t.organisationId = a.organisationId
    WHERE t.id = ?1 AND a.userId != ?2 LIMIT 1`,
  organisation: `SELECT 1 AS found FROM organisation_admin WHERE organisationId = ?1 AND userId != ?2 LIMIT 1`,
};

/** Sends one, and answers how many people were sent it. Throws only when it failed for every one of them, so whoever
 *  asked may ask again with nobody hearing twice. */
export async function sendBillingNotice(
  env: Env,
  notice: {
    kind: BillingNoticeKind;
    owner: string;
    payer: string;
    endsAt: number;
    free: boolean;
    /** `cancelled`'s: who cancelled it, and whether the payer may resume it. */
    by?: string;
    mayResume?: boolean;
  },
): Promise<number> {
  const db = env.AUTH_DB;
  const paid = await paidFor(db, notice.owner);
  // Deleted since, and its subscription with it: nobody is left to tell.
  if (!paid) return 0;
  const payer = await db
    .prepare(
      `SELECT u.email AS email, u.emailVerified AS verified, u.timeZone AS timeZone,
         COALESCE(NULLIF(p.name, ''), NULLIF(u.name, '')) AS name
       FROM "user" u LEFT JOIN profile p ON p.owner_id = u.id WHERE u.id = ?`,
    )
    .bind(notice.payer)
    .first<Reader & { verified: number; name: string | null }>();
  const dayFor = (reader: Reader) => dayIn(notice.endsAt, readerTimeZone(env, reader.timeZone));
  // No account left: it was closed, and its places no longer say whose they were.
  const was = payer ? await payerWas(db, paid, notice.payer) : 'closed';
  let to: Reader[];
  let letter: (reader: Reader) => ReturnType<typeof compose>;
  if (notice.kind === 'admins_may_manage') {
    const other = await db
      .prepare(OTHER_ADMIN[paid.organisation ? 'organisation' : 'team'])
      .bind(paid.id, notice.payer)
      .first();
    to = other && payer?.verified ? [payer] : [];
    letter = (reader) => adminsMayManageEmail(env.BASE_URL, paid, dayFor(reader));
  } else if (notice.kind === 'cancelled') {
    const by = await db
      .prepare(
        `SELECT COALESCE(NULLIF(p.name, ''), NULLIF(u.name, '')) AS name
         FROM "user" u LEFT JOIN profile p ON p.owner_id = u.id WHERE u.id = ?`,
      )
      .bind(notice.by ?? '')
      .first<{ name: string | null }>();
    to = payer?.verified ? [payer] : [];
    letter = (reader) =>
      cancelledEmail(env.BASE_URL, paid, dayFor(reader), {
        by: by?.name ?? null,
        mayResume: notice.mayResume === true,
      });
  } else if (notice.kind === 'stopped') {
    // Someone whose account is closed was told as it closed (`billingLeavingStep`).
    to = payer?.verified ? [payer] : [];
    letter = (reader) => cardStoppedEmail(env.BASE_URL, paid, dayFor(reader), was);
  } else {
    const { results } = await db
      .prepare(ADMINS[paid.organisation ? 'organisation' : 'team'])
      .bind(paid.id, notice.payer)
      .all<Reader>();
    to = results;
    letter = (reader) =>
      cardNeededEmail(env.BASE_URL, paid, dayFor(reader), {
        payer: payer?.name ?? null,
        was,
        free: notice.free,
        reminder: notice.kind === 'reminder',
      });
  }
  let sent = 0;
  try {
    await sendToEach(to, async (reader) => {
      await sendEmail(env, { to: reader.email, ...letter(reader) });
      sent++;
    });
  } catch (error) {
    if (sent === 0) throw error;
    console.error('[billing] some billing emails failed', {
      kind: notice.kind,
      sent,
      of: to.length,
    });
  }
  return sent;
}

const PAYS_TIMEOUT_MS = 3_000;

/** What a closing account pays for besides its My Work, as the subscription service has it; none when it can't say. */
async function paysFor(env: Env, account: string): Promise<{ owner: string; endsAt: number }[]> {
  if (!env.SUBSCRIPTION || !env.SUBSCRIPTION_KEY) return [];
  try {
    const response = await env.SUBSCRIPTION.fetch(
      `${env.SUBSCRIPTION_URL ?? SUBSCRIPTION_API_URL}/internal/pays`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${env.SUBSCRIPTION_KEY}`,
          [SUBSCRIPTION_APP_HEADER]: 'liveworkspace.app',
        },
        body: JSON.stringify({ account }),
        signal: AbortSignal.timeout(PAYS_TIMEOUT_MS),
      },
    );
    // 404: Pro is off there, so nobody pays.
    if (!response.ok) return [];
    const read = (await response.json()) as { spaces?: { owner: string; endsAt: number }[] } | null;
    return Array.isArray(read?.spaces) ? read.spaces : [];
  } catch (error) {
    console.warn('[billing] what a closing account pays for could not be read', {
      error: error instanceof Error ? error.name : 'fetch_failed',
    });
    return [];
  }
}

/** Someone leaving may be who pays (teams/leaving.ts): the subscription service is nudged once they have gone. An account
 *  that closes has no address after it, so what its card paid for is read before, and it is told here. Never keeps
 *  anyone in: billing catches up by itself. */
export const billingLeavingStep = (env: Env): LeavingStep => ({
  refusal: 'billing_unavailable',
  async stop({ userId, reason }) {
    if (!env.SUBSCRIPTION) return null;
    const nudge = () => nudgeAboutPeople(env, [userId]);
    if (reason !== 'closed') return nudge;
    const pays = await paysFor(env, userId);
    if (pays.length === 0) return nudge;
    const reader = await env.AUTH_DB.prepare(
      'SELECT email, timeZone FROM "user" WHERE id = ? AND emailVerified = 1',
    )
      .bind(userId)
      .first<Reader>();
    return async () => {
      await nudge();
      if (!reader) return;
      for (const { owner, endsAt } of pays) {
        try {
          const paid = await paidFor(env.AUTH_DB, owner);
          // One that closed with the account ends with it.
          if (!paid) continue;
          const day = dayIn(endsAt, readerTimeZone(env, reader.timeZone));
          await sendEmail(env, {
            to: reader.email,
            ...cardStoppedEmail(env.BASE_URL, paid, day, 'closed'),
          });
        } catch {
          console.error('[billing] a closing payer’s email failed');
        }
      }
    };
  },
});
