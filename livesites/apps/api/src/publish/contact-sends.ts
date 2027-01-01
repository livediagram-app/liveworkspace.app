// Which Contact messages have been sent (docs/specs/040-publishing/blueprints/publish-api.md "A message sent twice"):
// one short row per message in the site registry's SQLite, by the id the host gave it, so a visitor who tries again
// after a send that timed out never makes a second card or email. It holds the id and a time, never who wrote or what,
// and is cleared once the host can no longer be keeping the message. The Durable Object's one thread makes each call
// atomic. Pure over `RegistrySql`; tests run it over node's SQLite.
import type { RegistrySql } from './registry-core';

/** How long a try holds its message: past the longest one can take (the person check, liveplanner, the email). */
export const SEND_HOLD_MS = 60_000;
/** How long a row is kept: the host keeps a message 10 minutes (check.ts `CHECK_TTL_S`), then no try can come. */
export const SEND_KEPT_MS = 15 * 60_000;

/** `open`: may be sent. `busy`: another try is sending it. `sent`. `unsure`: an email left and nothing says whether it
 *  arrived, so it is never sent again. */
export type SendState = 'open' | 'busy' | 'sent' | 'unsure';
/** Where a try is sending its message. */
export type SendBy = 'plan' | 'email';
/** How a try ended: `none`, nothing was made; `plan`, a card may have been (liveplanner makes it once, so it may be
 *  asked again); `email`, an email may have gone. */
export type SendEnd = 'sent' | 'none' | SendBy;

type Row = { step: 'sent' | SendBy; busy_until: number };

export class ContactSends {
  private ready = false;
  private readonly sql: RegistrySql;
  private readonly now: () => number;

  constructor(sql: RegistrySql, now: () => number = Date.now) {
    this.sql = sql;
    this.now = now;
  }

  private row(key: string): Row | null {
    if (!this.ready) {
      this.sql.script(
        `CREATE TABLE IF NOT EXISTS contact_sends (
           key        TEXT PRIMARY KEY,
           step       TEXT NOT NULL CHECK (step IN ('plan', 'email', 'sent')),
           busy_until INTEGER NOT NULL,
           at         INTEGER NOT NULL
         ) WITHOUT ROWID;
         CREATE INDEX IF NOT EXISTS contact_sends_by_at ON contact_sends (at);`,
      );
      this.ready = true;
    }
    return (
      this.sql.rows<Row>('SELECT step, busy_until FROM contact_sends WHERE key = ?', key)[0] ?? null
    );
  }

  private stateOf(row: Row | null): SendState {
    if (!row) return 'open';
    if (row.step === 'sent') return 'sent';
    if (row.busy_until > this.now()) return 'busy';
    return row.step === 'email' ? 'unsure' : 'open';
  }

  /** What is known of a message, changing nothing. */
  state(key: string): SendState {
    return this.stateOf(this.row(key));
  }

  /** Takes a message for one try. `planTried`: an earlier try may have made its card already. */
  claim(key: string, by: SendBy): { state: SendState; planTried: boolean } {
    const now = this.now();
    const row = this.row(key);
    const state = this.stateOf(row);
    if (state !== 'open') return { state, planTried: false };
    this.sql.run('DELETE FROM contact_sends WHERE at < ?', now - SEND_KEPT_MS);
    this.sql.run(
      `INSERT INTO contact_sends (key, step, busy_until, at) VALUES (?, ?, ?, ?)
       ON CONFLICT (key) DO UPDATE SET step = excluded.step, busy_until = excluded.busy_until`,
      key,
      by,
      now + SEND_HOLD_MS,
      now,
    );
    return { state, planTried: row?.step === 'plan' };
  }

  /** The try that holds a message turns to email: its plan took nothing. */
  toEmail(key: string): void {
    this.row(key);
    this.sql.run("UPDATE contact_sends SET step = 'email' WHERE key = ?", key);
  }

  /** How the try ended. */
  settle(key: string, end: SendEnd): void {
    this.row(key);
    if (end === 'none') this.sql.run('DELETE FROM contact_sends WHERE key = ?', key);
    else this.sql.run('UPDATE contact_sends SET step = ?, busy_until = 0 WHERE key = ?', end, key);
  }
}
