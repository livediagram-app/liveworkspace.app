// A person as a file: export, Drive, Offline and Copy all carry this and import reads it back
// (livepeople/docs/specs/006-person/file.md).
import { isDay } from './dates';
import { newDetails, readDetails, readName, type PersonDetails } from './person';
import { withActions } from './actions';
import { attempt, check, isFields, isId, orNull, rows, upTo, Wrong } from './read';
import type { Fields } from './read';
import { readRecord, RECORD_LIMITS, type PersonRecord } from './records';
import { openReminders, readReminder, REMINDERS_MAX, type Reminder } from './reminders';
import { readReview, type ReviewContent } from './review-content';
import { isScale, REVIEW_STATUSES, type ReviewStatus, type Scale } from './reviews';

export const FILE_TYPE = 'livepeople.person';
const FILE_VERSION = 1;
export const FILES_MAX = 100;
export const REVIEWS_MAX = 500;

/** The apps whose files can be connected to a person. Never another person: that would put one file inside another. */
export const CONNECTED_APPS = [
  'livediagram',
  'liveplanner',
  'livedocuments',
  'livedesign',
  'livehuddle',
  'liveknowledge',
  'livesites',
] as const;
export type ConnectedApp = (typeof CONNECTED_APPS)[number];

/** Who added something, as it is shown. `agent` is the assistant that did it for them. */
export type AddedBy = { name: string; agent: string | null };
export type StoredRecord = { id: string; addedAt: number; addedBy: AddedBy; record: PersonRecord };
/** `scale` is the copy a completed review keeps, or null while it has none. */
type StoredReview = {
  id: string;
  status: ReviewStatus;
  scale: Scale | null;
  content: ReviewContent;
};
/** It has no name: the index gives one to whoever may open that file, and nobody else learns what it is called. */
export type ConnectedFile = {
  id: string;
  app: ConnectedApp;
  itemId: string;
  addedOn: string;
};

export type PersonFile = {
  name: string;
  details: PersonDetails;
  records: StoredRecord[];
  reviews: StoredReview[];
  reminders: Reminder[];
  files: ConnectedFile[];
};

export const writeFile = (file: PersonFile): string =>
  JSON.stringify({ type: FILE_TYPE, version: FILE_VERSION, ...file });

const isStatus = (value: unknown): value is ReviewStatus =>
  (REVIEW_STATUSES as readonly unknown[]).includes(value);
const isApp = (value: unknown): value is ConnectedApp =>
  (CONNECTED_APPS as readonly unknown[]).includes(value);
const isItemId = (value: unknown): value is string =>
  typeof value === 'string' && /^[\w-]{1,64}$/.test(value);

/** An account in a file someone made could be anyone's, so nothing imported is assigned to one. */
const unassigned = (record: PersonRecord): PersonRecord =>
  // Nor is it on anyone's board.
  withActions(record, ({ sentTo: _, ...action }) => ({ ...action, assignee: null }));

const readStored =
  (kept: (record: PersonRecord) => PersonRecord) =>
  (row: Fields): StoredRecord => {
    const read = readRecord(row.record);
    if (!read.ok) throw new Wrong('records');
    const by = isFields(row.addedBy) ? row.addedBy : {};
    const name = upTo(RECORD_LIMITS.title);
    return {
      id: check('records', row.id, isId),
      addedAt: Number.isSafeInteger(row.addedAt) ? (row.addedAt as number) : 0,
      addedBy: {
        name: check('records', by.name ?? '', name),
        agent: check('records', by.agent ?? null, orNull(name)),
      },
      record: kept(read.record),
    };
  };

function readStoredReview(row: Fields): StoredReview {
  const read = readReview(row.content);
  if (!read.ok) throw new Wrong('reviews');
  const status = check('reviews', row.status, isStatus);
  const scale = check('reviews', row.scale ?? null, orNull(isScale));
  // A finished review is always read against its own copy.
  if (status === 'completed' && !scale) throw new Wrong('reviews');
  return { id: check('reviews', row.id, isId), status, scale, content: read.review };
}

/** Only what is still to bring up is limited, as it is when one is added. */
function readReminders(value: unknown): Reminder[] {
  const reminders = rows('reminders', value, Infinity, (row) => {
    const reminder = readReminder(row);
    if (!reminder) throw new Wrong('reminders');
    return reminder;
  });
  if (openReminders(reminders) > REMINDERS_MAX) throw new Wrong('reminders');
  return reminders;
}

export const readConnected = (row: Fields): ConnectedFile => ({
  id: check('files', row.id, isId),
  app: check('files', row.app, isApp),
  itemId: check('files', row.itemId, isItemId),
  addedOn: check('files', row.addedOn, isDay),
});

/** The person in a file's text, or null: a file with anything wrong in it is refused whole. */
export const readFile = (text: string): PersonFile | null => read(text, unassigned);

/** The same for a person's own snapshot, which nobody else wrote: each action keeps who it is for and its card. */
export const readSnapshot = (text: string): PersonFile | null => read(text, (record) => record);

function read(text: string, kept: (record: PersonRecord) => PersonRecord): PersonFile | null {
  const found = attempt((): PersonFile => {
    const file: unknown = JSON.parse(text);
    if (!isFields(file) || file.type !== FILE_TYPE || file.version !== FILE_VERSION)
      throw new Wrong('file');
    const name = readName(file.name);
    const details = readDetails(file.details);
    if (!name || !details.ok) throw new Wrong('person');
    return {
      name,
      details: { ...newDetails(), ...details.details },
      records: rows('records', file.records, RECORD_LIMITS.records, readStored(kept)),
      reviews: rows('reviews', file.reviews, REVIEWS_MAX, readStoredReview),
      reminders: readReminders(file.reminders),
      files: rows('files', file.files, FILES_MAX, readConnected),
    };
  });
  return found.ok ? found.value : null;
}
