import { cutText } from '@liveworkspace/model-core/text-cut';

/** A search's words as a line repeats them: trimmed, and cut when they are a page of them. */
export function shownQuery(query: string): string {
  const q = query.trim();
  return q.length > 80 ? `${cutText(q, 80)}…` : q;
}

/** A line of the list that drops under a guide's search. */
export const DROP_LINE = 'px-4 py-3 text-sm wrap-anywhere text-slate-600 dark:text-slate-300';
