// What the card layouts draw, worked out from what the plan already holds (docs/specs/026-plan/plan-board.md "The card
// layouts"): the status track, the subtasks, the strip of days, the one-tap answers an AI question offers, the time
// in each status and what a card waits on. Pure, so each part is tested on its own and drawn the same in every layout.
import {
  PARENT_FIELD_ID,
  blockerIdsOf,
  requiredCustomFieldsOf,
  type Item,
  type ItemHistoryEntry,
  type ItemTypeDef,
  type LinkedGroup,
  type StatusPhase,
  itemStatus,
} from '@liveplanner/items';
import type { CardThread } from '@liveplanner/project';
import type { StatusOption } from '../status-options';

const DAY_MS = 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------- status track

export type TrackStep = {
  status: string;
  name: string;
  // Its own (current), one the card's history shows it has been in (visited, ticked), or one it never entered.
  state: 'current' | 'visited' | 'unvisited';
  // A status the type leaves out that the card is still in: shown last, never offered.
  excluded?: true;
  // A state whose Entry Rules the card misses (docs/specs/026-plan/card-conditions.md): why, in words.
  blocked?: string;
};

/** The type's statuses in order: the card's own current, those its history shows it in before visited, the rest not
 *  (never ticked by position: a board need not go through every state). */
export function statusTrack(
  options: readonly StatusOption[],
  current: string,
  visited: ReadonlySet<string> = new Set(),
): TrackStep[] {
  return options.map((o) => ({
    status: o.status,
    name: o.name,
    state: o.status === current ? 'current' : visited.has(o.status) ? 'visited' : 'unvisited',
    ...(o.excluded ? { excluded: true as const } : {}),
    ...(o.blocked && o.status !== current ? { blocked: o.blocked } : {}),
  }));
}

/** The states a card has been in, by its history's moves (where each move came from and went to) and any it was seen
 *  leaving here; its own left out. Empty with no history: nothing is ticked by position. */
export function visitedStatuses(
  entries: readonly ItemHistoryEntry[],
  current: string,
  seen: Iterable<string> = [],
): Set<string> {
  const out = new Set<string>(seen);
  for (const e of entries)
    for (const c of e.changes)
      if (c.kind === 'moved') {
        if (c.from) out.add(c.from);
        if (c.to) out.add(c.to);
      }
  out.delete(current);
  return out;
}

/** The step after the current one a card can move to, if any ("Move to Review" on a phone); blocked, it says why. */
export function nextStep(steps: readonly TrackStep[]): TrackStep | null {
  const at = steps.findIndex((s) => s.state === 'current');
  if (at < 0) return steps.find((s) => !s.excluded) ?? null;
  return steps.slice(at + 1).find((s) => !s.excluded) ?? null;
}

/** Whole days between two moments, by the calendar ("4 days" in Review). */
export function daysBetween(from: number, to: number): number {
  const a = new Date(from).setHours(0, 0, 0, 0);
  const b = new Date(to).setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((b - a) / DAY_MS));
}

/** "Today", "1 day", "4 days": how long a card has been where it is. */
export function daysText(days: number): string {
  if (days <= 0) return 'Today';
  return days === 1 ? '1 day' : `${days} days`;
}

// ---------------------------------------------------------------- progress

export type Subtasks = { cards: Item[]; done: number };

/** A checklist's steps as stored (`{ text, done }`), the rows that don't read left out. */
export type ChecklistRow = { text: string; done: boolean };
export function checklistRowsOf(value: unknown): ChecklistRow[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((r: unknown) => {
    if (!r || typeof r !== 'object' || Array.isArray(r)) return [];
    const { text, done } = r as { text?: unknown; done?: unknown };
    return typeof text === 'string' ? [{ text, done: done === true }] : [];
  });
}

/** The cards whose Parent is this one, and how many of them are in a done column. Null with no Parent link. */
export function subtasksOf(
  groups: readonly LinkedGroup[],
  phases: ReadonlyMap<string, StatusPhase>,
): Subtasks | null {
  const group = groups.find((g) => g.fieldId === PARENT_FIELD_ID);
  if (!group || group.cards.length === 0) return null;
  const done = group.cards.filter((c) => phases.get(itemStatus(c) ?? '') === 'done').length;
  return { cards: group.cards, done };
}

/** A share of a whole as a whole percent, 0 for nothing out of nothing. */
export const percentOf = (done: number, total: number): number =>
  total > 0 ? Math.round((done / total) * 100) : 0;

// ---------------------------------------------------------------- dates

/** A date field's day as local midnight ("2026-12-15" or "2026-12-15T09:00"), null for anything else. */
export function dayOfValue(v: unknown): number | null {
  if (typeof v !== 'string' || v.length < 10) return null;
  const y = Number(v.slice(0, 4));
  const m = Number(v.slice(5, 7));
  const d = Number(v.slice(8, 10));
  if (v[4] !== '-' || v[7] !== '-' || !y || !m || !d) return null;
  const at = new Date(y, m - 1, d).getTime();
  return Number.isNaN(at) ? null : at;
}

export type StripDay = {
  at: number;
  past: boolean;
  today: boolean;
  start: boolean;
  due: boolean;
};

export type DateStrip = { days: StripDay[]; text: string; tone: 'quiet' | 'soon' | 'late' };

// The most days a strip draws: three weeks reads at a glance and fits a tile.
export const DATE_STRIP_MAX = 21;

/** The strip of days from its start (or today) to its due day, and the line under it. Null with neither date. */
export function dateStripOf(
  start: unknown,
  due: unknown,
  now: number,
  done = false,
): DateStrip | null {
  const s = dayOfValue(start);
  const d = dayOfValue(due);
  if (s === null && d === null) return null;
  const today = new Date(now).setHours(0, 0, 0, 0);
  const first = Math.min(s ?? today, today, d ?? today);
  const last = Math.max(d ?? (s ?? today) + 13 * DAY_MS, today);
  let from = first;
  // Too long a range keeps the end of it, where the due day is, and today if it can.
  const span = Math.round((last - first) / DAY_MS) + 1;
  if (span > DATE_STRIP_MAX)
    from = Math.max(first, Math.min(today, last) - (DATE_STRIP_MAX - 7) * DAY_MS);
  const days: StripDay[] = [];
  for (let at = from; at <= last && days.length < DATE_STRIP_MAX; at = nextDay(at))
    days.push({ at, past: at < today, today: at === today, start: at === s, due: at === d });
  return { days, ...dueText(s, d, today, done) };
}

// The next local midnight: a day is not always 24 hours where the clocks change.
function nextDay(at: number): number {
  const next = new Date(at);
  next.setDate(next.getDate() + 1);
  return next.getTime();
}

function dueText(
  s: number | null,
  d: number | null,
  today: number,
  done: boolean,
): { text: string; tone: DateStrip['tone'] } {
  if (d === null) {
    const until = s === null ? 0 : daysBetween(today, s);
    return s !== null && s > today
      ? { text: `Starts in ${until === 1 ? '1 day' : `${until} days`}`, tone: 'quiet' }
      : { text: 'Started', tone: 'quiet' };
  }
  if (done) return { text: 'Done', tone: 'quiet' };
  if (d === today) return { text: 'Due today', tone: 'soon' };
  if (d < today) {
    const late = daysBetween(d, today);
    return { text: late === 1 ? '1 day late' : `${late} days late`, tone: 'late' };
  }
  const left = daysBetween(today, d);
  return {
    text: left === 1 ? '1 day left' : `${left} days left`,
    tone: left <= 3 ? 'soon' : 'quiet',
  };
}

// ---------------------------------------------------------------- one-tap answers

// An AI question's choices (docs/specs/015-api/mcp-server.md): two to four "- " lines ending its text, each short.
export const CHOICES_MAX = 4;
export const CHOICE_TEXT_MAX = 60;

/** A comment's words and the "- " choices it ends with, split by lines (no pattern to backtrack). */
export function choicesOf(text: string): { lead: string; choices: string[] } {
  const lines = text.split('\n');
  let end = lines.length;
  while (end > 0 && lines[end - 1]!.trim() === '') end--;
  let at = end;
  while (at > 0) {
    const line = lines[at - 1]!.trim();
    if (!line.startsWith('- ') && !line.startsWith('* ')) break;
    at--;
  }
  const choices = lines
    .slice(at, end)
    .map((l) => l.trim().slice(2).trim())
    .filter(Boolean);
  if (
    choices.length < 2 ||
    choices.length > CHOICES_MAX ||
    choices.some((c) => c.length > CHOICE_TEXT_MAX)
  )
    return { lead: text, choices: [] };
  return { lead: lines.slice(0, at).join('\n').trimEnd(), choices };
}

// ---------------------------------------------------------------- time in each status

export type StorySpan = { status: string; from: number; to: number; current: boolean };

/** The card's path through the board: each stretch in a status, oldest first, the last running to now. */
export function timeByStatus(
  entries: readonly ItemHistoryEntry[],
  item: Pick<Item, 'fields' | 'createdAt'>,
  since: number,
  now: number,
): StorySpan[] {
  const moves = [...entries]
    .sort((a, b) => a.at - b.at)
    .flatMap((e) => e.changes.flatMap((c) => (c.kind === 'moved' ? [{ at: e.at, ...c }] : [])));
  const status = itemStatus(item) ?? '';
  if (moves.length === 0) return status ? [{ status, from: since, to: now, current: true }] : [];
  const spans: StorySpan[] = [];
  let from = item.createdAt;
  let at = moves[0]!.from ?? '';
  for (const m of moves) {
    if (at && m.at > from) spans.push({ status: at, from, to: m.at, current: false });
    from = m.at;
    at = m.to ?? '';
  }
  if (at) spans.push({ status: at, from, to: now, current: true });
  return spans;
}

/** The spans added up per status, in the order the card first reached each. */
export function totalsByStatus(
  spans: readonly StorySpan[],
): { status: string; ms: number; current: boolean }[] {
  const out = new Map<string, { status: string; ms: number; current: boolean }>();
  for (const s of spans) {
    const had = out.get(s.status);
    if (had) {
      had.ms += s.to - s.from;
      had.current ||= s.current;
    } else out.set(s.status, { status: s.status, ms: s.to - s.from, current: s.current });
  }
  return [...out.values()];
}

// ---------------------------------------------------------------- what it waits on

export type WaitReason =
  | { kind: 'blocker'; itemId: string; text: string }
  | { kind: 'question'; threadId: string; text: string }
  | { kind: 'field'; field: string; text: string }
  | { kind: 'late'; text: string };

/** What stands between the card and its next step: open blockers, unanswered questions, empty required fields,
 * a due day gone. Empty when nothing does. */
export function waitsOnOf(input: {
  item: Item;
  type: ItemTypeDef;
  items: ReadonlyMap<string, Item>;
  phases: ReadonlyMap<string, StatusPhase>;
  threads: readonly CardThread[];
  refOf: (item: Item) => string;
  titleOf: (item: Item) => string;
  now: number;
}): WaitReason[] {
  const { item, type, items, phases } = input;
  const out: WaitReason[] = [];
  const done = (c: Item) => phases.get(itemStatus(c) ?? '') === 'done';
  for (const id of blockerIdsOf(item, type)) {
    const card = items.get(id);
    if (card && !done(card))
      out.push({
        kind: 'blocker',
        itemId: id,
        text: `${input.refOf(card)} ${input.titleOf(card)}`,
      });
  }
  for (const t of input.threads) {
    const last = t.comments[t.comments.length - 1];
    if (!t.resolved && last?.needsResponse)
      out.push({ kind: 'question', threadId: t.id, text: firstLine(choicesOf(last.text).lead) });
  }
  for (const f of requiredCustomFieldsOf(type))
    if (isEmpty(item.fields[f.id]))
      out.push({ kind: 'field', field: f.id, text: `${f.label} is empty` });
  const due = dayOfValue(item.fields['due']);
  const today = new Date(input.now).setHours(0, 0, 0, 0);
  if (due !== null && due < today && !done(item)) {
    const late = daysBetween(due, today);
    out.push({ kind: 'late', text: `Due ${late === 1 ? 'yesterday' : `${late} days ago`}` });
  }
  return out;
}

const isEmpty = (v: unknown) =>
  v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);

function firstLine(text: string): string {
  const line = text.split('\n').find((l) => l.trim()) ?? '';
  return line.length > 120 ? `${line.slice(0, 119)}…` : line;
}

// The shades a status with no column colour takes, by its place among its stage's uncoloured statuses: its stage's
// colour, then darker and lighter mixes of it, so two stints in the same stage still read apart.
const STINT_SHADES = ['', '#0f172a 30%', '#ffffff 40%', '#0f172a 50%', '#ffffff 60%'] as const;

/** Each status's colour on the time bar: the colour its board column is given, else its stage's colour shaded by its
 *  place among the stage's statuses without one (in the order `statuses` names them), so no two statuses share. */
export function stintColours(
  statuses: readonly string[],
  columnColour: (status: string) => string | undefined,
  phaseOf: (status: string) => StatusPhase,
  phaseColour: (phase: StatusPhase) => string,
): Map<string, string> {
  const out = new Map<string, string>();
  const seen = new Map<StatusPhase, number>();
  for (const s of statuses) {
    if (out.has(s)) continue;
    const own = columnColour(s);
    if (own) {
      out.set(s, own);
      continue;
    }
    const phase = phaseOf(s);
    const n = seen.get(phase) ?? 0;
    seen.set(phase, n + 1);
    const base = phaseColour(phase);
    const shade = STINT_SHADES[n % STINT_SHADES.length]!;
    out.set(s, shade ? `color-mix(in srgb, ${base}, ${shade})` : base);
  }
  return out;
}
