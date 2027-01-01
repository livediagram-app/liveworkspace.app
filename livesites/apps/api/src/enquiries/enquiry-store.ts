// The Enquiries tables' reads and writes (docs/specs/040-publishing/blueprints/enquiries.md "Tables"), straight on the
// room's SQLite and never through the content's database, so none is an edit of the site. Synchronous, so the keeper's
// steps are atomic in the room's one thread. An enquiry past its day is never read again, whether or not its row has
// gone yet.
import type { Sql } from '@liveworkspace/automations/room';
import {
  ENQUIRIES_MAX,
  ENQUIRIES_PAGE,
  ENQUIRY_SENT_KEPT_DAYS,
  ENQUIRY_UNSENT_KEPT_DAYS,
  type EnquiriesAnswer,
  type Enquiry,
  type EnquiryAnswer,
  type EnquiryFilter,
  type EnquiryReason,
  type EnquiryRow,
  type EnquiryState,
} from '@livesites/api-schema/enquiries';
import { startOf, visitorEmail, writerOf } from './answers';
import type { Places, Rules, Standing } from './enquiry-state';

const DAY_MS = 24 * 60 * 60 * 1000;

export type Kept = {
  id: string;
  section: string;
  page: string;
  at: number;
  answers: EnquiryAnswer[];
  state: EnquiryState;
  reason: EnquiryReason | null;
  places: Places;
  rules: Rules;
  tries: number;
  repliedAt: number | null;
  deleteAfter: number;
};

type Raw = Record<string, unknown>;

const json = <T>(v: unknown, none: T): T => {
  try {
    return JSON.parse(String(v)) as T;
  } catch {
    return none;
  }
};
const number = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));

const keptOf = (r: Raw): Kept => ({
  id: String(r['id']),
  section: String(r['section']),
  page: String(r['page']),
  at: Number(r['at']),
  answers: json<EnquiryAnswer[]>(r['answers'], []),
  state: r['state'] as EnquiryState,
  reason: (r['reason'] as EnquiryReason | null) ?? null,
  places: json<Places>(r['places'], {}),
  rules: json<Rules>(r['rules'], {}),
  tries: Number(r['tries']),
  repliedAt: number(r['replied_at']),
  deleteAfter: Number(r['delete_after']),
});

export const rowOf = (k: Kept): EnquiryRow => ({
  id: k.id,
  section: k.section,
  page: k.page,
  at: k.at,
  who: writerOf(k.answers),
  email: visitorEmail(k.answers),
  start: startOf(k.answers),
  state: k.state,
  reason: k.reason,
  repliedAt: k.repliedAt,
  deleteAfter: k.deleteAfter,
});
export const enquiryOfKept = (k: Kept): Enquiry => ({
  ...rowOf(k),
  answers: k.answers,
  places: Object.entries(k.places).map(([key, p]) => ({
    key,
    label: p.label,
    state: p.state,
    ...(p.reason ? { reason: p.reason } : {}),
    at: p.at,
  })),
});

const FILTERS: Readonly<Record<EnquiryFilter, string>> = {
  all: '1',
  unsent: "state != 'sent'",
  unreplied: 'replied_at IS NULL',
};

// A search's words as LIKE reads them: nothing typed is a pattern.
const like = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export type Forms = { section: string; rule: string; moved: boolean };

export class EnquiryStore {
  private readonly sql: () => Sql;

  constructor(sql: () => Sql) {
    this.sql = sql;
  }

  private rows(query: string, ...bindings: unknown[]): Raw[] {
    return this.sql()
      .exec(query, ...bindings)
      .toArray() as Raw[];
  }
  private one(query: string, ...bindings: unknown[]): number {
    return Number(this.rows(query, ...bindings)[0]?.['n'] ?? 0);
  }

  // ---- Keeping -----------------------------------------------------------------------------------------------------

  has(id: string): boolean {
    return this.rows('SELECT 1 AS n FROM enquiries WHERE id = ?', id).length > 0;
  }

  /** Keeps one. `again`: it is kept already. `full`: every one kept is unsent, so nothing may make room. */
  keep(
    e: { id: string; section: string; page: string; answers: EnquiryAnswer[] },
    now: number,
    max = ENQUIRIES_MAX,
  ): 'kept' | 'again' | 'full' {
    if (this.has(e.id)) return 'again';
    const over = this.one('SELECT COUNT(*) AS n FROM enquiries') - max + 1;
    if (over > 0) {
      const gone = this.rows(
        `DELETE FROM enquiries WHERE id IN
           (SELECT id FROM enquiries WHERE state = 'sent' OR delete_after <= ? ORDER BY at LIMIT ?) RETURNING id`,
        now,
        over,
      );
      if (gone.length < over) return 'full';
    }
    this.sql().exec(
      `INSERT INTO enquiries (id, section, page, at, answers, state, raised_at, delete_after)
       VALUES (?, ?, ?, ?, ?, 'new', ?, ?)`,
      e.id,
      e.section,
      e.page,
      now,
      JSON.stringify(e.answers),
      now,
      now + ENQUIRY_UNSENT_KEPT_DAYS * DAY_MS,
    );
    return 'kept';
  }

  get(id: string, now: number): Kept | null {
    const row = this.rows('SELECT * FROM enquiries WHERE id = ? AND delete_after > ?', id, now)[0];
    return row ? keptOf(row) : null;
  }

  /** What it was sent to and how its rules ended, as they now stand; and with them its state. Sent, it goes 30 days
   *  from the moment it was. */
  write(k: Pick<Kept, 'id' | 'places' | 'rules'>, s: Standing, now: number): void {
    this.sql().exec(
      `UPDATE enquiries SET places = ?, rules = ?, reason = ?, retry_at = ?,
         delete_after = CASE WHEN ?5 = state THEN delete_after
                             WHEN ?5 = 'sent' THEN ?6
                             ELSE at + ?7 END,
         state = ?5
       WHERE id = ?8`,
      JSON.stringify(k.places),
      JSON.stringify(k.rules),
      s.reason,
      s.retryAt,
      s.state,
      now + ENQUIRY_SENT_KEPT_DAYS * DAY_MS,
      ENQUIRY_UNSENT_KEPT_DAYS * DAY_MS,
      k.id,
    );
  }

  /** Started again: no result yet, and one more try. Answers which try this is. */
  again(id: string, now: number): number {
    return this.one(
      "UPDATE enquiries SET state = 'new', reason = NULL, retry_at = NULL, raised_at = ?, tries = tries + 1 WHERE id = ? RETURNING tries AS n",
      now,
      id,
    );
  }

  // ---- Waiting -----------------------------------------------------------------------------------------------------

  /** Those with no result, started before `before`; and those a limit held whose time has come. */
  stuck(before: number, limit: number): string[] {
    return this.rows(
      "SELECT id FROM enquiries WHERE state = 'new' AND raised_at <= ? ORDER BY raised_at LIMIT ?",
      before,
      limit,
    ).map((r) => String(r['id']));
  }
  owed(now: number, limit: number): string[] {
    return this.rows(
      'SELECT id FROM enquiries WHERE retry_at <= ? ORDER BY retry_at LIMIT ?',
      now,
      limit,
    ).map((r) => String(r['id']));
  }

  /** When something next wants the room awake: the oldest with no result, the first retry, the first to delete, and
   *  whether any waits for its owner. */
  due(): { fresh: number | null; retry: number | null; end: number | null; waiting: boolean } {
    const r = this.rows(
      `SELECT (SELECT MIN(raised_at) FROM enquiries WHERE state = 'new') AS fresh,
              (SELECT MIN(retry_at) FROM enquiries WHERE retry_at IS NOT NULL) AS retry,
              (SELECT MIN(delete_after) FROM enquiries) AS gone,
              EXISTS (SELECT 1 FROM enquiries WHERE state = 'unsent' AND replied_at IS NULL) AS waiting`,
    )[0]!;
    return {
      fresh: number(r['fresh']),
      retry: number(r['retry']),
      end: number(r['gone']),
      waiting: Number(r['waiting']) === 1,
    };
  }

  /** How many wait for the owner, and why, the commonest first. */
  waiting(now: number): { count: number; reasons: EnquiryReason[] } {
    const rows = this.rows(
      `SELECT reason, COUNT(*) AS n FROM enquiries
        WHERE state = 'unsent' AND replied_at IS NULL AND delete_after > ? GROUP BY reason ORDER BY n DESC`,
      now,
    );
    return {
      count: rows.reduce((n, r) => n + Number(r['n']), 0),
      reasons: rows.flatMap((r) => (r['reason'] ? [r['reason'] as EnquiryReason] : [])),
    };
  }

  // ---- Reading -----------------------------------------------------------------------------------------------------

  list(
    ask: { filter: EnquiryFilter; form?: string; q?: string; before?: string },
    now: number,
  ): EnquiriesAnswer {
    const where = [`delete_after > ?`, FILTERS[ask.filter]];
    const bind: unknown[] = [now];
    if (ask.form) {
      where.push('section = ?');
      bind.push(ask.form);
    }
    if (ask.q) {
      // What was written and where from: each answer's value, and the page.
      where.push(
        "(page LIKE ? ESCAPE '\\' OR EXISTS (SELECT 1 FROM json_each(answers) WHERE value ->> '$.value' LIKE ? ESCAPE '\\'))",
      );
      bind.push(like(ask.q), like(ask.q));
    }
    const [, at, id] = /^(\d{1,16})_(.+)$/.exec(ask.before ?? '') ?? [];
    if (at && id) {
      where.push('(at, id) < (?, ?)');
      bind.push(Number(at), id);
    }
    const found = this.rows(
      `SELECT * FROM enquiries WHERE ${where.join(' AND ')} ORDER BY at DESC, id DESC LIMIT ?`,
      ...bind,
      ENQUIRIES_PAGE + 1,
    ).map(keptOf);
    const rows = found.slice(0, ENQUIRIES_PAGE);
    const last = rows.at(-1);
    const c = this.rows(
      `SELECT COUNT(*) AS n, SUM(state != 'sent') AS unsent, SUM(replied_at IS NULL) AS unreplied
         FROM enquiries WHERE delete_after > ?${ask.form ? ' AND section = ?' : ''}`,
      now,
      ...(ask.form ? [ask.form] : []),
    )[0]!;
    return {
      rows: rows.map(rowOf),
      next: found.length > rows.length && last ? `${last.at}_${last.id}` : null,
      counts: {
        all: Number(c['n']),
        unsent: Number(c['unsent'] ?? 0),
        unreplied: Number(c['unreplied'] ?? 0),
      },
      // Each form by the page its newest answer came from.
      forms: this.rows(
        'SELECT section, page, MAX(at) AS at FROM enquiries WHERE delete_after > ? GROUP BY section ORDER BY page',
        now,
      ).map((r) => ({ section: String(r['section']), page: String(r['page']) })),
    };
  }

  /** Every one, newest first, for the download. */
  all(now: number): Kept[] {
    return this.rows(
      'SELECT * FROM enquiries WHERE delete_after > ? ORDER BY at DESC, id DESC',
      now,
    ).map(keptOf);
  }

  unsentIds(now: number, form: string | undefined, limit: number): string[] {
    return this.rows(
      `SELECT id FROM enquiries WHERE state = 'unsent' AND delete_after > ?${form ? ' AND section = ?' : ''}
        ORDER BY at, id LIMIT ?`,
      now,
      ...(form ? [form] : []),
      limit,
    ).map((r) => String(r['id']));
  }

  countsByForm(now: number): Map<string, { total: number; unsent: number }> {
    return new Map(
      this.rows(
        `SELECT section, COUNT(*) AS n, SUM(state != 'sent') AS unsent FROM enquiries WHERE delete_after > ?
          GROUP BY section`,
        now,
      ).map((r) => [String(r['section']), { total: Number(r['n']), unsent: Number(r['unsent']) }]),
    );
  }

  // ---- Changing ----------------------------------------------------------------------------------------------------

  replied(id: string, by: string | null, now: number): void {
    this.sql().exec(
      'UPDATE enquiries SET replied_at = ?, replied_by = ? WHERE id = ?',
      by === null ? null : now,
      by,
      id,
    );
  }

  remove(id: string): boolean {
    return this.rows('DELETE FROM enquiries WHERE id = ? RETURNING id', id).length > 0;
  }

  removeOld(now: number): number {
    return this.rows('DELETE FROM enquiries WHERE delete_after <= ? RETURNING id', now).length;
  }

  forgetPeople(ids: readonly string[]): void {
    this.sql().exec(
      'UPDATE enquiries SET replied_by = NULL WHERE replied_by IN (SELECT value FROM json_each(?))',
      JSON.stringify(ids),
    );
  }

  // ---- Forms and notes ---------------------------------------------------------------------------------------------

  forms(): Map<string, { rule: string; moved: boolean }> {
    return new Map(
      this.rows('SELECT section, rule, moved, seen FROM enquiry_forms').map((r) => [
        String(r['section']),
        { rule: String(r['rule']), moved: Number(r['moved']) === 1 && Number(r['seen']) === 0 },
      ]),
    );
  }
  met(section: string): boolean {
    return this.rows('SELECT 1 AS n FROM enquiry_forms WHERE section = ?', section).length > 0;
  }
  meet(form: Forms, now: number): void {
    this.sql().exec(
      'INSERT OR IGNORE INTO enquiry_forms (section, rule, at, moved) VALUES (?, ?, ?, ?)',
      form.section,
      form.rule,
      now,
      form.moved ? 1 : 0,
    );
  }
  seen(section: string): void {
    this.sql().exec('UPDATE enquiry_forms SET seen = 1 WHERE section = ?', section);
  }

  note(key: string): string | null {
    const row = this.rows('SELECT value FROM enquiry_notes WHERE key = ?', key)[0];
    return row ? String(row['value']) : null;
  }
  setNote(key: string, value: string | null): void {
    if (value === null) this.sql().exec('DELETE FROM enquiry_notes WHERE key = ?', key);
    else
      this.sql().exec(
        'INSERT INTO enquiry_notes (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
        key,
        value,
      );
  }
}
