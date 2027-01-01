// Who a file is about (livepeople/docs/specs/006-person/records.md "Making a person"): a name and optional details, all
// typed. Nothing here points at an account.
import type { Nudge, Rhythm } from './cadence';
import { RHYTHMS } from './cadence';
import { isDay } from './dates';
import { attempt, check, isFields, orNull, upTo, Wrong, written } from './read';
import type { Fields } from './read';
import { RECORD_LIMITS } from './records';
import { DEFAULT_SCALE, isScale, type Scale } from './reviews';
import { DEFAULT_STYLE, readStyle, type PersonStyle } from './style';

/** A catchup that has been planned and not started. */
export type Planned = { date: string };

/** The board their actions become cards on. */
export type ActionsBoard = { planId: string; board: string; column: string };
/** `file` keeps them here: in no Inbox and on no board. */
export type ActionsTo = ActionsBoard | 'file';

export const isBoard = (to: ActionsTo | null | undefined): to is ActionsBoard =>
  typeof to === 'object' && to !== null;

export type PersonDetails = {
  title: string;
  team: string;
  /** How they relate to whoever keeps the file: "Reports to you". */
  relation: string;
  since: string | null;
  email: string | null;
  /** Their photo's id in the space's gallery. For someone kept Offline, the picture itself as a `data:` URL. */
  photo: string | null;
  rhythm: Rhythm;
  nudge: Nudge;
  planned: Planned | null;
  /** Null is the Inbox of whoever each is for. */
  actionsTo: ActionsTo | null;
  scale: Scale;
  style: PersonStyle;
};

export const newDetails = (): PersonDetails => ({
  title: '',
  team: '',
  relation: '',
  since: null,
  email: null,
  photo: null,
  rhythm: 'fortnightly',
  nudge: { mode: 'usual' },
  planned: null,
  actionsTo: null,
  scale: DEFAULT_SCALE,
  style: DEFAULT_STYLE,
});

const NUDGE_DAYS_MAX = 365;

/** A typed name as it is kept, or null for none. */
export const readName = (value: unknown): string | null =>
  (typeof value === 'string' && value.trim().slice(0, RECORD_LIMITS.title)) || null;

// One line, so an address can never carry a header into the email sent to it.
export const isEmail = (value: unknown): value is string =>
  upTo(254)(value) && /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(value);
const PHOTO_CHARS_MAX = 1_500_000;
/** A picture kept in the file itself, which only someone kept in a browser has. */
export const isKeptPhoto = (photo: string): boolean => photo.startsWith('data:');
const isPhoto = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length <= PHOTO_CHARS_MAX &&
  /^(?:[\w-]{1,128}|data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+=*)$/.test(value);
const isRhythm = (value: unknown): value is Rhythm =>
  (RHYTHMS as readonly unknown[]).includes(value);

function readNudge(value: unknown): Nudge {
  const { mode, days } = check('nudge', value, isFields);
  if (mode === 'usual' || mode === 'off') return { mode };
  const whole =
    Number.isInteger(days) && (days as number) >= 1 && (days as number) <= NUDGE_DAYS_MAX;
  if (mode !== 'days' || !whole) throw new Wrong('nudge');
  return { mode, days: days as number };
}

function readPlanned(value: unknown): Planned | null {
  if (value === null) return null;
  const { date } = check('planned', value, isFields);
  return { date: check('planned', date, isDay) };
}

function readActionsTo(value: unknown): ActionsTo | null {
  if (value === null || value === 'file') return value;
  const { planId, board, column } = check('actionsTo', value, isFields);
  const named = written(RECORD_LIMITS.title);
  return {
    planId: check('actionsTo', planId, named),
    board: check('actionsTo', board, named),
    column: check('actionsTo', column, named),
  };
}

function readPersonStyle(value: unknown): PersonStyle {
  const style = readStyle(value);
  if (!style) throw new Wrong('style');
  return style;
}

const line = (field: string) => (value: unknown) =>
  check(field, value, upTo(RECORD_LIMITS.title)).trim();

const READERS: { [K in keyof PersonDetails]: (value: unknown) => PersonDetails[K] } = {
  title: line('title'),
  team: line('team'),
  relation: line('relation'),
  since: (value) => check('since', value, orNull(isDay)),
  email: (value) => check('email', value || null, orNull(isEmail)),
  photo: (value) => check('photo', value, orNull(isPhoto)),
  rhythm: (value) => check('rhythm', value, isRhythm),
  nudge: readNudge,
  planned: readPlanned,
  actionsTo: readActionsTo,
  scale: (value) => check('scale', value, isScale),
  style: readPersonStyle,
};

type DetailsRead = { ok: true; details: Partial<PersonDetails> } | { ok: false; why: string };

/** A change to someone's details: only the fields sent, each checked. */
export function readDetails(value: unknown): DetailsRead {
  if (!isFields(value)) return { ok: false, why: 'details' };
  const fields: Fields = value;
  const read = attempt(() =>
    Object.fromEntries(
      Object.entries(READERS)
        .filter(([key]) => fields[key] !== undefined)
        .map(([key, reader]) => [key, reader(fields[key])]),
    ),
  );
  return read.ok ? { ok: true, details: read.value } : read;
}
