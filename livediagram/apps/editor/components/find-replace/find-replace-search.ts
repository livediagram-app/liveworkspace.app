// Every match of a query across the tabs in scope (docs/specs/007-editor/find-and-replace.md "Matching", "The list";
// blueprint "Behaviour and state"), and the stepping between them. The matching is the shared plain scanner, so no
// query ever reaches a RegExp. Pure.
import type { Tab } from '@livediagram/document';
import { findInText, type FindOptions } from '@liveworkspace/workbench/lib/find/find-text';
import { targetsOfTab, type FindReplaceTarget } from './find-replace-targets';

/** The most matches found; past it the count reads "5,000+" (livedocuments' FIND_MATCHES_MAX). */
export const FIND_REPLACE_MATCHES_MAX = 5000;

export type FindReplaceMatch = {
  target: FindReplaceTarget;
  start: number;
  end: number;
};

/** Where a match is, independent of the search that found it: kept as the current match across searches. */
export type MatchKey = string;

export function matchKey(m: FindReplaceMatch): MatchKey {
  const { tabId, elementId, field, cell } = m.target;
  return `${tabId}\u0000${elementId}\u0000${field}\u0000${cell ? `${cell.r},${cell.c}` : ''}\u0000${m.start}`;
}

/** Every match on `tabs` (in the order given), at most `cap`. An empty query finds nothing. */
export function findReplaceMatches(
  tabs: readonly Tab[],
  query: string,
  opts: FindOptions,
  cap = FIND_REPLACE_MATCHES_MAX,
): { matches: FindReplaceMatch[]; capped: boolean } {
  const matches: FindReplaceMatch[] = [];
  if (query === '') return { matches, capped: false };
  for (const tab of tabs) {
    for (const target of targetsOfTab(tab)) {
      // One more than room is left, to know whether the cap cut anything off.
      const left = cap - matches.length;
      const starts = findInText(target.text, query, opts, left + 1);
      for (const start of starts.slice(0, left)) {
        matches.push({ target, start, end: start + query.length });
      }
      if (starts.length > left) return { matches, capped: true };
    }
  }
  return { matches, capped: false };
}

/** Whether any tab in `tabs` holds a text to search at all (the empty diagram's line). */
export function anyText(tabs: readonly Tab[]): boolean {
  return tabs.some((t) => targetsOfTab(t).length > 0);
}

/** The match a step lands on: the next or the previous, round at the ends. */
export function stepMatch(index: number | null, count: number, by: 1 | -1): number | null {
  if (count === 0) return null;
  if (index === null) return by === 1 ? 0 : count - 1;
  return (((index + by) % count) + count) % count;
}

/** Where Next starts with no match in hand: the first on the tab on show, else the first of all. */
export function firstMatchOnTab(
  matches: readonly FindReplaceMatch[],
  tabId: string,
): number | null {
  if (matches.length === 0) return null;
  const at = matches.findIndex((m) => m.target.tabId === tabId);
  return at < 0 ? 0 : at;
}

/** Where a match sits in the scope: its tab's place, its text's place on the tab, and where in the text. */
export type MatchPlace = { tab: number; order: number; start: number };

export function placeOf(m: FindReplaceMatch, tabRank: ReadonlyMap<string, number>): MatchPlace {
  return { tab: tabRank.get(m.target.tabId) ?? -1, order: m.target.order, start: m.start };
}

function atOrAfter(a: MatchPlace, b: MatchPlace): boolean {
  if (a.tab !== b.tab) return a.tab > b.tab;
  if (a.order !== b.order) return a.order > b.order;
  return a.start >= b.start;
}

/** The match in hand after the matches were found again (an edit, anyone's): the same place when it is still a
 *  match (`key`), else the first at or after `place`, else none. A Replace passes no key and the place just past the
 *  new words, so the next match is never the one it wrote. */
export function sameMatchAgain(
  was: { key: MatchKey | null; place: MatchPlace } | null,
  matches: readonly FindReplaceMatch[],
  tabRank: ReadonlyMap<string, number>,
): number | null {
  if (!was || matches.length === 0) return null;
  if (was.key !== null) {
    const same = matches.findIndex((m) => matchKey(m) === was.key);
    if (same >= 0) return same;
  }
  const after = matches.findIndex((m) => atOrAfter(placeOf(m, tabRank), was.place));
  return after < 0 ? null : after;
}

export type TabGroup = { tabId: string; name: string; first: number; count: number };

/** The matches as runs of one tab each, in order, with where each run starts in `matches`. */
export function groupByTab(
  matches: readonly FindReplaceMatch[],
  nameOf: (tabId: string) => string,
): TabGroup[] {
  const groups: TabGroup[] = [];
  matches.forEach((m, i) => {
    const last = groups[groups.length - 1];
    if (last && last.tabId === m.target.tabId) last.count += 1;
    else groups.push({ tabId: m.target.tabId, name: nameOf(m.target.tabId), first: i, count: 1 });
  });
  return groups;
}
