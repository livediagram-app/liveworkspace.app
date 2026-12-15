// One feed of what happened on a card (docs/specs/026-plan/plan-board.md "The card layouts"): its comments, its moves
// (and, in Card Story, every other change) and its pull requests' news, oldest first. Work and Conversation shows it
// as a chat, Card Story as a timeline. Pure: the words for a change come from the Activity tab's own wording.
import type { ItemHistoryChange, ItemHistoryEntry, PullRequestStatus } from '@liveplanner/items';
import type { CardThread, Comment } from '@liveplanner/project';

export type FeedEntry =
  | {
      kind: 'comment';
      key: string;
      at: number;
      thread: CardThread;
      comment: Comment;
      first: boolean;
    }
  | { kind: 'moved'; key: string; at: number; by: string; from: string | null; to: string | null }
  | { kind: 'change'; key: string; at: number; by: string; text: string; ai: boolean }
  | { kind: 'pr'; key: string; at: number; name: string; status: PullRequestStatus };

/** The feed, oldest first. `story` keeps every change; a chat keeps only the moves. */
export function feedOf(input: {
  threads: readonly CardThread[];
  history: readonly ItemHistoryEntry[];
  prs: readonly { name: string; status: PullRequestStatus }[];
  story: boolean;
  words: (change: ItemHistoryChange, entry: ItemHistoryEntry) => string | null;
}): FeedEntry[] {
  const out: FeedEntry[] = [];
  for (const thread of input.threads)
    thread.comments.forEach((comment, i) =>
      out.push({
        kind: 'comment',
        key: `c-${comment.id}`,
        at: comment.createdAt,
        thread,
        comment,
        first: i === 0,
      }),
    );
  input.history.forEach((entry, n) =>
    entry.changes.forEach((change, i) => {
      const key = `h-${entry.at}-${n}-${i}`;
      if (change.kind === 'moved')
        out.push({
          kind: 'moved',
          key,
          at: entry.at,
          by: entry.by.name,
          from: change.from,
          to: change.to,
        });
      else if (input.story) {
        const text = input.words(change, entry);
        if (text)
          out.push({
            kind: 'change',
            key,
            at: entry.at,
            by: entry.by.name,
            text,
            ai: entry.tag === 'ai' || entry.tag === 'automation_ai',
          });
      }
    }),
  );
  for (const pr of input.prs)
    out.push({
      kind: 'pr',
      key: `p-${pr.status.key}`,
      at: pr.status.updatedAt,
      name: pr.name,
      status: pr.status,
    });
  return out.sort((a, b) => a.at - b.at);
}

/** What a pull request's news says: "WI-12 #40 merged", "opened", "closed", "is a draft". */
export function prEventText(name: string, status: PullRequestStatus): string {
  const did =
    status.state === 'merged'
      ? 'merged'
      : status.state === 'closed'
        ? 'closed'
        : status.state === 'draft'
          ? 'opened as a draft'
          : status.checks === 'failing'
            ? 'has failing checks'
            : 'opened';
  return `${name} ${did}`;
}
