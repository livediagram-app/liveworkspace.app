// The emails about a payer who left (subscription.md "Whose card pays", Who is told), sent by accounts, which has the
// addresses. Each is claimed before it is asked for, so two runs at once, or an answer lost on the way, never send one
// twice: a claim is let go only when accounts says that nobody was sent it.

import { sendBillingNotice, type BillingNotice } from '@liveworkspace/auth-client';
import { accountCredentials } from '@liveworkspace/auth-client/api-tokens';
import {
  ADMINS_NOTICE_MS,
  CANCEL_SHOWS_WITHIN_MS,
  NOTICE_TIMEOUT_MS,
  NOTICES_PER_RUN,
  PAYER_RECHECK_EVERY_MS,
  REMIND_BEFORE_MS,
} from '../config';
import { accountsUrl, type Env } from '../env';
import { atAccounts } from '../spaces';
import { liveUntil, stateAt, type SubscriptionRow } from '../subscriptions/state';
import { readSubscription } from '../subscriptions/store';
import { readPayer, type PayerRow } from './store';

/** Those with an email still to go: confirmed stopped, never before, since that is what it says. */
export const NOTICES_DUE = `SELECT p.* FROM subscription_payers p
  LEFT JOIN subscriptions s ON s.owner = p.owner AND s.provider_ref = p.subscription
  WHERE p.left_at IS NOT NULL AND p.stopped_at IS NOT NULL
    AND (p.told_payer_at IS NULL OR (p.handed_to IS NULL AND (p.told_admins_at IS NULL
      OR (p.reminded_at IS NULL AND MAX(s.period_end, COALESCE(s.grace_end, 0)) <= ?))))
  ORDER BY p.left_at LIMIT ?`;

type Column = 'told_payer_at' | 'told_admins_at' | 'reminded_at';

async function claim(
  db: D1Database,
  payer: PayerRow,
  columns: readonly Column[],
  now: number,
): Promise<boolean> {
  const claimed = await db
    .prepare(
      `UPDATE subscription_payers SET ${columns.map((c) => `${c} = ?2`).join(', ')}
       WHERE subscription = ?1 AND ${columns[0]} IS NULL`,
    )
    .bind(payer.subscription, now)
    .run();
  return claimed.meta.changes === 1;
}

async function send(
  env: Env,
  payer: PayerRow,
  kind: BillingNotice['kind'],
  columns: readonly Column[],
  { endsAt, paidUntilThen }: Pick<BillingNotice, 'endsAt' | 'paidUntilThen'>,
  now: number,
  fetcher: typeof fetch,
): Promise<boolean> {
  const db = env.SUBSCRIPTION_DB;
  const credentials = accountCredentials({ ...env, ACCOUNTS_URL: accountsUrl(env) });
  if (!credentials || !(await claim(db, payer, columns, now))) return false;
  try {
    const sent = await sendBillingNotice(
      credentials,
      {
        kind,
        owner: atAccounts(payer.owner),
        payer: payer.account!,
        endsAt,
        paidUntilThen,
      },
      (input, init) => fetcher(input, { ...init, signal: AbortSignal.timeout(NOTICE_TIMEOUT_MS) }),
    );
    if (sent === 'sent') return true;
    await db
      .prepare(
        `UPDATE subscription_payers SET ${columns.map((c) => `${c} = NULL`).join(', ')} WHERE subscription = ?`,
      )
      .bind(payer.subscription)
      .run();
    if (sent === 'refused')
      console.error(
        '[subscription] accounts refuses this Worker’s billing emails, so nobody was sent one: ACCOUNTS_CLIENT_ID names a client that belongs to an app, or that accounts doesn’t know. It must be registered with --no-app. Trying again next run',
        { kind },
      );
    else
      console.warn('[subscription] a billing email was not sent: trying again next run', { kind });
  } catch (error) {
    console.error('[subscription] a billing email may not have been sent, and is not repeated', {
      kind,
      error: String(error),
    });
  }
  return false;
}

/** Sends one payer's due emails. Answers how many went. */
async function tell(
  env: Env,
  payer: PayerRow,
  row: SubscriptionRow | null,
  now: number,
  fetcher: typeof fetch,
): Promise<number> {
  const db = env.SUBSCRIPTION_DB;
  const until = row ? liveUntil(row) : 0;
  // Pro over by the time it could be said: it ended the day they left, as far as they are concerned.
  const day = { endsAt: until || payer.left_at!, paidUntilThen: row?.grace_end === null };
  let told = 0;
  if (
    payer.told_payer_at === null &&
    (await send(env, payer, 'stopped', ['told_payer_at'], day, now, fetcher))
  )
    told++;
  // An organisation takes the space on: they are asked for a card only if it no longer does.
  if (payer.handed_to !== null) return told;
  // Nothing to ask the admins for: another card pays already, or the space is on Free.
  if (!row || until <= now) {
    await claim(db, payer, ['told_admins_at'], now);
    await claim(db, payer, ['reminded_at'], now);
    return told;
  }
  const soon = until - now <= REMIND_BEFORE_MS;
  if (payer.told_admins_at === null) {
    // Within the week already, the first is the reminder too.
    const columns: Column[] = soon ? ['told_admins_at', 'reminded_at'] : ['told_admins_at'];
    if (await send(env, payer, 'card_needed', columns, day, now, fetcher)) told++;
  } else if (payer.reminded_at === null && soon) {
    if (await send(env, payer, 'reminder', ['reminded_at'], day, now, fetcher)) told++;
  }
  return told;
}

/** Sends every email due about payers who left, up to a run's most. Answers how many went. */
export async function tellAboutLeavers(
  env: Env,
  now: number,
  fetcher: typeof fetch = fetch,
): Promise<number> {
  const db = env.SUBSCRIPTION_DB;
  const { results } = await db
    .prepare(NOTICES_DUE)
    .bind(now + REMIND_BEFORE_MS, NOTICES_PER_RUN)
    .all<PayerRow>();
  let told = 0;
  for (const payer of results) {
    const held = await readSubscription(db, payer.owner);
    const row = held?.provider_ref === payer.subscription ? held : null;
    told += await tell(env, payer, row, now, fetcher);
  }
  return told;
}

/** Payers from before the checkout said what their space's other admins may do, longest unasked about first. A person's
 *  own My Work not converted yet is theirs alone to pay for, and one seat has no other admin. */
export const UNTOLD = `SELECT p.* FROM subscription_payers p
  JOIN subscriptions s ON s.owner = p.owner AND s.provider_ref = p.subscription AND s.state != 'ended' AND s.seats > 1
  WHERE p.admins_from IS NULL AND p.account IS NOT NULL AND p.left_at IS NULL AND p.replaced_at IS NULL
    AND p.owner NOT LIKE 'p:%' AND p.admins_asked_at <= ?
  ORDER BY p.admins_asked_at LIMIT ?`;

/** Tells each that their space's other admins will be able to cancel or pay instead, a week before they can. Accounts
 *  sends nothing where there is no other admin, and is asked again a day later. Answers how many were told. */
export async function tellAboutAdmins(
  env: Env,
  now: number,
  fetcher: typeof fetch = fetch,
): Promise<number> {
  const db = env.SUBSCRIPTION_DB;
  const credentials = accountCredentials({ ...env, ACCOUNTS_URL: accountsUrl(env) });
  if (!credentials) return 0;
  const { results } = await db
    .prepare(UNTOLD)
    .bind(now - PAYER_RECHECK_EVERY_MS, NOTICES_PER_RUN)
    .all<PayerRow>();
  const from = now + ADMINS_NOTICE_MS;
  let told = 0;
  for (const payer of results) {
    // Claimed first, so two runs never send it twice.
    const claimed = await db
      .prepare(
        `UPDATE subscription_payers SET admins_from = ?2, admins_asked_at = ?3
         WHERE subscription = ?1 AND admins_from IS NULL`,
      )
      .bind(payer.subscription, from, now)
      .run();
    if (claimed.meta.changes !== 1) continue;
    let sent = false;
    try {
      sent =
        (await sendBillingNotice(
          credentials,
          {
            kind: 'admins_may_manage',
            owner: atAccounts(payer.owner),
            payer: payer.account!,
            endsAt: from,
            paidUntilThen: false,
          },
          (input, init) =>
            fetcher(input, { ...init, signal: AbortSignal.timeout(NOTICE_TIMEOUT_MS) }),
        )) === 'sent';
    } catch (error) {
      console.warn('[subscription] a payer may not have been told of the other admins', {
        error: String(error),
      });
    }
    if (sent) told++;
    // Nobody was told, or nobody knows: it never takes effect on a guess, at the cost of a second email.
    else
      await db
        .prepare(
          'UPDATE subscription_payers SET admins_from = NULL WHERE subscription = ? AND admins_from = ?',
        )
        .bind(payer.subscription, from)
        .run();
  }
  return told;
}

/** Cancels by another admin that whoever pays is still to be told of. */
export const CANCELS_TO_TELL = `SELECT subscription FROM subscription_payers
  WHERE cancelled_by IS NOT NULL ORDER BY cancelled_at LIMIT ?`;

/** Tells whoever pays that another admin cancelled it, once it is set to end, and drops it where that is no longer so.
 *  Claimed first, so a cancel is never told of twice. Answers whether it went; never throws for an email that didn't. */
export async function tellAboutCancel(
  env: Env,
  subscription: string,
  now: number,
  fetcher: typeof fetch = fetch,
): Promise<boolean> {
  const db = env.SUBSCRIPTION_DB;
  const payer = await readPayer(db, subscription);
  const by = payer?.cancelled_by;
  if (!payer || !by) return false;
  const held = await readSubscription(db, payer.owner);
  const row = held?.provider_ref === subscription ? held : null;
  const state = row ? stateAt(row, now) : 'ended';
  const theirs = payer.account !== null && payer.left_at === null && payer.replaced_at === null;
  if (!row || !theirs || state !== 'cancelling') {
    // Stripe may have taken a cancel whose answer was lost: its webhook says so soon, or it never was.
    const mayShow =
      theirs && state !== 'ended' && payer.cancelled_at! > now - CANCEL_SHOWS_WITHIN_MS;
    if (!mayShow)
      await db
        .prepare(
          'UPDATE subscription_payers SET cancelled_by = NULL WHERE subscription = ? AND cancelled_by = ?',
        )
        .bind(subscription, by)
        .run();
    return false;
  }
  const credentials = accountCredentials({ ...env, ACCOUNTS_URL: accountsUrl(env) });
  if (!credentials) return false;
  // The clock now, not the request's: every request that began before this is the same cancel.
  const claimedAt = Date.now();
  const claimed = await db
    .prepare(
      `UPDATE subscription_payers SET cancelled_by = NULL, cancelled_at = ?3
       WHERE subscription = ?1 AND cancelled_by = ?2`,
    )
    .bind(subscription, by, claimedAt)
    .run();
  if (claimed.meta.changes !== 1) return false;
  try {
    const sent = await sendBillingNotice(
      credentials,
      {
        kind: 'cancelled',
        owner: atAccounts(payer.owner),
        payer: payer.account!,
        endsAt: liveUntil(row),
        paidUntilThen: row.grace_end === null,
        by,
        mayResume: payer.handed_to === null,
      },
      (input, init) => fetcher(input, { ...init, signal: AbortSignal.timeout(NOTICE_TIMEOUT_MS) }),
    );
    if (sent === 'sent') return true;
    await db
      .prepare(
        `UPDATE subscription_payers SET cancelled_by = ?2
         WHERE subscription = ?1 AND cancelled_by IS NULL AND cancelled_at = ?3`,
      )
      .bind(subscription, by, claimedAt)
      .run();
    console.warn('[subscription] a payer was not told of a cancel: trying again next run', {
      sent,
    });
  } catch (error) {
    console.error(
      '[subscription] a payer may not have been told of a cancel, and is not asked again',
      {
        error: String(error),
      },
    );
  }
  return false;
}

/** The sweep's: every cancel still to be told of. Answers how many were. */
export async function tellAboutCancels(
  env: Env,
  now: number,
  fetcher: typeof fetch = fetch,
): Promise<number> {
  const { results } = await env.SUBSCRIPTION_DB.prepare(CANCELS_TO_TELL)
    .bind(NOTICES_PER_RUN)
    .all<{ subscription: string }>();
  let told = 0;
  for (const { subscription } of results)
    if (await tellAboutCancel(env, subscription, now, fetcher)) told++;
  return told;
}
