// An agent's upload URL for one picture (docs/specs/015-api/mcp-server.md §4.5b "A file on disk", api.md "Images",
// Work Tracker 1718), kept in the plan's own SQLite (plan-schema.ts step 48, `image_upload_tickets`). A ticket is the
// SHA-256 of the URL's secret, never the secret, with whose gallery the picture goes to, the size limit the minter had,
// the name and the tool. It is bound to this plan (a row of this plan's object), lasts IMAGE_UPLOAD_TICKET_TTL_MS, and
// is taken once: one statement deletes and answers it, so a second PUT finds nothing.

// How long an upload URL lasts: long enough for an agent to run one command, short enough that a leaked one is dead
// soon after.
export const IMAGE_UPLOAD_TICKET_TTL_MS = 10 * 60 * 1000;

// The most tickets waiting on one plan: a runaway agent minting in a loop is refused, never filling the plan's store.
export const IMAGE_UPLOAD_TICKETS_MAX = 50;

// The table, as plan-schema.ts appends it.
export const IMAGE_UPLOAD_TICKETS_SCHEMA = `
CREATE TABLE IF NOT EXISTS image_upload_tickets (
  plan_id     TEXT    NOT NULL,
  ticket_hash TEXT    NOT NULL,
  owner       TEXT    NOT NULL,
  allowance   TEXT    NOT NULL,
  name        TEXT,
  source      TEXT,
  expires_at  INTEGER NOT NULL,
  PRIMARY KEY (plan_id, ticket_hash)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS image_upload_tickets_expiry ON image_upload_tickets (plan_id, expires_at);
`;

type Sql = {
  exec(query: string, ...bindings: unknown[]): { toArray(): Record<string, unknown>[] };
};

// What a ticket carries to its PUT: the gallery it uploads into (a media owner), the allowance the upload route read
// for the minter (JSON, as `imageUploadAllowance` answered it), the picture's name and the tool that asked.
export type UploadTicket = {
  owner: string;
  allowance: string;
  name: string | null;
  source: string | null;
};

// Records a ticket, dropping the plan's lapsed ones first. 'full' when IMAGE_UPLOAD_TICKETS_MAX are still waiting.
export function mintUploadTicketHere(
  sql: Sql,
  planId: string,
  hash: string,
  ticket: UploadTicket,
  now: number,
): 'minted' | 'full' {
  sql.exec('DELETE FROM image_upload_tickets WHERE plan_id = ? AND expires_at <= ?', planId, now);
  const [counted] = sql
    .exec('SELECT COUNT(*) AS n FROM image_upload_tickets WHERE plan_id = ?', planId)
    .toArray();
  if (Number(counted!.n) >= IMAGE_UPLOAD_TICKETS_MAX) return 'full';
  sql.exec(
    `INSERT INTO image_upload_tickets (plan_id, ticket_hash, owner, allowance, name, source, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    planId,
    hash,
    ticket.owner,
    ticket.allowance,
    ticket.name,
    ticket.source,
    now + IMAGE_UPLOAD_TICKET_TTL_MS,
  );
  return 'minted';
}

// Takes the ticket `hash` names, once: deleted as it is read, so it never answers twice. Null for one this plan never
// made, one already taken, or one past its time.
export function takeUploadTicketHere(
  sql: Sql,
  planId: string,
  hash: string,
  now: number,
): UploadTicket | null {
  const [row] = sql
    .exec(
      `DELETE FROM image_upload_tickets WHERE plan_id = ? AND ticket_hash = ?
        RETURNING owner, allowance, name, source, expires_at`,
      planId,
      hash,
    )
    .toArray();
  if (!row || Number(row.expires_at) <= now) return null;
  return {
    owner: String(row.owner),
    allowance: String(row.allowance),
    name: typeof row.name === 'string' ? row.name : null,
    source: typeof row.source === 'string' ? row.source : null,
  };
}
