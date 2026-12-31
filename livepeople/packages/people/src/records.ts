// The records in a person's file (livepeople/docs/specs/006-person/records.md), and the one reader everything written goes
// through: the editor's saves, MCP, the CLI and an import. It builds each record from the fields it knows, so nothing
// else is ever stored.
import { isDay } from './dates';

export const RECORD_KINDS = ['catchup', 'performance', 'meeting', 'comment'] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];

/** How they were doing, lowest first. */
export const SENTIMENTS = ['rough', 'tough', 'okay', 'good', 'great'] as const;
export type Sentiment = (typeof SENTIMENTS)[number];

export const RECORD_LIMITS = {
  records: 5_000,
  text: 20_000,
  title: 200,
  theme: 40,
  themes: 20,
  actions: 50,
  actionText: 500,
  parts: 50,
  minutes: 1_440,
} as const;

/** One headed section of a catchup's notes. Only a `shared` one can be in the summary email. */
export type NotePart = { id: string; heading: string; text: string; shared: boolean };

/** `assignee` is an account's id, or null for the person the file is about, who may have none. */
export type Action = {
  id: string;
  text: string;
  due: string | null;
  done: boolean;
  assignee: string | null;
};

export type Catchup = {
  kind: 'catchup';
  date: string;
  time: string | null;
  minutes: number | null;
  draft: boolean;
  sentiment: Sentiment | null;
  headline: string;
  parts: NotePart[];
  themes: string[];
  actions: Action[];
};
export type Performance = {
  kind: 'performance';
  date: string;
  title: string;
  good: boolean;
  text: string;
  themes: string[];
};
export type Meeting = { kind: 'meeting'; date: string; title: string; text: string };
export type Comment = { kind: 'comment'; date: string; text: string };
export type PersonRecord = Catchup | Performance | Meeting | Comment;

export type RecordRead = { ok: true; record: PersonRecord } | { ok: false; why: string };

/** The only thing the readers throw: the field that is wrong. */
class Wrong extends Error {}

type Fields = Record<string, unknown>;
const isFields = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function check<T>(field: string, value: unknown, is: (value: unknown) => value is T): T {
  if (!is(value)) throw new Wrong(field);
  return value;
}
const orNull =
  <T>(is: (value: unknown) => value is T) =>
  (value: unknown): value is T | null =>
    value === null || is(value);

const upTo =
  (max: number) =>
  (value: unknown): value is string =>
    typeof value === 'string' && value.length <= max;
const written =
  (max: number) =>
  (value: unknown): value is string =>
    upTo(max)(value) && value.trim() !== '';
const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean';
const isId = written(64);
const isTime = (value: unknown): value is string =>
  typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
const isMinutes = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 1 && (value as number) <= RECORD_LIMITS.minutes;
const isSentiment = (value: unknown): value is Sentiment =>
  (SENTIMENTS as readonly unknown[]).includes(value);

/** A list of rows with an id each, no id twice. */
function rows<T extends { id: string }>(
  field: string,
  value: unknown,
  max: number,
  read: (row: Fields) => T,
): T[] {
  if (!Array.isArray(value) || value.length > max) throw new Wrong(field);
  const list = value.map((row) => read(check(field, row, isFields)));
  if (new Set(list.map(({ id }) => id)).size !== list.length) throw new Wrong(field);
  return list;
}

function readThemes(value: unknown): string[] {
  if (!Array.isArray(value) || value.length > RECORD_LIMITS.themes) throw new Wrong('themes');
  return value.map((theme) => check('themes', theme, written(RECORD_LIMITS.theme)));
}

const readAction = (row: Fields): Action => ({
  id: check('actions', row.id, isId),
  text: check('actions', row.text, written(RECORD_LIMITS.actionText)),
  due: check('actions', row.due ?? null, orNull(isDay)),
  done: check('actions', row.done ?? false, isBoolean),
  assignee: check('actions', row.assignee ?? null, orNull(isId)),
});

const readPart = (row: Fields): NotePart => ({
  id: check('parts', row.id, isId),
  heading: check('parts', row.heading ?? '', upTo(RECORD_LIMITS.title)),
  text: check('parts', row.text, upTo(RECORD_LIMITS.text)),
  shared: check('parts', row.shared ?? false, isBoolean),
});

function readParts(value: unknown): NotePart[] {
  const parts = rows('parts', value, RECORD_LIMITS.parts, readPart);
  const length = parts.reduce((sum, part) => sum + part.heading.length + part.text.length, 0);
  if (length > RECORD_LIMITS.text) throw new Wrong('parts');
  return parts;
}

const READERS: Readonly<Record<RecordKind, (fields: Fields, date: string) => PersonRecord>> = {
  catchup: (f, date) => ({
    kind: 'catchup',
    date,
    time: check('time', f.time ?? null, orNull(isTime)),
    minutes: check('minutes', f.minutes ?? null, orNull(isMinutes)),
    draft: check('draft', f.draft ?? false, isBoolean),
    sentiment: check('sentiment', f.sentiment ?? null, orNull(isSentiment)),
    headline: check('headline', f.headline ?? '', upTo(RECORD_LIMITS.title)),
    parts: readParts(f.parts ?? []),
    themes: readThemes(f.themes ?? []),
    actions: rows('actions', f.actions ?? [], RECORD_LIMITS.actions, readAction),
  }),
  performance: (f, date) => ({
    kind: 'performance',
    date,
    title: check('title', f.title, written(RECORD_LIMITS.title)),
    good: check('good', f.good, isBoolean),
    text: check('text', f.text ?? '', upTo(RECORD_LIMITS.text)),
    themes: readThemes(f.themes ?? []),
  }),
  meeting: (f, date) => ({
    kind: 'meeting',
    date,
    title: check('title', f.title, written(RECORD_LIMITS.title)),
    text: check('text', f.text ?? '', upTo(RECORD_LIMITS.text)),
  }),
  comment: (f, date) => ({
    kind: 'comment',
    date,
    text: check('text', f.text, written(RECORD_LIMITS.text)),
  }),
};

const isKind = (value: unknown): value is RecordKind =>
  (RECORD_KINDS as readonly unknown[]).includes(value);

export function readRecord(value: unknown): RecordRead {
  if (!isFields(value) || !isKind(value.kind)) return { ok: false, why: 'kind' };
  try {
    return { ok: true, record: READERS[value.kind](value, check('date', value.date, isDay)) };
  } catch (error) {
    return { ok: false, why: (error as Wrong).message };
  }
}

/** Newest first by date, then by when it was added. */
export const byNewest = <R extends { date: string; addedAt: number }>(records: readonly R[]): R[] =>
  [...records].sort((a, b) => b.date.localeCompare(a.date, 'en-US') || b.addedAt - a.addedAt);

/** The catchups that count: a draft counts towards nothing. */
export const finishedCatchups = (records: readonly PersonRecord[]): Catchup[] =>
  records.filter((r): r is Catchup => r.kind === 'catchup' && !r.draft);

/** What keeps coming up: how many catchups each theme was in, most first, worded as it was first seen. */
export function themeCounts(
  records: readonly PersonRecord[],
): { theme: string; catchups: number }[] {
  const seen = new Map<string, { theme: string; catchups: number }>();
  for (const { themes } of finishedCatchups(records)) {
    const inThis = new Set<string>();
    for (const theme of themes) {
      const key = theme.trim().toLowerCase();
      if (inThis.has(key)) continue;
      inThis.add(key);
      const row = seen.get(key) ?? { theme: theme.trim(), catchups: 0 };
      row.catchups++;
      seen.set(key, row);
    }
  }
  return [...seen.values()].sort(
    (a, b) => b.catchups - a.catchups || a.theme.localeCompare(b.theme, 'en-US'),
  );
}
