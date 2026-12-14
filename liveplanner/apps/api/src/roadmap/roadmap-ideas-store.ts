// The ideas visitors suggested on a public roadmap (docs/specs/026-plan/public-roadmap.md "Ideas: limits and trust";
// blueprint public-roadmap.md "Data and persistence"), in the plan's own SQLite: which card each idea made and the
// browser's hashed voter id, so Your Ideas lists them for that browser alone and the hourly limits are counted. No
// address, name or email is kept. Unpublish drops a roadmap's rows.
import type { PlanEnv } from '../types';

// A plan schema step (plan-room/plan-schema.ts V47), append-only like every other.
export const ROADMAP_IDEAS_SCHEMA = `
CREATE TABLE IF NOT EXISTS roadmap_ideas (
  code        TEXT    NOT NULL,
  card_id     TEXT    NOT NULL,
  voter       TEXT    NOT NULL,
  created_at  INTEGER NOT NULL,
  PRIMARY KEY (code, card_id)
);
CREATE INDEX IF NOT EXISTS roadmap_ideas_voter ON roadmap_ideas (code, voter, created_at);
CREATE INDEX IF NOT EXISTS roadmap_ideas_time ON roadmap_ideas (code, created_at);
`;

const HOUR_MS = 3_600_000;

/** How many ideas the roadmap took in the last hour, from everyone and from this voter. */
export async function roadmapIdeasThisHour(
  env: PlanEnv,
  code: string,
  voter: string,
  now: number,
): Promise<{ all: number; mine: number }> {
  const row = await env.PLAN_DB.prepare(
    `SELECT COUNT(*) AS all_n, COALESCE(SUM(voter = ?), 0) AS mine_n
       FROM roadmap_ideas WHERE code = ? AND created_at > ?`,
  )
    .bind(voter, code, now - HOUR_MS)
    .first<{ all_n: number; mine_n: number }>();
  return { all: Number(row?.all_n ?? 0), mine: Number(row?.mine_n ?? 0) };
}

/** An idea's row, once its card is made. */
export async function recordRoadmapIdea(
  env: PlanEnv,
  code: string,
  cardId: string,
  voter: string,
  now: number,
): Promise<void> {
  await env.PLAN_DB.prepare(
    'INSERT OR IGNORE INTO roadmap_ideas (code, card_id, voter, created_at) VALUES (?, ?, ?, ?)',
  )
    .bind(code, cardId, voter, now)
    .run();
}

/** The cards this voter's ideas made on the roadmap, newest first, at most `limit`. */
export async function roadmapIdeasOf(
  env: PlanEnv,
  code: string,
  voter: string,
  limit: number,
): Promise<string[]> {
  const res = await env.PLAN_DB.prepare(
    `SELECT card_id FROM roadmap_ideas WHERE code = ? AND voter = ?
      ORDER BY created_at DESC, card_id LIMIT ?`,
  )
    .bind(code, voter, limit)
    .all<{ card_id: string }>();
  return (res.results ?? []).map((r) => r.card_id);
}

/** Every idea row of a roadmap dropped (Unpublish). */
export async function dropRoadmapIdeas(env: PlanEnv, code: string): Promise<void> {
  await env.PLAN_DB.prepare('DELETE FROM roadmap_ideas WHERE code = ?').bind(code).run();
}
