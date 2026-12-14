// What the set-up dialog says and marks (docs/specs/026-plan/session-tabs.md "Making one"): which of its groups a
// Session Settings change touched, the stage an empty queue offers, the stage Next Stage reaches for a type, the queue's
// points, the order in words and the footer's and subtitle's lines. Pure.
import {
  boardSortFieldOf,
  boardSortLabel,
  estimateOf,
  sessionCloseTarget,
  sessionTarget,
  typeStatusesOf,
  type Item,
  type ItemTypeDef,
  type SessionStageInfo,
} from '@liveplanner/items';
import type { SessionSetup } from '@liveplanner/project';

// The rows the set-up's queue pane lists; the count above them is the whole queue's (D174).
export const SETUP_QUEUE_PREVIEW_MAX = 50;

// The set-up's four groups (Stand-up's People Order is its Order).
export type SetupGroupId = 'cards' | 'order' | 'outcomes' | 'limits';

const sameSet = (a: readonly string[] = [], b: readonly string[] = []) =>
  a.length === b.length && a.every((x) => b.includes(x));
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
// A record's entries in key order, so the same targets read the same whatever order they were picked in.
const sorted = (r: Readonly<Record<string, string>> | undefined) =>
  Object.entries(r ?? {}).sort(([a], [b]) => a.localeCompare(b));

// The groups whose picks differ between the set-up the dialog opened on and the one it holds now (D177).
export function changedGroups(was: SessionSetup, now: SessionSetup): Set<SetupGroupId> {
  const out = new Set<SetupGroupId>();
  if (
    !sameSet(was.typeIds, now.typeIds) ||
    !sameSet(was.statuses, now.statuses) ||
    was.since !== now.since ||
    was.until !== now.until
  )
    out.add('cards');
  if (!same(was.sortBy, now.sortBy) || was.personOrder !== now.personOrder) out.add('order');
  if (
    !same(sorted(was.targets), sorted(now.targets)) ||
    !same(sorted(was.closeTargets), sorted(now.closeTargets)) ||
    was.presenter !== now.presenter
  )
    out.add('outcomes');
  if (was.capacity !== now.capacity || was.timeboxMs !== now.timeboxMs) out.add('limits');
  return out;
}

// Whether a stage's tick differs from the one the dialog opened with.
export const stageChanged = (was: SessionSetup, now: SessionSetup, stage: string): boolean =>
  was.statuses.includes(stage) !== now.statuses.includes(stage);

// The stage an empty queue offers to add: the unticked one holding the most cards, the earlier breaking a tie (D175).
export function fullestStage(
  offered: readonly string[],
  ticked: readonly string[],
  counts: ReadonlyMap<string, number>,
): { stage: string; count: number } | null {
  let best: { stage: string; count: number } | null = null;
  for (const stage of offered) {
    const count = counts.get(stage) ?? 0;
    if (ticked.includes(stage) || count === 0) continue;
    if (!best || count > best.count) best = { stage, count };
  }
  return best;
}

// The stage a type's default choice (Next Stage, or Close Stage for a closing outcome) reaches from every ticked stage
// of the type alike, or null when they differ, none is ticked or the card would stay.
export function nextStageHint(input: {
  type: ItemTypeDef;
  ticked: readonly string[];
  types: readonly ItemTypeDef[];
  planStatuses: readonly string[];
  info: SessionStageInfo;
  closing?: boolean;
}): string | null {
  const { type, types, planStatuses, info } = input;
  const own = typeStatusesOf(type, planStatuses).filter((s) => input.ticked.includes(s));
  let hint: string | null = null;
  for (const status of own) {
    const card = { id: '', type: type.id, fields: { status } } as unknown as Item;
    const to = input.closing
      ? sessionCloseTarget(card, types, planStatuses, undefined, { names: info.names })
      : sessionTarget(card, types, planStatuses, undefined, info);
    if (!to || (hint && hint !== to)) return null;
    hint = to;
  }
  return hint;
}

// The queue's estimate points, and how many of its cards have none.
export function queuePoints(cards: readonly Item[]): { points: number; unestimated: number } {
  let points = 0;
  let unestimated = 0;
  for (const c of cards) {
    const e = estimateOf(c);
    if (e === null) unestimated++;
    else points += e;
  }
  return { points, unestimated };
}

// The set-up's order in words ("Priority, Highest First, then Created, Earliest First"), or Board Order.
export function orderWords(sortBy: SessionSetup['sortBy'], types: readonly ItemTypeDef[]): string {
  if (!sortBy?.length) return 'Board Order';
  return sortBy
    .map((l) => {
      const f = boardSortFieldOf(l.field, types);
      return `${f?.label ?? l.field}, ${boardSortLabel(f?.kind, l.dir)}`;
    })
    .join(', then ');
}

// Names said as a list: "Ready", "Ready or Backlog", "New, Triage or Open".
export function orList(names: readonly string[]): string {
  if (names.length < 2) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`;
}

export const countWord = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// The footer's line in Set Up (docs/specs/026-plan/session-tabs.md "Making one"): what Start Session does.
export function startLine(input: {
  ready: boolean;
  hasTypes: boolean;
  toGo: number;
  firstRef: string | null;
  kindLabel: string;
  renames: boolean;
  capped: boolean;
  // Stand-up's: its people, whether anyone's cards have no assignee, and the timebox per person in minutes.
  people?: { count: number; unassigned: boolean; minutes: number } | undefined;
}): string {
  if (!input.hasTypes) return 'Nothing to queue yet';
  if (!input.ready) return 'No cards queued';
  if (!input.toGo || !input.firstRef) return 'No cards match yet.';
  const p = input.people;
  if (p) {
    const about = p.minutes ? `, about ${p.count * p.minutes} min` : '';
    const last = p.unassigned ? ' Unassigned speaks last.' : '';
    return `${countWord(p.count, 'person', 'people')}, ${countWord(input.toGo, 'card', 'cards')}${about}.${last}`;
  }
  const starts = input.renames
    ? `Names the tab ${input.kindLabel} and starts on ${input.firstRef}.`
    : `Starts on ${input.firstRef}.`;
  return input.capped ? `${starts} Queues the first 500.` : starts;
}

// The footer's line in Session Settings: how many groups changed and what saving does.
export function saveLine(changes: number, toGo: number): string {
  if (!changes) return 'No changes yet.';
  return `${countWord(changes, 'change', 'changes')}. Saving sorts the ${countWord(toGo, 'card', 'cards')} still to go afresh.`;
}

// Session Settings' subtitle: the kind and its progress.
export function settingsLine(kindLabel: string, decided: number, total: number): string {
  return `${kindLabel} · ${decided} of ${total} decided. Decided cards keep their outcome.`;
}
