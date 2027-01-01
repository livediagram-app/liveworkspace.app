// Old words and new ones on a line of the pull request comment (docs/specs/027-repositories/blueprints/link-review.md
// "Words"): each on one line, shortened around the place they differ so the difference is always in view. Pure, and
// each text is walked once however long it is.

import { commentText, plainLine } from '@livediagram/repository-link';
import { REVIEW_DETAIL_CHARS, REVIEW_DETAIL_CONTEXT } from './constants';

const ELLIPSIS = '…';

// Where the word holding `at` starts; within a word longer than the context, `at` itself.
function wordStart(chars: readonly string[], at: number): number {
  for (let i = at; i > at - REVIEW_DETAIL_CONTEXT; i -= 1)
    if (i <= 0 || chars[i - 1] === ' ') return Math.max(i, 0);
  return at;
}

// Where the word holding the character before `at` ends, the same way.
function wordEnd(chars: readonly string[], at: number): number {
  for (let i = at; i < at + REVIEW_DETAIL_CONTEXT; i += 1)
    if (i >= chars.length || chars[i] === ' ') return Math.min(i, chars.length);
  return at;
}

function cut(chars: readonly string[], from: number, to: number): string {
  const end = Math.min(to, from + REVIEW_DETAIL_CHARS);
  const kept = chars.slice(from, end).join('').trim();
  return `${from > 0 ? ELLIPSIS : ''}${kept}${end < chars.length ? ELLIPSIS : ''}`;
}

// `text` on one line, its start when it is long.
export function shortWords(text: string, max = REVIEW_DETAIL_CHARS): string {
  const chars = Array.from(plainLine(text));
  return chars.length <= max ? chars.join('') : `${chars.slice(0, max).join('').trim()}${ELLIPSIS}`;
}

// Two different texts, each around where it differs from the other. Both are `plainLine`s.
export function wordsAround(before: string, after: string): [string, string] {
  const [was, now] = [Array.from(before), Array.from(after)];
  if (was.length <= REVIEW_DETAIL_CHARS && now.length <= REVIEW_DETAIL_CHARS)
    return [before, after];
  const shortest = Math.min(was.length, now.length);
  let start = 0;
  while (start < shortest && was[start] === now[start]) start += 1;
  let end = 0;
  while (end < shortest - start && was[was.length - 1 - end] === now[now.length - 1 - end])
    end += 1;
  // The texts are alike up to `start`, so both start at the same place.
  const from = wordStart(was, Math.max(0, wordStart(was, start) - REVIEW_DETAIL_CONTEXT));
  const around = (chars: readonly string[]) =>
    cut(chars, from, wordEnd(chars, wordEnd(chars, chars.length - end) + REVIEW_DETAIL_CONTEXT));
  return [around(was), around(now)];
}

// What a field's change reads as, after the shape's name; null and '' are no words. `one` says the field itself was
// there on one side only, for a field with nothing to quote.
export function changeText(
  field: string,
  before: string | null,
  after: string | null,
  one: 'added' | 'removed' | null,
): string {
  const [was, now] = [plainLine(before ?? ''), plainLine(after ?? '')];
  if (was === now)
    return before && after && before !== after
      ? `${field} changed, only in its spacing`
      : `${field} ${one ?? 'changed'}`;
  if (was === '') return `${field} added: ${commentText(shortWords(now))}`;
  if (now === '') return `${field} removed: ${commentText(shortWords(was))}`;
  const [old, current] = wordsAround(was, now);
  return `${field}: ${commentText(old)}, now ${commentText(current)}`;
}
