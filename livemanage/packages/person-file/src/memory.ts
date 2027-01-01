// A person's file as one plain value: what a browser keeps for someone it holds offline
// (livemanage/docs/specs/007-editor/offline.md). The same requests run on it as on the server.
import type { PersonDTO } from '@livemanage/api-schema';
import {
  byNewest,
  openReminders,
  type ConnectedFile,
  type Level,
  type PersonDetails,
  type PersonFile,
  type PersonRecord,
  type Reminder,
  type ReviewContent,
} from '@livemanage/people';
import type { Caller } from './caller';
import {
  bytesOf,
  recordFor,
  type HeldRecord,
  type HeldReview,
  type PersonHead,
  type PersonRows,
  type Table,
} from './rows';

export type KeptPerson = {
  head: PersonHead;
  records: HeldRecord[];
  reviews: HeldReview[];
  reminders: Reminder[];
  files: ConnectedFile[];
};

/** Someone new, or from a file, kept by `ownerId`. */
export function keptPerson(
  head: Pick<PersonHead, 'id' | 'ownerId'>,
  file: PersonFile,
  at: number,
): KeptPerson {
  return {
    head: {
      ...head,
      name: file.name,
      details: file.details,
      teamId: null,
      createdAt: at,
      savedAt: at,
      version: 1,
    },
    records: file.records.map((row) => ({ ...row, version: 1, addedById: head.ownerId })),
    reviews: file.reviews.map((row) => ({ ...row, version: 1 })),
    reminders: [...file.reminders],
    files: [...file.files],
  };
}

export class MemoryPerson implements PersonRows {
  readonly kept: KeptPerson;
  constructor(kept: KeptPerson) {
    this.kept = kept;
  }

  private touch(at: number) {
    this.kept.head = { ...this.kept.head, savedAt: at };
  }
  private swap<K extends Table>(
    table: K,
    id: string,
    next: (row: KeptPerson[K][number]) => object,
  ) {
    const rows = this.kept[table] as { id: string }[];
    const at = rows.findIndex((row) => row.id === id);
    if (at >= 0) rows.splice(at, 1, next(rows[at] as KeptPerson[K][number]) as { id: string });
    return at >= 0;
  }

  head = () => this.kept.head;
  saveHead(name: string, details: PersonDetails, at: number) {
    this.kept.head = { ...this.kept.head, name, details, version: this.kept.head.version + 1 };
    this.touch(at);
  }
  record = (id: string) => this.kept.records.find((row) => row.id === id) ?? null;
  addRecord(row: Omit<HeldRecord, 'version'>, at: number) {
    this.kept.records.push({ ...row, version: 1 });
    this.touch(at);
  }
  saveRecord(id: string, record: PersonRecord, at: number) {
    this.swap('records', id, (row) => ({ ...row, record, version: row.version + 1 }));
    this.touch(at);
  }
  review = (id: string) => this.kept.reviews.find((row) => row.id === id) ?? null;
  addReview(id: string, content: ReviewContent, at: number) {
    this.kept.reviews.unshift({ id, version: 1, status: 'draft', scale: null, content });
    this.touch(at);
  }
  saveReview(review: Omit<HeldReview, 'version'>, at: number) {
    this.swap('reviews', review.id, (row) => ({ ...review, version: row.version + 1 }));
    this.touch(at);
  }
  keep(table: 'reminders' | 'files', row: Reminder | ConnectedFile, at: number) {
    if (!this.swap(table, row.id, () => row)) (this.kept[table] as { id: string }[]).push(row);
    this.touch(at);
  }
  has = (table: Table, id: string) => this.kept[table].some((row) => row.id === id);
  count = (table: Table) => this.kept[table].length;
  reminder = (id: string) => this.kept.reminders.find((row) => row.id === id) ?? null;
  openReminders = () => openReminders(this.kept.reminders);
  remove(table: Table, id: string, at: number) {
    const rows = this.kept[table];
    rows.splice(
      rows.findIndex((row) => row.id === id),
      1,
    );
    this.touch(at);
  }
  bytes() {
    const { records, reviews, reminders, files } = this.kept;
    return bytesOf([records, reviews, reminders, files]);
  }
  file(): PersonFile {
    const { head, records, reviews, reminders, files } = this.kept;
    return {
      name: head.name,
      details: head.details,
      records: records.map(({ id, addedAt, addedBy, record }) => ({
        id,
        addedAt,
        addedBy,
        record,
      })),
      reviews: reviews.map(({ version: _, ...row }) => row),
      reminders: [...reminders],
      files: [...files],
    };
  }
  personFor(caller: Pick<Caller, 'id'>, level: Level): PersonDTO {
    const { head, reviews, reminders, files } = this.kept;
    const records = byNewest(this.kept.records.map((row) => ({ ...row, date: row.record.date })));
    return {
      ...head,
      records: records.map(({ date: _, ...row }) => recordFor(row, caller.id)),
      reviews: [...reviews],
      reminders: [...reminders],
      files: [...files],
      level,
    };
  }
}
