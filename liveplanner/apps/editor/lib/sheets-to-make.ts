// The sheets a closing page leaves to make (docs/specs/029-sheets/sheet-store.md "A sheet not made yet"): a Sheet is
// saved with its tab at once, and its sheet is made when it first draws, once the sheet chunk and its tab's sheets are
// in. A page that goes between the two kept a tab naming a sheet no plan holds. What each was placed or pasted with is
// kept in this browser as the page goes, and taken when the Sheet draws at the next open.
import { onLeaveKeep } from '@liveworkspace/workbench/lib/page-leave';
import {
  readLocalStorageSafe,
  removeLocalStorageSafe,
  safeJson,
  writeLocalStorageSafe,
} from '@liveworkspace/workbench/lib/local-storage-safe';

const KEY = 'liveplanner:sheets-to-make';
/** How long one waits for its Sheet to draw: a tab that was never saved never asks for it. */
export const SHEETS_TO_MAKE_MS = 7 * 24 * 60 * 60 * 1000;

type Kept = Record<string, { at: number; value: unknown }>;

function kept(now: number): Kept {
  const all = safeJson(readLocalStorageSafe(KEY) ?? '') as Kept | null;
  if (!all || typeof all !== 'object') return {};
  return Object.fromEntries(
    Object.entries(all).filter(
      ([, k]) => typeof k?.at === 'number' && now - k.at < SHEETS_TO_MAKE_MS,
    ),
  );
}

function store(all: Kept): void {
  if (Object.keys(all).length === 0) removeLocalStorageSafe(KEY);
  else writeLocalStorageSafe(KEY, JSON.stringify(all));
}

/** Keeps what `waiting` answers, by id, as the page goes. */
export function keepSheetsToMake(waiting: () => ReadonlyMap<string, unknown>): void {
  onLeaveKeep(() => {
    const now = Date.now();
    const mine = waiting();
    if (mine.size === 0) return;
    store({
      ...kept(now),
      ...Object.fromEntries([...mine].map(([id, value]) => [id, { at: now, value }])),
    });
  });
}

/** What a page left for `id`; with `take`, no longer kept. */
export function sheetLeftToMake(id: string, take = false): unknown {
  if (readLocalStorageSafe(KEY) === null) return null;
  const { [id]: found, ...rest } = kept(Date.now());
  if (found && take) store(rest);
  return found?.value ?? null;
}
