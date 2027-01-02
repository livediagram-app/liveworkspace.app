// Everything asked of one person's file (livemanage/docs/specs/015-api/api.md), answered inside their object, and in
// the browser for someone kept there. Each route passes `gate` before it reads what is there, so a refusal says nothing about the file.
import type { SummaryPreview } from '@livemanage/api-schema';
import {
  actionsIn,
  withActions,
  type Action,
  FILES_MAX,
  isBoard,
  isDay,
  readConnected,
  readDetails,
  readName,
  readRecord,
  readReminder,
  readReview,
  RECORD_LIMITS,
  REMINDERS_MAX,
  REVIEWS_MAX,
  REVIEW_STATUSES,
  reviewStatus,
  scaleAllowed,
  summaryEmail,
  summaryFacts,
  type ConnectedFile,
  type PersonRecord,
  type Reminder,
  type ReviewStatus,
} from '@livemanage/people';
import { limitReached } from '@liveworkspace/subscription';
import {
  answer,
  FORBIDDEN,
  gate,
  NEEDS_A_PERSON,
  NOT_FOUND,
  refuse,
  type Answer,
  type Caller,
} from './caller';
import {
  bytesOf,
  FILE_BYTES_MAX,
  recordFor,
  type HeldRecord,
  type PersonRows,
  type Table,
} from './rows';

/** `path` is what follows `/api/persons/<id>`. */
export type Ask = { method: string; path: readonly string[]; body?: unknown };
export type AskContext = {
  now: number;
  /** What the owner's plan allows. */ limits: { reviews: number | null; ownScale: boolean };
  newId: () => string;
  /** Who keeps the file, for the email's own preview. */
  keeper: string | null;
  /** Where its pictures and links lead, when that isn't livemanage.app. */
  site?: string;
};

type Fields = Record<string, unknown>;
type Asked = {
  store: PersonRows;
  caller: Caller;
  id: string;
  rest: readonly string[];
  body: Fields;
  context: AskContext;
};
type Route = (asked: Asked) => Answer;

const fieldsOf = (value: unknown): Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Fields) : {};
const invalid = (field: string) => refuse(400, 'invalid', { field });

/** The id for a new row: a device's own when it made one offline. */
function newRowId({ store, body, context }: Asked, table: Table): string | Answer {
  if (body.id === undefined) return context.newId();
  if (typeof body.id !== 'string' || !/^[\w-]{1,64}$/.test(body.id)) return invalid('id');
  return store.has(table, body.id) ? refuse(409, 'exists') : body.id;
}

const tooMany = (table: Table, max: number) => refuse(409, `too_many_${table}`, { max });

/** Null while `next` fits. In place of `was`, one no longer than it always does, so a full file can be cut down. */
function fits(store: PersonRows, next: unknown, was: unknown = null): Answer | null {
  const more = bytesOf(next) - (was === null ? 0 : bytesOf(was));
  return more > 0 && store.bytes() + more > FILE_BYTES_MAX ? refuse(413, 'file_full') : null;
}

/** Null while there is room for one more, `row`. */
const room = (store: PersonRows, table: Table, max: number, row: unknown): Answer | null =>
  store.count(table) >= max ? tooMany(table, max) : fits(store, row);

const REMOVED = answer(200, { removed: true });

function remove(table: Table): Route {
  return ({ store, caller, id, context }) => {
    const refused = gate(caller, 'edit');
    if (refused) return refused;
    if (!store.has(table, id)) return NOT_FOUND;
    store.remove(table, id, context.now);
    return REMOVED;
  };
}

// ---------- The person ----------

const readPerson: Route = ({ store, caller }) =>
  gate(caller, 'read') ?? answer(200, store.personFor(caller, caller.level!));

const changePerson: Route = ({ store, caller, body, context }) => {
  const refused = gate(caller, 'edit');
  if (refused) return refused;
  const head = store.head()!;
  const name = body.name === undefined ? head.name : readName(body.name);
  if (!name) return invalid('name');
  const read = readDetails(body.details ?? {});
  if (!read.ok) return invalid(read.why);
  const { scale, email, actionsTo } = read.details;
  // Changing it would send the next summary somewhere its writer never saw.
  const readdressed = email !== undefined && head.details.email && email !== head.details.email;
  // Everyone who can open that plan would read each action.
  const toABoard =
    isBoard(actionsTo) && JSON.stringify(actionsTo) !== JSON.stringify(head.details.actionsTo);
  if (caller.agent !== null && (readdressed || toABoard)) return NEEDS_A_PERSON;
  if (scale && !scaleAllowed(scale, head.details.scale, context.limits.ownScale))
    return refuse(402, 'scale_limit');
  store.saveHead(name, { ...head.details, ...read.details }, context.now);
  const { version, details } = store.head()!;
  return answer(200, { version, name, details });
};

// ---------- Records ----------

/** Sharing a part is a human's to decide: what an assistant sends keeps each part as it was, and a new one private. */
function withHumanSharing(record: PersonRecord, held: PersonRecord | null, caller: Caller) {
  if (caller.agent === null || record.kind !== 'catchup') return record;
  const was = held?.kind === 'catchup' ? held.parts : [];
  const shared = new Set(was.filter((part) => part.shared).map((part) => part.id));
  return {
    ...record,
    parts: record.parts.map((part) => ({ ...part, shared: shared.has(part.id) })),
  };
}

/** The catchup that was planned has happened once one is finished on its day or after, so the rhythm decides again. */
function clearPlanned(store: PersonRows, record: PersonRecord, now: number) {
  const { name, details } = store.head()!;
  if (record.kind !== 'catchup' || record.draft || !details.planned) return;
  if (record.date >= details.planned.date) store.saveHead(name, { ...details, planned: null }, now);
}

const addRecord: Route = (asked) => {
  const { store, caller, body, context } = asked;
  // A viewer and a stranger are answered before what they sent is read.
  const refused = gate(caller, 'comment');
  if (refused) return refused;
  const read = readRecord(body.record);
  if (!read.ok) return invalid(read.why);
  if (read.record.kind !== 'comment' && gate(caller, 'edit')) return FORBIDDEN;
  const id = newRowId(asked, 'records');
  if (typeof id !== 'string') return id;
  const record = withHumanSharing(read.record, null, caller);
  const full = room(store, 'records', RECORD_LIMITS.records, record);
  if (full) return full;
  store.addRecord(
    {
      id,
      addedAt: context.now,
      addedById: caller.id,
      addedBy: { name: caller.name, agent: caller.agent },
      record,
    },
    context.now,
  );
  clearPlanned(store, read.record, context.now);
  return answer(201, recordFor(store.record(id)!, caller.id));
};

/** The record at `id` when `caller` may change it, or the refusal. */
function recordToChange({ store, caller, id }: Asked): HeldRecord | Answer {
  const refused = gate(caller, 'comment');
  if (refused) return refused;
  const held = store.record(id);
  if (!held) return NOT_FOUND;
  const mine = held.record.kind === 'comment' && held.addedById === caller.id;
  return gate(caller, 'edit-comment', { mine }) ?? held;
}

const saveRecord: Route = (asked) => {
  const { store, caller, id, body, context } = asked;
  const held = recordToChange(asked);
  if ('status' in held) return held;
  if (body.version !== held.version)
    return refuse(409, 'conflict', { current: recordFor(held, caller.id) });
  const read = readRecord(body.record);
  if (!read.ok) return invalid(read.why);
  if (read.record.kind !== held.record.kind) return refuse(400, 'kind_fixed');
  const record = withHumanSharing(read.record, held.record, caller);
  const full = fits(store, record, held.record);
  if (full) return full;
  store.saveRecord(id, record, context.now);
  clearPlanned(store, read.record, context.now);
  return answer(200, recordFor(store.record(id)!, caller.id));
};

const removeRecord: Route = (asked) => {
  const held = recordToChange(asked);
  if ('status' in held) return held;
  asked.store.remove('records', asked.id, asked.context.now);
  return REMOVED;
};

/** Ticks one action, so the one it is assigned to can without being able to change the catchup. */
const tickAction: Route = ({ store, caller, id, rest, body, context }) => {
  const refused = gate(caller, 'comment');
  if (refused) return refused;
  const held = store.record(id);
  const record = held?.record;
  const action = record && actionsIn(record).find((a) => a.id === rest[1]);
  if (!action) return NOT_FOUND;
  const save = (change: Partial<Action>) => {
    const next = withActions(record, (a) => (a.id === action.id ? { ...a, ...change } : a));
    store.saveRecord(id, next, context.now);
    return answer(200, recordFor(store.record(id)!, caller.id));
  };
  // It became a card, which only someone who may change the file says.
  if (body.sentTo !== undefined) {
    const { sentTo } = body;
    return (
      gate(caller, 'edit') ??
      (typeof sentTo === 'string' && /^[\w-]{1,64}$/.test(sentTo)
        ? save({ sentTo })
        : invalid('sentTo'))
    );
  }
  const notTheirs = gate(caller, 'tick-action', { mine: action.assignee === caller.id });
  if (notTheirs) return notTheirs;
  const doneOn = body.doneOn ?? null;
  if (doneOn !== null && !isDay(doneOn)) return invalid('doneOn');
  return save({ doneOn });
};

const previewSummary: Route = ({ store, caller, id, context }) => {
  const refused = gate(caller, 'edit');
  if (refused) return refused;
  const record = store.record(id)?.record;
  if (record?.kind !== 'catchup') return NOT_FOUND;
  const none = (why: Extract<SummaryPreview, { ok: false }>['why']) =>
    answer(200, { ok: false, why } satisfies SummaryPreview);
  if (record.draft) return none('draft');
  const to = store.head()!.details.email;
  if (!to) return none('no_email');
  const email = summaryEmail(summaryFacts(record), context.keeper, { site: context.site });
  return email
    ? answer(200, { ok: true, to, ...email } satisfies SummaryPreview)
    : none('nothing_to_send');
};

// ---------- Reviews ----------

const addReview: Route = (asked) => {
  const { store, caller, body, context } = asked;
  const refused = gate(caller, 'review');
  if (refused) return refused;
  const read = readReview(body.content);
  if (!read.ok) return invalid(read.why);
  const id = newRowId(asked, 'reviews');
  if (typeof id !== 'string') return id;
  const used = store.count('reviews');
  const max = context.limits.reviews;
  if (limitReached(used, max)) return refuse(402, 'reviews_limit', { used, max });
  const full = room(store, 'reviews', REVIEWS_MAX, read.review);
  if (full) return full;
  store.addReview(id, read.review, context.now);
  return answer(201, store.review(id));
};

const isStatus = (value: unknown): value is ReviewStatus =>
  (REVIEW_STATUSES as readonly unknown[]).includes(value);

const saveReview: Route = ({ store, caller, id, body, context }) => {
  const refused = gate(caller, 'review');
  if (refused) return refused;
  const held = store.review(id);
  if (!held) return NOT_FOUND;
  if (body.version !== held.version) return refuse(409, 'conflict', { current: held });
  const read = readReview(body.content);
  if (!read.ok) return invalid(read.why);
  const to = body.status ?? held.status;
  if (!isStatus(to)) return invalid('status');
  // A finished review only changes by being reopened, so nothing rewrites it in passing.
  if (held.status === 'completed' && to === 'completed') return refuse(400, 'review_completed');
  const moved = reviewStatus(
    { status: held.status, rating: read.review.rating, scale: held.scale },
    to,
    store.head()!.details.scale,
  );
  if (!moved.ok) return refuse(400, moved.why);
  const full = fits(store, read.review, held.content);
  if (full) return full;
  store.saveReview(
    { id, status: moved.review.status, scale: moved.review.scale, content: read.review },
    context.now,
  );
  return answer(200, store.review(id));
};

// ---------- Reminders and connected files ----------

/** Only open ones are limited, so unticking one needs room as adding one does. */
function reminderFits(store: PersonRows, next: Reminder, was: Reminder | null): Answer | null {
  const opens = next.doneOn === null && was?.doneOn !== null;
  if (opens && store.openReminders() >= REMINDERS_MAX) return tooMany('reminders', REMINDERS_MAX);
  return fits(store, next, was);
}

const addReminder: Route = (asked) => {
  const { store, caller, body, context } = asked;
  const refused = gate(caller, 'edit');
  if (refused) return refused;
  const id = newRowId(asked, 'reminders');
  if (typeof id !== 'string') return id;
  const reminder = readReminder({ ...body, id });
  if (!reminder) return invalid('text');
  const full = reminderFits(store, reminder, null);
  if (full) return full;
  store.keep('reminders', reminder, context.now);
  return answer(201, reminder);
};

const saveReminder: Route = ({ store, caller, id, body, context }) => {
  const refused = gate(caller, 'edit');
  if (refused) return refused;
  const was = store.reminder(id);
  if (!was) return NOT_FOUND;
  const reminder = readReminder({ ...body, id });
  if (!reminder) return invalid('text');
  const full = reminderFits(store, reminder, was);
  if (full) return full;
  store.keep('reminders', reminder, context.now);
  return answer(200, reminder);
};

const connectFile: Route = (asked) => {
  const { store, caller, body, context } = asked;
  const refused = gate(caller, 'edit');
  if (refused) return refused;
  const id = newRowId(asked, 'files');
  if (typeof id !== 'string') return id;
  let file: ConnectedFile;
  try {
    const addedOn = new Date(context.now).toISOString().slice(0, 10);
    file = readConnected({ addedOn, ...body, id });
  } catch {
    return invalid('file');
  }
  const full = room(store, 'files', FILES_MAX, file);
  if (full) return full;
  store.keep('files', file, context.now);
  return answer(201, file);
};

// ---------- Which route ----------

const ROUTES: Readonly<Record<string, Route>> = {
  'GET ': readPerson,
  'PATCH ': changePerson,
  'POST records': addRecord,
  'PUT records/:': saveRecord,
  'DELETE records/:': removeRecord,
  'PUT records/:/actions/:': tickAction,
  'GET summary/:': previewSummary,
  'POST reviews': addReview,
  'PUT reviews/:': saveReview,
  'DELETE reviews/:': remove('reviews'),
  'POST reminders': addReminder,
  'PUT reminders/:': saveReminder,
  'DELETE reminders/:': remove('reminders'),
  'POST files': connectFile,
  'DELETE files/:': remove('files'),
};

export function personRequest(
  store: PersonRows,
  { method, path, body }: Ask,
  caller: Caller,
  context: AskContext,
): Answer {
  const pattern = path.map((part, i) => (i % 2 ? ':' : part)).join('/');
  const route = ROUTES[`${method} ${pattern}`];
  if (!route || !store.head()) return NOT_FOUND;
  const [, id = '', ...rest] = path;
  return route({ store, caller, id, rest, body: fieldsOf(body), context });
}
