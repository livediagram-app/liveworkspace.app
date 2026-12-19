// Find & Replace's words (docs/specs/007-editor/find-and-replace.md "The list", "Replace", "States"): the summary
// line, the report after a replace, the empty lines and each row's spoken name. Pure.
import { matchContext } from '@liveworkspace/workbench/lib/find/replace-text';
import { FIND_REPLACE_MATCHES_MAX, type FindReplaceMatch } from './find-replace-search';

/** Characters shown each side of a match in a row (blueprint D71). */
export const FIND_CONTEXT_CHARS = 32;

export type FindScope = 'tab' | 'all';

const n = (count: number) => count.toLocaleString('en-GB');
const plural = (count: number, one: string, many: string) =>
  `${n(count)} ${count === 1 ? one : many}`;

/** "14 matches in 6 tabs", "1 match", "5,000+ matches in 9 tabs", "No matches". */
export function matchesSummary(
  count: number,
  tabs: number,
  capped: boolean,
  scope: FindScope,
): string {
  if (count === 0) return 'No matches';
  const found = capped
    ? `${n(FIND_REPLACE_MATCHES_MAX)}+ matches`
    : plural(count, 'match', 'matches');
  return scope === 'all' ? `${found} in ${plural(tabs, 'tab', 'tabs')}` : found;
}

/** "Replaced 14 in 6 tabs", "Replaced 1 in 1 tab", with ". 2 locked were left." when some were held. */
export function replacedSummary(count: number, tabs: number, held: number): string {
  const done = `Replaced ${n(count)} in ${plural(tabs, 'tab', 'tabs')}`;
  if (held === 0) return done;
  return `${done}. ${n(held)} locked ${held === 1 ? 'was' : 'were'} left.`;
}

/** The line under the fields when there is nothing to list. */
export function emptyLine(input: {
  query: string;
  scope: FindScope;
  hasText: boolean;
  matchCase: boolean;
  wholeWord: boolean;
}): { line: string; hint?: string } {
  const { query, scope, hasText } = input;
  if (!hasText)
    return {
      line:
        scope === 'all'
          ? 'There is no text in this diagram yet.'
          : 'There is no text on this tab yet.',
    };
  if (query === '')
    return {
      line: scope === 'all' ? 'Type to find text on every tab.' : 'Type to find text on this tab.',
    };
  return {
    line: `No matches for “${query}”.`,
    ...(input.matchCase || input.wholeWord
      ? { hint: 'Try turning off Match case or Whole word.' }
      : {}),
  };
}

/** Why Replace passes a match over, said when it is the one in hand. */
export function heldLine(held: 'locked' | 'linked'): string {
  return held === 'locked' ? 'This match is locked.' : 'This table comes from a Sheet.';
}

/** The words around a match, for its row. */
export function rowContext(m: FindReplaceMatch) {
  return matchContext(m.target.text, m.start, m.end, FIND_CONTEXT_CHARS);
}

/** A row's accessible name: "Square on Payments: …Payment Service…", and ", locked" when held. */
export function rowName(m: FindReplaceMatch, tabName: string): string {
  const c = rowContext(m);
  const text = `${c.cutStart ? '…' : ''}${c.before}${c.match}${c.after}${c.cutEnd ? '…' : ''}`;
  const held =
    m.target.held === 'locked' ? ', locked' : m.target.held === 'linked' ? ', from a Sheet' : '';
  return `${m.target.kind} on ${tabName}: ${text}${held}`;
}
