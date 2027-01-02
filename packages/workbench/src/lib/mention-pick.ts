// What picking someone from a comment box's `@` list does to its words (liveworkspace/docs/specs/011-workbench/
// mention-picking.md; who can be picked is each product's docs/specs/012-collaboration/comment-mentions.md). Pure.

// How many suggestions show at once.
const MENTION_SUGGESTIONS_MAX = 6;

// The `@query` the caret sits at the end of, or null. An `@` counts only at
// the start of the field or after whitespace, so an email address never
// opens the list.
export function mentionQueryAt(
  value: string,
  caret: number,
): { start: number; text: string } | null {
  const before = value.slice(0, caret);
  const hit = /(^|\s)@([a-z0-9-]*)$/i.exec(before);
  if (!hit) return null;
  return { start: caret - hit[2]!.length - 1, text: hit[2]!.toLowerCase() };
}

// Candidates for a query: handle prefix, or any word of the name.
export function matchCandidates<C extends { handle: string; name: string }>(
  candidates: readonly C[],
  query: string,
): C[] {
  return candidates
    .filter(
      (c) =>
        c.handle.startsWith(query) ||
        c.name
          .toLowerCase()
          .split(/\s+/)
          .some((w) => w.startsWith(query)),
    )
    .slice(0, MENTION_SUGGESTIONS_MAX);
}

/** What replaces which of the words; the caret goes at the end of `insert`. */
export type MentionPick = { from: number; to: number; insert: string };

const SPACE = /[^\S\r\n]/;
const PUNCTUATION = /[.,;:!?)\]}'"’”…、。，．；：！？）】」』]/;

/** What picking `handle` for the `@query` from `start` to `caret` writes: the handle and exactly one space, the one that
 *  follows already when there is one, and none before punctuation. */
export function pickedMention(
  text: string,
  start: number,
  caret: number,
  handle: string,
): MentionPick {
  const next = text.charAt(caret);
  return {
    from: start,
    to: SPACE.test(next) ? caret + 1 : caret,
    insert: PUNCTUATION.test(next) ? `@${handle}` : `@${handle} `,
  };
}
