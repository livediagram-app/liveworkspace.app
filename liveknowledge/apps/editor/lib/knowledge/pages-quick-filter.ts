// The Pages view's quick filters (docs/specs/030-knowledgebase/sidebar-views.md "Pages"): Mine, Due and Waiting, each
// the set of pages it names; the tree keeps the pages above them as it does under the label filter. Pure.
import type { ApprovalMark } from './approval-view';
import type { PagesFilter } from './sidebar-view-store';
import type { TrustMark } from './page-trust';

export type QuickFilterInput = {
  pages: readonly { id: string }[];
  marks: ReadonlyMap<string, TrustMark>;
  approvalMarks: ReadonlyMap<string, ApprovalMark>;
  suggestionCounts: Readonly<Record<string, number>> | ReadonlyMap<string, number> | undefined;
  ownerOf: (id: string) => string | undefined;
  /** The account here; Mine needs one. */
  self: string | null;
};

const isCountMap = (
  counts: NonNullable<QuickFilterInput['suggestionCounts']>,
): counts is ReadonlyMap<string, number> => counts instanceof Map;

const countOf = (counts: QuickFilterInput['suggestionCounts'], id: string): number => {
  if (!counts) return 0;
  if (isCountMap(counts)) return counts.get(id) ?? 0;
  return counts[id] ?? 0;
};

/** Each filter's pages. */
export function quickFilterSets(
  input: QuickFilterInput,
): Record<Exclude<PagesFilter, 'all'>, Set<string>> {
  const mine = new Set<string>();
  const due = new Set<string>();
  const waiting = new Set<string>();
  for (const { id } of input.pages) {
    if (input.self && input.ownerOf(id) === input.self) mine.add(id);
    if (input.marks.get(id) === 'review-due') due.add(id);
    if (input.approvalMarks.get(id) === 'pending' || countOf(input.suggestionCounts, id) > 0)
      waiting.add(id);
  }
  return { mine, due, waiting };
}

/** The pages both filters keep: null when neither is on. */
export function bothKeep(
  label: ReadonlySet<string> | null,
  quick: ReadonlySet<string> | null,
): ReadonlySet<string> | null {
  if (!label) return quick;
  if (!quick) return label;
  return new Set([...quick].filter((id) => label.has(id)));
}
