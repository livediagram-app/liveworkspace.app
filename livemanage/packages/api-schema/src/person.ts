// The bodies of `/api/persons` (livemanage/docs/specs/015-api/api.md).
import type {
  ActionRow,
  AddedBy,
  ConnectedFile,
  Level,
  PersonDetails,
  PersonRecord,
  Reminder,
  ReviewContent,
  ReviewStatus,
  Scale,
} from '@livemanage/people';

/** A write names the version it was made from; an older one is refused with a 409 and what is there now. */
export type Versioned = { version: number };

/** `mine`: the reader added it. Whose account did is never sent, only the name. */
export type RecordDTO = Versioned & {
  id: string;
  addedAt: number;
  addedBy: AddedBy;
  mine: boolean;
  record: PersonRecord;
};

export type ReviewDTO = Versioned & {
  id: string;
  status: ReviewStatus;
  /** The copy it was completed on, or null while it is read on the person's scale. */
  scale: Scale | null;
  content: ReviewContent;
};

export type PersonDTO = Versioned & {
  id: string;
  name: string;
  ownerId: string;
  teamId: string | null;
  createdAt: number;
  savedAt: number;
  details: PersonDetails;
  records: RecordDTO[];
  reviews: ReviewDTO[];
  reminders: Reminder[];
  files: ConnectedFile[];
  /** What the reader may do here. */
  level: Level;
};

/** Someone in a list: nothing from inside their file but how many records it has. */
export type PersonSummary = {
  id: string;
  name: string;
  ownerId: string;
  folderId: string | null;
  teamId: string | null;
  createdAt: number;
  savedAt: number;
  records: number;
};

/** One action in the list across people. */
export type ActionDTO = ActionRow & { personId: string; personName: string; mine: boolean };

/** What a catchup's summary email would say, or why there would be none. */
export type SummaryPreview =
  | { ok: true; to: string; subject: string; text: string; html: string }
  | { ok: false; why: 'no_email' | 'nothing_to_send' | 'draft' };
