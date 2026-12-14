// The names this browser gave new plans lately, and the plans whose name the person typed (docs/specs/007-editor/
// templates-by-mode.md "The project's name"). A new plan's default name already worn by a recent plan gets the next
// free number ("Sprint Board 2"), so two plans made one after the other never read the same in the Explorer; the
// recent plans are the ones this browser named in the last RECENT_DAYS, and its Offline plans. A name typed in the
// editor's rename is the person's: no template, Start Planning or first card ever replaces it, even one that reads
// like a default ("Sprint Board"). Both kept in localStorage, small and capped; a browser that can't keep them names
// as if nothing were recent (and still never over a name that is not a default one).

import { numberedName } from '@liveplanner/templates';
import { readThisBrowser } from '@liveworkspace/explorer/this-browser';

const NAMES_KEY = 'liveplanner:recent-plan-names';
const NAMED_KEY = 'liveplanner:named-by-person';
export const RECENT_DAYS = 30;
export const RECENT_NAMES_MAX = 50;
export const NAMED_BY_PERSON_MAX = 200;
const DAY_MS = 86_400_000;

type Given = { name: string; at: number };

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

function readList<T>(key: string, ok: (row: unknown) => row is T): T[] {
  try {
    const raw = storage()?.getItem(key);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(ok) : [];
  } catch {
    return [];
  }
}

function writeList(key: string, rows: unknown[]): void {
  try {
    storage()?.setItem(key, JSON.stringify(rows));
  } catch {
    // Full or blocked: the next name is given as if nothing were recent.
  }
}

const isGiven = (row: unknown): row is Given =>
  !!row &&
  typeof (row as Given).name === 'string' &&
  typeof (row as Given).at === 'number' &&
  Number.isFinite((row as Given).at);

const isId = (row: unknown): row is string => typeof row === 'string' && row.length > 0;

function recentGiven(now: number): Given[] {
  const since = now - RECENT_DAYS * DAY_MS;
  return readList(NAMES_KEY, isGiven).filter((g) => g.at >= since);
}

/** Every name a recent plan of this browser's wears: the ones it gave lately, and its Offline plans'. */
export function recentPlanNames(now: number): Set<string> {
  const names = new Set(recentGiven(now).map((g) => g.name));
  for (const item of readThisBrowser('liveplanner'))
    if (item.trashedAt === null && item.title) names.add(item.title);
  return names;
}

/** Notes a name this browser gave a plan, so the next one with the same default is numbered; `replaced`, the default
 *  it gave that plan before, is no longer worn by it. */
export function rememberPlanName(name: string, now: number, replaced: string | null = null): void {
  const rows = [
    { name, at: now },
    ...recentGiven(now).filter((g) => g.name !== name && g.name !== replaced),
  ];
  writeList(NAMES_KEY, rows.slice(0, RECENT_NAMES_MAX));
}

/**
 * A default name for a plan, numbered past every recent plan's (`own`, the name the plan being named wears now, never
 * counts against it), and remembered.
 */
export function giveDefaultName(base: string, now: number, own: string | null = null): string {
  const taken = recentPlanNames(now);
  if (own !== null) taken.delete(own);
  const name = numberedName(base, taken);
  rememberPlanName(name, now, own);
  return name;
}

/** The person typed this plan's name: no default replaces it from now on, in this browser. */
export function markNamedByPerson(projectId: string): void {
  const ids = [projectId, ...readList(NAMED_KEY, isId).filter((id) => id !== projectId)];
  writeList(NAMED_KEY, ids.slice(0, NAMED_BY_PERSON_MAX));
}

export function isNamedByPerson(projectId: string): boolean {
  return readList(NAMED_KEY, isId).includes(projectId);
}
