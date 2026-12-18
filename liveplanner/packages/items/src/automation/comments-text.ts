// Automations: `{{card.comments}}`, a card's comment threads as plain text (docs/specs/026-plan/automations.md
// "Values"; blueprint automations.md "Steps build on each other; Send Email to an Email field"). Threads oldest first,
// each opened by "Name: text" with its replies indented under it, cut so the whole fits an email body: past the cap
// the oldest threads go whole and the text says so. One linear pass over the threads. Pure.

import { cutText } from '@liveworkspace/model-core/text-cut';
import { AUTOMATION_COMMENTS_VALUE_MAX } from './types';

export const COMMENTS_LEFT_OUT = '(Earlier comments left out)';

/** The little of a comment the value reads. */
export interface CommentsTextComment {
  authorName?: string;
  text: string;
  createdAt: number;
}

const lineOf = (c: CommentsTextComment): string => {
  const text = c.text.trim();
  const who = (c.authorName ?? '').trim();
  return who ? `${who}: ${text}` : text;
};

/** The threads as text, oldest first by their first comment, each comment in its thread's order, at most `max`
 *  characters. A thread with no text is left out. */
export function commentsText(
  threads: readonly { comments: readonly CommentsTextComment[] }[],
  max = AUTOMATION_COMMENTS_VALUE_MAX,
): string {
  const blocks = threads
    .map((t) => t.comments.filter((c) => c.text.trim() !== ''))
    .filter((comments) => comments.length > 0)
    .map((comments) => ({
      at: comments[0]!.createdAt,
      text: comments.map((c, i) => (i === 0 ? lineOf(c) : `  ${lineOf(c)}`)).join('\n'),
    }))
    .sort((a, b) => a.at - b.at)
    .map((b) => b.text);
  // From the newest back, as many whole threads as fit (with room for the note when some are left out).
  const kept: string[] = [];
  let size = 0;
  for (let i = blocks.length - 1; i >= 0; i -= 1) {
    const block = blocks[i]!;
    const next = size + block.length + (kept.length ? 2 : 0);
    const note = i > 0 ? COMMENTS_LEFT_OUT.length + 2 : 0;
    if (next + note > max) break;
    kept.push(block);
    size = next;
  }
  if (kept.length === blocks.length) return kept.reverse().join('\n\n');
  // Not even the newest thread fits whole: it is cut, after the note.
  if (kept.length === 0) {
    const head = blocks.length > 1 ? `${COMMENTS_LEFT_OUT}\n\n` : '';
    return `${head}${cutText(blocks.at(-1)!, max - head.length)}`;
  }
  return [COMMENTS_LEFT_OUT, ...kept.reverse()].join('\n\n');
}
