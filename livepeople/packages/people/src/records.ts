// The records in a person's file (livepeople/docs/specs/006-person/records.md), and the one reader everything written goes
// through: the editor's saves, MCP, the CLI and an import. It builds each record from the fields it knows, so nothing
// else is ever stored.
import { isDay } from './dates';
import {
  attempt,
  check,
  isBoolean,
  isFields,
  isId,
  orNull,
  rows,
  upTo,
  written,
  Wrong,
} from './read';
import type { Fields } from './read';

export const RECORD_KINDS = [
  'catchup',
  'performance',
  'meeting',
  'comment',
  'journey',
  'action',
] as const;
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
  phases: 20,
  steps: 200,
} as const;

/** One headed section of a catchup's notes. Only a `shared` one can be in the summary email. */
export type NotePart = { id: string; heading: string; text: string; shared: boolean };

/** `assignee` is an account's id, or null for the person the file is about, who may have none. */
export type Action = {
  id: string;
  text: string;
  due: string | null;
  /** The day it was finished, or null while it is open. */
  doneOn: string | null;
  assignee: string | null;
  /** The plan it was made a card in, so it is never made one twice. */
  sentTo?: string;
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
  /** The catchup it was saved from, or null. */
  catchup: string | null;
};
export type Meeting = {
  kind: 'meeting';
  date: string;
  title: string;
  text: string;
  /** Absent in one kept before meetings had any. */
  actions?: Action[];
};
export type Comment = { kind: 'comment'; date: string; text: string };
/** One step of a journey. A step made into an action is done when that action is. */
export type JourneyStep = {
  id: string;
  title: string;
  text: string;
  doneOn: string | null;
  /** The action in the same journey it became, or null. */
  action: string | null;
  /** A course in a knowledgebase: which one it is, never how anyone is doing in it. */
  course?: { itemId: string; courseId: string };
};
export type JourneyPhase = { id: string; title: string; steps: JourneyStep[] };
/** A plan for someone, from the day it starts (livepeople/docs/specs/006-person/journeys.md). */
export type Journey = {
  kind: 'journey';
  date: string;
  title: string;
  phases: JourneyPhase[];
  actions: Action[];
};
/** One action of its own, agreed outside a catchup, meeting or journey. */
export type SoloAction = { kind: 'action'; date: string; actions: [Action] };
export type PersonRecord = Catchup | Performance | Meeting | Comment | Journey | SoloAction;

export type RecordRead = { ok: true; record: PersonRecord } | { ok: false; why: string };

export const isTime = (value: unknown): value is string =>
  typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
export const isMinutes = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 1 && (value as number) <= RECORD_LIMITS.minutes;
const isSentiment = (value: unknown): value is Sentiment =>
  (SENTIMENTS as readonly unknown[]).includes(value);

function readThemes(value: unknown): string[] {
  if (!Array.isArray(value) || value.length > RECORD_LIMITS.themes) throw new Wrong('themes');
  return value.map((theme) => check('themes', theme, written(RECORD_LIMITS.theme)));
}

const readAction = (row: Fields): Action => ({
  id: check('actions', row.id, isId),
  text: check('actions', row.text, written(RECORD_LIMITS.actionText)),
  due: check('actions', row.due ?? null, orNull(isDay)),
  doneOn: check('actions', row.doneOn ?? null, orNull(isDay)),
  assignee: check('actions', row.assignee ?? null, orNull(isId)),
  ...(row.sentTo === undefined ? {} : { sentTo: check('actions', row.sentTo, isId) }),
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

const isCourseRef = (value: unknown): value is string =>
  typeof value === 'string' && /^[\w-]{1,128}$/.test(value);

const readStep = (row: Fields): JourneyStep => {
  const course = row.course === undefined ? null : check('phases', row.course, isFields);
  const action = check('phases', row.action ?? null, orNull(isId));
  return {
    id: check('phases', row.id, isId),
    title: check('phases', row.title, written(RECORD_LIMITS.title)),
    text: check('phases', row.text ?? '', upTo(2_000)),
    doneOn: action ? null : check('phases', row.doneOn ?? null, orNull(isDay)),
    action,
    ...(course
      ? {
          course: {
            itemId: check('phases', course.itemId, isCourseRef),
            courseId: check('phases', course.courseId, isCourseRef),
          },
        }
      : {}),
  };
};

function readJourney(f: Fields, date: string): Journey {
  const phases = rows('phases', f.phases ?? [], RECORD_LIMITS.phases, (row) => ({
    id: check('phases', row.id, isId),
    title: check('phases', row.title, written(RECORD_LIMITS.title)),
    steps: rows('phases', row.steps ?? [], RECORD_LIMITS.steps, readStep),
  }));
  const steps = phases.flatMap((phase) => phase.steps);
  if (steps.length > RECORD_LIMITS.steps) throw new Wrong('phases');
  if (new Set(steps.map(({ id }) => id)).size !== steps.length) throw new Wrong('phases');
  const actions = rows('actions', f.actions ?? [], RECORD_LIMITS.steps, readAction);
  const named = steps.flatMap(({ action }) => action ?? []);
  // An action is one step's, and a step names an action that is there.
  if (new Set(named).size !== named.length || named.some((id) => !actions.some((a) => a.id === id)))
    throw new Wrong('phases');
  return {
    kind: 'journey',
    date,
    title: check('title', f.title, written(RECORD_LIMITS.title)),
    phases,
    actions: actions.filter(({ id }) => named.includes(id)),
  };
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
    catchup: check('catchup', f.catchup ?? null, orNull(isId)),
  }),
  meeting: (f, date) => ({
    kind: 'meeting',
    date,
    title: check('title', f.title, written(RECORD_LIMITS.title)),
    text: check('text', f.text ?? '', upTo(RECORD_LIMITS.text)),
    actions: rows('actions', f.actions ?? [], RECORD_LIMITS.actions, readAction),
  }),
  comment: (f, date) => ({
    kind: 'comment',
    date,
    text: check('text', f.text, written(RECORD_LIMITS.text)),
  }),
  journey: readJourney,
  action: (f, date) => {
    const [action, ...others] = rows('actions', f.actions, 1, readAction);
    if (!action || others.length) throw new Wrong('actions');
    return { kind: 'action', date, actions: [action] };
  },
};

const isKind = (value: unknown): value is RecordKind =>
  (RECORD_KINDS as readonly unknown[]).includes(value);

export function readRecord(value: unknown): RecordRead {
  if (!isFields(value) || !isKind(value.kind)) return { ok: false, why: 'kind' };
  const { kind } = value;
  const read = attempt(() => READERS[kind](value, check('date', value.date, isDay)));
  return read.ok ? { ok: true, record: read.value } : read;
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
