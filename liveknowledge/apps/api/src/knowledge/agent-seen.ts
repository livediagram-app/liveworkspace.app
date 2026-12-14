// The connections a knowledgebase has seen (docs/specs/030-knowledgebase/insights.md "Connected agents"):
// `agent_seen`, one row an API token that called a knowledge route here. It is what lets Connected Agents show what a
// connection may do (its token's kind and its person's role: agent-access.ts); the reads (`page_reads`) are counted
// under the agent's name alone.
//
// The row holds the token's id, never the token, and the id never leaves the room; and the account the token acts for
// (`person`, Work Tracker 1697), which the overview turns into a name on the server and never sends. It is written at most once an hour a token (`AGENT_SEEN_WRITE_GAP_MS`) unless
// what it says changed, so a busy agent costs one statement a request and a write an hour.
import {
  agentScopesFor,
  type AgentScope,
  type KnowledgeAgentDoor,
} from '@liveknowledge/api-schema';
import { AGENT_SEEN_DAYS, stableHash } from '@liveknowledge/knowledge';
import type { FrontDoor } from '../changesets/front-door';
import type { DocumentEnv } from '../types';
import { knowledgeDb } from './knowledge-db';

const DAY_MS = 86_400_000;
/** The least time between two writes of an unchanged row. Safe range: a minute to a day. */
const AGENT_SEEN_WRITE_GAP_MS = 3_600_000;
/** The most connections Connected Agents lists, the latest seen first. */
const AGENTS_LISTED = 50;

type Exec = (query: string) => unknown;
type ShareRole = 'edit' | 'participate' | 'view';

/** The schema step (document-schema.ts STEPS). */
export function agentSeenSchemaStep(exec: Exec): void {
  exec(`CREATE TABLE IF NOT EXISTS agent_seen (
    token_id TEXT PRIMARY KEY, name TEXT NOT NULL, door TEXT NOT NULL, read_only INTEGER NOT NULL DEFAULT 0,
    person_role TEXT NOT NULL, last_seen INTEGER NOT NULL
  )`);
  exec('CREATE INDEX IF NOT EXISTS agent_seen_last ON agent_seen (last_seen)');
}

/** The schema step (document-schema.ts V52): the account a token acts for, asked first so it runs again harmlessly.
 *  No backfill: a row from before gains it on its token's next call. */
export function agentSeenPersonSchemaStep(exec: Exec): void {
  const have = (exec('PRAGMA table_info(agent_seen)') as { toArray(): { name: unknown }[] })
    .toArray()
    .some((c) => String(c.name) === 'person');
  if (!have) exec('ALTER TABLE agent_seen ADD COLUMN person TEXT NULL');
}

export const doorOf = (door: FrontDoor): KnowledgeAgentDoor =>
  door === 'Mcp' ? 'mcp' : door === 'Cli' ? 'cli' : 'token';

type SeenNote = {
  tokenId: string;
  name: string;
  door: KnowledgeAgentDoor;
  readOnly: boolean;
  personRole: ShareRole;
  /** The account the token acts for; null where the request carries none. */
  person: string | null;
};

/** Note that a token called here. Answers whether a row was written (false inside the hour, nothing changed). */
export async function noteAgentSeen(
  env: DocumentEnv,
  seen: SeenNote,
  now = Date.now(),
): Promise<boolean> {
  const done = await knowledgeDb(env)
    .prepare(
      `INSERT INTO agent_seen (token_id, name, door, read_only, person_role, person, last_seen)
         VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (token_id) DO UPDATE SET name = excluded.name, door = excluded.door,
         read_only = excluded.read_only, person_role = excluded.person_role, person = excluded.person,
         last_seen = excluded.last_seen
       WHERE agent_seen.last_seen <= excluded.last_seen - ? OR agent_seen.name <> excluded.name
          OR agent_seen.door <> excluded.door OR agent_seen.read_only <> excluded.read_only
          OR agent_seen.person_role <> excluded.person_role OR agent_seen.person IS NOT excluded.person`,
    )
    .bind(
      seen.tokenId,
      seen.name,
      seen.door,
      seen.readOnly ? 1 : 0,
      seen.personRole,
      seen.person,
      now,
      AGENT_SEEN_WRITE_GAP_MS,
    )
    .run();
  return (done.meta.changes ?? 0) > 0;
}

export type SeenAgent = {
  /** The row's id for a client: a hash of the token's id. */
  id: string;
  name: string;
  door: KnowledgeAgentDoor;
  scopes: AgentScope[];
  lastSeenAt: number;
  /** The account the token acts for, for the server to name; never sent. Null for a row from before it was kept. */
  person: string | null;
};

type SeenRow = {
  tokenId: string;
  name: string;
  door: string;
  readOnly: number;
  personRole: string;
  person: string | null;
  lastSeen: number;
};

const roleOf = (v: string): ShareRole => (v === 'edit' || v === 'participate' ? v : 'view');

/** The connections seen in the last `AGENT_SEEN_DAYS` days, the latest first, each with what it holds now: one
 *  read of at most `AGENTS_LISTED` rows. */
export async function seenAgents(env: DocumentEnv, now = Date.now()): Promise<SeenAgent[]> {
  const { results } = await knowledgeDb(env)
    .prepare(
      `SELECT s.token_id AS tokenId, s.name AS name, s.door AS door, s.read_only AS readOnly,
              s.person_role AS personRole, s.person AS person, s.last_seen AS lastSeen
         FROM agent_seen s
        WHERE s.last_seen > ? ORDER BY s.last_seen DESC, s.token_id ASC LIMIT ${AGENTS_LISTED}`,
    )
    .bind(now - AGENT_SEEN_DAYS * DAY_MS)
    .all<SeenRow>();
  return (results ?? []).map((row) => {
    return {
      id: stableHash('agent', row.tokenId),
      name: row.name,
      door: row.door === 'mcp' || row.door === 'cli' ? row.door : 'token',
      scopes: agentScopesFor({ readOnly: row.readOnly === 1, role: roleOf(row.personRole) }),
      lastSeenAt: row.lastSeen,
      person: row.person || null,
    };
  });
}

/** The daily prune: connections not seen in the days the reads are kept. */
export const pruneAgentSeen = (now: number, keptDays: number) => ({
  sql: 'DELETE FROM agent_seen WHERE last_seen <= ?',
  params: [now - keptDays * DAY_MS],
});
