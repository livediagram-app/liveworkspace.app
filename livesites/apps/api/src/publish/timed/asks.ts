// Words from outside the site, kept until a person says yes (docs/specs/040-publishing/timed-changes.md "Words from
// outside"; blueprint timed-changes.md "Asking"): the exact words, who was asked, and what was said. A yes puts up
// what is kept here and nothing else, so words that changed since are asked about again. The newest of a rule's
// replaces the one before it, and one nobody answers is dropped.
import { sendPush } from '@liveworkspace/auth-client';
import type { ItemRule } from '@liveworkspace/automations/item';
import type { StepOutcome } from '@liveworkspace/automations/room';
import type { AskState } from '@livesites/api-schema/publish';
import { sameValue, type TimedPart } from '@livesites/design/site';
import { accountCredentials } from '../../auth/accounts';
import { kitMail } from '../../site-room/automations/kit-mail';
import { siteItemOutline, siteItemUrl } from '../../site-room/automations/kit-outline';
import type { SiteEnv } from '../../types';
import { ASK_FOR_MS } from '../constants';
import { ensurePublishSchema } from '../publish-schema';
import { timedRecord } from './timed-store';

export type Ask = {
  id: string;
  rule: string;
  state: AskState;
  at: number;
  name: string;
  moment: number;
  parts: TimedPart[];
  saidAt?: number;
  by?: string | null;
  /** Another was asked before it was answered. */
  again?: true;
};
type Row = { id: string; rule: string; state: AskState; at: number; body: string };
const askOf = (row: Row): Ask => ({
  ...(JSON.parse(row.body) as Omit<Ask, 'id' | 'rule' | 'state' | 'at'>),
  id: row.id,
  rule: row.rule,
  state: row.state,
  at: Number(row.at),
});

/** People asked at once: an item's people, however many its team has. */
const ASKED_MAX = 25;
/** Answers kept for the panel, the newest. */
export const ASKS_SHOWN_MAX = 10;
const ASKS_KEPT_MAX = 50;

const write = (db: D1Database, a: Ask) => {
  const { id, rule, state, at, ...body } = a;
  return db
    .prepare(
      `INSERT INTO publish_asks (id, rule, state, at, body) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET state = excluded.state, body = excluded.body`,
    )
    .bind(id, rule, state, at, JSON.stringify(body))
    .run();
};

export async function asksKept(db: D1Database, limit = ASKS_SHOWN_MAX): Promise<Ask[]> {
  await ensurePublishSchema(db);
  const { results } = await db
    .prepare(
      "SELECT * FROM publish_asks ORDER BY state = 'waiting' DESC, at DESC, rowid DESC LIMIT ?",
    )
    .bind(limit)
    .all<Row>();
  return results.map(askOf);
}

export async function askKept(db: D1Database, id: string): Promise<Ask | null> {
  await ensurePublishSchema(db);
  const row = await db.prepare('SELECT * FROM publish_asks WHERE id = ?').bind(id).first<Row>();
  return row ? askOf(row) : null;
}

export const answered = (
  db: D1Database,
  ask: Ask,
  state: AskState,
  by: string | null,
  now = Date.now(),
): Promise<unknown> => write(db, { ...ask, state, saidAt: now, by });

export const saying = (parts: readonly TimedPart[]): string =>
  JSON.stringify(parts.map((p) => (p.kind === 'notice' ? [p.notice] : [p.target, p.now])));

/** Asks about a run's words, and tells everyone who can answer. The same words again are not asked twice. */
export async function askFirst(
  env: SiteEnv,
  siteId: string,
  rule: ItemRule,
  at: { moment: number; parts: TimedPart[] },
): Promise<StepOutcome> {
  const db = env.SITE_DB;
  await ensurePublishSchema(db);
  const now = Date.now();
  const same = (parts: readonly TimedPart[]) => saying(parts) === saying(at.parts);
  const up = await timedRecord(db, rule.id);
  if (up?.phase === 'up' && same(up.parts))
    return { ok: false, text: 'The site says that already', skip: true };
  const waiting = (await asksKept(db, ASKS_KEPT_MAX)).filter(
    (a) => a.rule === rule.id && a.state === 'waiting',
  );
  if (waiting.some((a) => same(a.parts)))
    return { ok: false, text: 'Those words are waiting for a yes already', skip: true };
  for (const a of waiting) await answered(db, a, 'replaced', null, now);
  const ask: Ask = {
    id: crypto.randomUUID(),
    rule: rule.id,
    state: 'waiting',
    at: now,
    name: rule.name,
    moment: at.moment,
    parts: at.parts.map((p) => {
      if (p.kind === 'notice' || !up) return p;
      const held = up.parts.find((o) => o.kind === 'part' && sameValue(o.now, p.now));
      return held?.kind === 'part' && held.was !== undefined ? { ...p, was: held.was } : p;
    }),
    ...(waiting.length ? { again: true as const } : {}),
  };
  await write(db, ask);
  await db
    .prepare(
      `DELETE FROM publish_asks WHERE state != 'waiting' AND id NOT IN
         (SELECT id FROM publish_asks ORDER BY at DESC, rowid DESC LIMIT ?)`,
    )
    .bind(ASKS_KEPT_MAX)
    .run();
  env.PUBLISH_CHANGED?.();
  env.TIMED?.owe();
  await tellPeople(env, siteId, ask);
  return { ok: true, text: 'Asked a person first. Nothing changes until one says yes' };
}

const wordsIn = (parts: readonly TimedPart[]): string =>
  parts
    .map((p) =>
      p.kind === 'notice' ? p.notice.words : typeof p.now === 'string' ? p.now : (p.name ?? ''),
    )
    .filter(Boolean)
    .map((w) => `“${w}”`)
    .join('\n');

// The people who may answer: the owner and the team's joined people. Each by email, and by a phone notification that
// says nothing of the words.
async function tellPeople(env: SiteEnv, siteId: string, ask: Ask): Promise<void> {
  try {
    const { people, name } = await siteItemOutline(env, siteId);
    const asked = people.filter((p) => p.id.startsWith('user_')).slice(0, ASKED_MAX);
    const mail = kitMail(env, siteId);
    const credentials = accountCredentials(env);
    await Promise.all([
      ...(mail
        ? asked.map((p) =>
            mail.sendToPerson(p.id, {
              subject: `Check new words for ${name} before visitors see them`,
              body: `The rule “${ask.name}” wants to put this on your site:\n\n${wordsIn(ask.parts)}\n\nThe words come from outside the site, so nothing changes until someone who can edit it says yes. Open the site and press Publish to see them. They are dropped after 7 days.`,
              rule: ask.name,
            }),
          )
        : []),
      ...(credentials
        ? [
            sendPush(
              credentials,
              asked.map((p) => ({
                userId: p.id,
                kind: 'action' as const,
                title: `Check new words for ${name}`,
                url: siteItemUrl(env, siteId),
                tag: `ask:${siteId}`.replace(/[^A-Za-z0-9:_-]/g, '_').slice(0, 64),
              })),
            ),
          ]
        : []),
    ]);
  } catch (err) {
    console.warn('[timed] nobody asked', { siteId, reason: String(err) });
  }
}

/** Words a person said yes to, live at last after their first publish failed: no longer waiting. */
export async function wentLive(
  db: D1Database,
  rule: string,
  parts: readonly TimedPart[],
): Promise<void> {
  const said = saying(parts);
  for (const a of await asksKept(db, ASKS_KEPT_MAX))
    if (a.rule === rule && a.state === 'waiting' && saying(a.parts) === said)
      await answered(db, a, 'live', a.by ?? null);
}

/** Notes who said yes to words whose publish failed, so they are named once it goes up. */
export const saidYes = (db: D1Database, ask: Ask, by: string | null): Promise<unknown> =>
  write(db, { ...ask, state: 'waiting', by });

/** Words nobody answered in a week are dropped. */
export async function expireAsks(db: D1Database, now: number): Promise<void> {
  const { results } = await db
    .prepare("SELECT * FROM publish_asks WHERE state = 'waiting' AND at <= ?")
    .bind(now - ASK_FOR_MS)
    .all<Row>();
  for (const row of results) await answered(db, askOf(row), 'dropped', null, now);
}

export async function nextAskDue(db: D1Database): Promise<number | null> {
  const row = await db
    .prepare("SELECT MIN(at) AS at FROM publish_asks WHERE state = 'waiting'")
    .first<{ at: number | null }>();
  return row?.at == null ? null : Number(row.at) + ASK_FOR_MS;
}

/** A deleted rule's: one still waiting can't be answered any more. */
export const dropAsks = (db: D1Database, rule: string): Promise<unknown> =>
  db.prepare("DELETE FROM publish_asks WHERE rule = ? AND state = 'waiting'").bind(rule).run();
