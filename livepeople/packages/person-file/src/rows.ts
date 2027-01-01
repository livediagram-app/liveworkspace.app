// What a person's file is held in, as the requests read and change it: the object's SQLite on the server
// (livepeople/apps/api/src/person/store.ts), a plain copy in the browser (./memory.ts).
import type { PersonDTO, RecordDTO, ReviewDTO } from '@livepeople/api-schema';
import type {
  ConnectedFile,
  Level,
  PersonDetails,
  PersonFile,
  PersonRecord,
  Reminder,
  ReviewContent,
} from '@livepeople/people';
import type { Caller } from './caller';

/** The most text one file holds. */
export const FILE_BYTES_MAX = 8_000_000;

export type PersonHead = {
  id: string;
  name: string;
  ownerId: string;
  teamId: string | null;
  createdAt: number;
  savedAt: number;
  version: number;
  details: PersonDetails;
};
export type HeldRecord = Omit<RecordDTO, 'mine'> & { addedById: string };
export type HeldReview = ReviewDTO;
export type Table = 'records' | 'reviews' | 'reminders' | 'files';

export type PersonRows = {
  head(): PersonHead | null;
  saveHead(name: string, details: PersonDetails, at: number): void;
  record(id: string): HeldRecord | null;
  addRecord(row: Omit<HeldRecord, 'version'>, at: number): void;
  saveRecord(id: string, record: PersonRecord, at: number): void;
  review(id: string): HeldReview | null;
  addReview(id: string, content: ReviewContent, at: number): void;
  saveReview(review: Omit<HeldReview, 'version'>, at: number): void;
  keep(table: 'reminders' | 'files', row: Reminder | ConnectedFile, at: number): void;
  has(table: Table, id: string): boolean;
  count(table: Table): number;
  remove(table: Table, id: string, at: number): void;
  bytes(): number;
  /** The whole file, as export and Drive carry it. */
  file(): PersonFile;
  personFor(caller: Pick<Caller, 'id' | 'team'>, level: Level): PersonDTO;
};

/** A record as someone is sent it: whose account added it stays here. */
export const recordFor = (row: HeldRecord, readerId: string): RecordDTO => {
  const { addedById, ...sent } = row;
  return { ...sent, mine: addedById === readerId };
};
