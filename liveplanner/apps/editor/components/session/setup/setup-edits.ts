// The set-up dialog's edits (docs/specs/026-plan/session-tabs.md "Making one"): each answers the set-up with one pick
// changed, dropping a value that has gone back to its default so a saved set-up carries only what was chosen. Pure.
import type { BoardSortLevel } from '@liveplanner/items';
import {
  SESSION_TIMEBOX_MAX_MS,
  SESSION_TIMEBOX_MIN_MS,
  type SessionSetup,
} from '@liveplanner/project';

export const MINUTE = 60_000;
// A target picker's default choice (Next Stage, or a closing outcome's Close Stage), kept as no value.
export const NEXT = '';

// `id` added to the list, or taken out when it is there.
export const toggled = (list: readonly string[], id: string): string[] =>
  list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

export function withSort(s: SessionSetup, sortBy: BoardSortLevel[]): SessionSetup {
  const { sortBy: _was, ...rest } = s;
  return sortBy.length ? { ...rest, sortBy } : rest;
}

// One type's target named (or back to its default) in `key`: where the completing outcome, or the closing one, moves
// its cards.
export function withTarget(
  s: SessionSetup,
  typeId: string,
  stage: string,
  key: 'targets' | 'closeTargets' = 'targets',
): SessionSetup {
  const { [typeId]: _was, ...others } = s[key] ?? {};
  const targets = stage === NEXT ? others : { ...others, [typeId]: stage };
  const { [key]: _t, ...rest } = s;
  return Object.keys(targets).length ? { ...rest, [key]: targets } : rest;
}

export function withCapacity(s: SessionSetup, capacity: number | undefined): SessionSetup {
  const { capacity: _was, ...rest } = s;
  return capacity ? { ...rest, capacity } : rest;
}

export function withTimebox(s: SessionSetup, minutes: number): SessionSetup {
  const { timeboxMs: _was, ...rest } = s;
  // Off, a cleared field or anything not a number.
  if (!(minutes > 0)) return rest;
  const ms = Math.min(SESSION_TIMEBOX_MAX_MS, Math.max(SESSION_TIMEBOX_MIN_MS, minutes * MINUTE));
  return { ...rest, timeboxMs: ms };
}
