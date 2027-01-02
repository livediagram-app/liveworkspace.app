// A person's file as rows: reads and writes, with no opinion on who may do either (request.ts asks that first).
import type { PersonDTO } from '@livemanage/api-schema';
import {
  actionsIn,
  holdsActions,
  openReminders,
  withActions,
  newDetails,
  type ConnectedFile,
  type Level,
  type PersonDetails,
  type PersonFile,
  type PersonRecord,
  type Reminder,
  type ReviewContent,
  type ReviewStatus,
  type Scale,
} from '@livemanage/people';
import type { ItemDb, ItemSql } from '@liveworkspace/index-app';
import {
  recordFor,
  type Caller,
  type HeldRecord,
  type HeldReview,
  type PersonHead,
  type PersonRows,
  type Table,
} from '@livemanage/person-file';

type Row = Record<string, unknown>;
const text = (value: unknown) => value as string;
const textOrNull = (value: unknown) => (value ?? null) as string | null;
const read = <T>(value: unknown) => JSON.parse(value as string) as T;

const recordOf = (row: Row): HeldRecord => ({
  id: text(row.id),
  addedAt: Number(row.added_at),
  addedById: text(row.added_by),
  addedBy: { name: text(row.added_name), agent: textOrNull(row.agent) },
  version: Number(row.version),
  record: read<PersonRecord>(row.data),
});
const reviewOf = (row: Row): HeldReview => ({
  id: text(row.id),
  version: Number(row.version),
  status: row.status as ReviewStatus,
  scale: row.scale === null ? null : read<Scale>(row.scale),
  content: read<ReviewContent>(row.data),
});

export class PersonStore implements PersonRows {
  private readonly db: ItemDb;
  constructor(db: ItemDb) {
    this.db = db;
  }

  private rows(query: string, ...args: unknown[]): Row[] {
    return this.db.transact((sql) => sql.exec(query, ...args).toArray());
  }

  /** One change, all of it or none, that also marks the file saved and owes the index its new summary. */
  private change<T>(at: number, change: (sql: ItemSql) => T): T {
    return this.db.transact((sql) => {
      const made = change(sql);
      sql.exec('UPDATE person SET saved_at = ?', at);
      this.owe(sql, 'summary', '');
      return made;
    });
  }
  private owe(sql: ItemSql, kind: string, key: string): void {
    sql.exec('DELETE FROM outbox WHERE kind = ? AND key = ?', kind, key);
    sql.exec('INSERT INTO outbox (person_id, kind, key) SELECT id, ?, ? FROM person', kind, key);
  }

  /** Whether the index hasn't yet taken this from the file. */
  owes(kind: 'summary'): boolean {
    return this.rows('SELECT 1 FROM outbox WHERE kind = ? LIMIT 1', kind).length > 0;
  }

  head(): PersonHead | null {
    const row = this.rows('SELECT * FROM person LIMIT 1')[0];
    if (!row) return null;
    return {
      id: text(row.id),
      name: text(row.name),
      ownerId: text(row.owner_id),
      teamId: textOrNull(row.team_id),
      createdAt: Number(row.created_at),
      savedAt: Number(row.saved_at),
      version: Number(row.version),
      details: { ...newDetails(), ...read<Partial<PersonDetails>>(row.details) },
    };
  }
  start(
    head: Pick<PersonHead, 'id' | 'name' | 'ownerId' | 'teamId' | 'details'>,
    at: number,
  ): void {
    this.change(at, (sql) => {
      sql.exec(
        `INSERT INTO person (id, name, owner_id, team_id, created_at, saved_at, version, details)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
        head.id,
        head.name,
        head.ownerId,
        head.teamId,
        at,
        at,
        JSON.stringify(head.details),
      );
      if (head.details.photo) this.owe(sql, 'media', '');
    });
  }
  saveHead(name: string, details: PersonDetails, at: number): void {
    const was = this.head()!.details;
    this.change(at, (sql) => {
      sql.exec(
        'UPDATE person SET name = ?, details = ?, version = version + 1',
        name,
        JSON.stringify(details),
      );
      if (details.photo !== was.photo) this.owe(sql, 'media', '');
      // Kept in the file or not any more: every record owes the Inbox its actions again.
      if ((details.actionsTo === 'file') !== (was.actionsTo === 'file'))
        for (const { id } of sql.exec('SELECT id FROM records').toArray())
          this.owe(sql, 'tab', text(id));
    });
  }
  /** A name the index already holds, so nothing is owed for it. */
  takeName(name: string): void {
    this.rows('UPDATE person SET name = ? WHERE name <> ?', name, name);
  }

  records(): HeldRecord[] {
    return this.rows('SELECT * FROM records ORDER BY date DESC, added_at DESC').map(recordOf);
  }
  record(id: string): HeldRecord | null {
    const row = this.rows('SELECT * FROM records WHERE id = ?', id)[0];
    return row ? recordOf(row) : null;
  }
  addRecord(row: Omit<HeldRecord, 'version'>, at: number): void {
    this.change(at, (sql) => {
      sql.exec(
        `INSERT INTO records (id, date, added_at, added_by, added_name, agent, version, data)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
        row.id,
        row.record.date,
        row.addedAt,
        row.addedById,
        row.addedBy.name,
        row.addedBy.agent,
        JSON.stringify(row.record),
      );
      if (holdsActions(row.record)) this.owe(sql, 'tab', row.id);
    });
  }
  saveRecord(id: string, record: PersonRecord, at: number): void {
    this.change(at, (sql) => {
      sql.exec(
        'UPDATE records SET date = ?, data = ?, version = version + 1 WHERE id = ?',
        record.date,
        JSON.stringify(record),
        id,
      );
      if (holdsActions(record)) this.owe(sql, 'tab', id);
    });
  }

  reviews(): HeldReview[] {
    return this.rows('SELECT * FROM reviews ORDER BY created_at DESC').map(reviewOf);
  }
  review(id: string): HeldReview | null {
    const row = this.rows('SELECT * FROM reviews WHERE id = ?', id)[0];
    return row ? reviewOf(row) : null;
  }
  addReview(id: string, content: ReviewContent, at: number): void {
    this.change(at, (sql) =>
      sql.exec(
        `INSERT INTO reviews (id, created_at, version, status, scale, data) VALUES (?, ?, 1, 'draft', NULL, ?)`,
        id,
        at,
        JSON.stringify(content),
      ),
    );
  }
  saveReview(review: Omit<HeldReview, 'version'>, at: number): void {
    this.change(at, (sql) =>
      sql.exec(
        'UPDATE reviews SET status = ?, scale = ?, data = ?, version = version + 1 WHERE id = ?',
        review.status,
        review.scale && JSON.stringify(review.scale),
        JSON.stringify(review.content),
        review.id,
      ),
    );
  }

  reminders(): Reminder[] {
    return this.rows('SELECT data FROM reminders ORDER BY created_at, id').map((r) => read(r.data));
  }
  files(): ConnectedFile[] {
    return this.rows('SELECT data FROM files ORDER BY created_at, id').map((r) => read(r.data));
  }
  /** Adds or replaces one, keeping its place. */
  keep(table: 'reminders' | 'files', row: { id: string }, at: number): void {
    this.change(at, (sql) =>
      sql.exec(
        `INSERT INTO ${table} (id, created_at, data) VALUES (?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET data = excluded.data`,
        row.id,
        at,
        JSON.stringify(row),
      ),
    );
  }
  has(table: Table, id: string): boolean {
    return this.rows(`SELECT 1 FROM ${table} WHERE id = ?`, id).length > 0;
  }
  count(table: Table): number {
    return Number(this.rows(`SELECT COUNT(*) AS n FROM ${table}`)[0]!.n);
  }
  reminder(id: string): Reminder | null {
    const row = this.rows('SELECT data FROM reminders WHERE id = ?', id)[0];
    return row ? read(row.data) : null;
  }
  openReminders(): number {
    return openReminders(this.reminders());
  }
  remove(table: Table, id: string, at: number): void {
    this.change(at, (sql) => {
      sql.exec(`DELETE FROM ${table} WHERE id = ?`, id);
      // The Inbox forgets its actions with it.
      if (table === 'records') this.owe(sql, 'tab', id);
    });
  }

  /** How much text the file holds. */
  bytes(): number {
    const sum = (table: Table) =>
      `(SELECT COALESCE(SUM(LENGTH(CAST(data AS BLOB))), 0) FROM ${table})`;
    const { n } = this.rows(
      `SELECT ${sum('records')} + ${sum('reviews')} + ${sum('reminders')} + ${sum('files')} AS n`,
    )[0]!;
    return Number(n);
  }

  kept(key: string): string | null {
    return textOrNull(this.rows('SELECT value FROM kept WHERE key = ?', key)[0]?.value);
  }
  keepValue(key: string, value: string): void {
    this.rows('INSERT OR REPLACE INTO kept (key, value) VALUES (?, ?)', key, value);
  }

  /** The whole file, as export, Drive and Copy carry it: no account's id is in it but an action's assignee. */
  file(): PersonFile {
    const { name, details } = this.head()!;
    return {
      name,
      details,
      records: this.records().map(({ id, addedAt, addedBy, record }) => ({
        id,
        addedAt,
        addedBy,
        record,
      })),
      reviews: this.reviews().map(({ id, status, scale, content }) => ({
        id,
        status,
        scale,
        content,
      })),
      reminders: this.reminders(),
      files: this.files(),
    };
  }
  /** Puts the file back to an earlier one of its own, each record keeping whose it is. */
  restore(file: PersonFile, at: number): void {
    this.db.transact((sql) => {
      const authors = sql.exec('SELECT id, added_by FROM records').toArray();
      for (const table of ['records', 'reviews', 'reminders', 'files'])
        sql.exec(`DELETE FROM ${table}`);
      sql.exec(
        'UPDATE person SET details = ?, version = version + 1',
        JSON.stringify(file.details),
      );
      this.owe(sql, 'media', '');
      this.fill(file, at);
      for (const { id, added_by } of authors)
        sql.exec('UPDATE records SET added_by = ? WHERE id = ?', added_by, id);
      // Every catchup owes the Inbox its actions again, one that is gone among them.
      for (const { id } of authors) this.owe(sql, 'tab', text(id));
      for (const { id } of file.records) this.owe(sql, 'tab', id);
    });
  }
  /** Takes someone whose account has closed out of the file: what they wrote stays, with no name on it. */
  anonymise(personId: string, name: string, at: number): number {
    const mine = this.records().filter(
      ({ addedById, record }) =>
        addedById === personId || actionsIn(record).some((a) => a.assignee === personId),
    );
    if (mine.length === 0) return 0;
    this.change(at, (sql) => {
      sql.exec(
        "UPDATE records SET added_by = '', added_name = ? WHERE added_by = ?",
        name,
        personId,
      );
      for (const { id, record } of mine) {
        if (actionsIn(record).length === 0) continue;
        const now = withActions(record, (a) =>
          a.assignee === personId ? { ...a, assignee: null } : a,
        );
        sql.exec('UPDATE records SET data = ? WHERE id = ?', JSON.stringify(now), id);
        this.owe(sql, 'tab', id);
      }
    });
    return mine.length;
  }
  /** Fills a file just started from an imported one. Its records are nobody's here, so no participant owns them. */
  fill(file: PersonFile, at: number): void {
    this.change(at, (sql) => {
      for (const { id, addedAt, addedBy, record } of file.records) {
        sql.exec(
          `INSERT INTO records (id, date, added_at, added_by, added_name, agent, version, data)
           VALUES (?, ?, ?, '', ?, ?, 1, ?)`,
          id,
          record.date,
          addedAt,
          addedBy.name,
          addedBy.agent,
          JSON.stringify(record),
        );
      }
      file.reviews.forEach(({ id, status, scale, content }, i) =>
        sql.exec(
          'INSERT INTO reviews (id, created_at, version, status, scale, data) VALUES (?, ?, 1, ?, ?, ?)',
          id,
          at - i,
          status,
          scale && JSON.stringify(scale),
          JSON.stringify(content),
        ),
      );
      const put = (table: 'reminders' | 'files', row: { id: string }, i: number) =>
        sql.exec(
          `INSERT INTO ${table} (id, created_at, data) VALUES (?, ?, ?)`,
          row.id,
          at + i,
          JSON.stringify(row),
        );
      file.reminders.forEach((row, i) => put('reminders', row, i));
      file.files.forEach((row, i) => put('files', row, i));
    });
  }

  /** The file as `caller` is sent it. */
  personFor(caller: Pick<Caller, 'id' | 'team'>, level: Level): PersonDTO {
    const { id, name, ownerId, teamId, createdAt, savedAt, version, details } = this.head()!;
    return {
      id,
      name,
      ownerId,
      teamId: caller.team === undefined ? teamId : caller.team,
      createdAt,
      savedAt,
      version,
      details,
      records: this.records().map((row) => recordFor(row, caller.id)),
      reviews: this.reviews(),
      reminders: this.reminders(),
      files: this.files(),
      level,
    };
  }
}
