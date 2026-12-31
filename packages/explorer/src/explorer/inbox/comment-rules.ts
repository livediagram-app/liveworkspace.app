// Who wrote a comment and what it is on, as every list of comments says it (liveworkspace/docs/specs/004-index/
// one-explorer.md "Who and what a row says"): the Inbox, Comments Here, Waiting on Me, the arrival notices and the
// browser extension's popup read an Inbox row by these alone. Pure.
import type { InboxAction, InboxThread } from '@liveworkspace/index-client';
import { commentSigner } from '@liveworkspace/model-core/comment-ai';
import { cardName } from './inbox-entry-place';

type Mentioned = Pick<
  InboxThread,
  | 'mentionedBy'
  | 'latestAgent'
  | 'latestAuthorId'
  | 'latestAuthorName'
  | 'latestAuthorColor'
  | 'commentCount'
>;
type Latest = Pick<InboxThread, 'latestAgent' | 'latestAuthorId' | 'latestAuthorName'>;

/** A name with something in it, or null. */
export const nameOf = (name: string | null | undefined): string | null => name?.trim() || null;

/** The reader's own account wrote the thread's latest comment, by hand or through their assistant. */
export const latestIsMine = (t: Pick<InboxThread, 'latestAuthorId'>, viewerId: string | null) =>
  Boolean(viewerId && t.latestAuthorId === viewerId);

/** Who wrote a thread's latest comment: its assistant, You, the person, else `fallback`. */
export const threadSigner = (t: Latest, viewerId: string | null, fallback?: string): string =>
  commentSigner(
    { agent: t.latestAgent, mine: latestIsMine(t, viewerId), name: t.latestAuthorName },
    fallback,
  );

/** The mentioner the app named (`mentionedBy`), unless that is the reader or has no name. */
function saidMentioner(t: Mentioned, viewerId: string | null) {
  const by = t.mentionedBy;
  const name = by && !(viewerId && by.id === viewerId) ? nameOf(by.name) : null;
  return by && name ? { ...by, name } : null;
}

/** The person who mentioned the reader: as the app said, else, for a row pushed before it said, the thread's latest
 *  author unless that is the reader; null when neither names someone else. */
export function mentioningPerson(
  t: Mentioned,
  viewerId: string | null,
): { id: string | null; name: string; color?: string } | null {
  const by = saidMentioner(t, viewerId);
  if (by) return { id: by.id, name: by.name, color: by.color || undefined };
  const name = nameOf(t.latestAuthorName);
  if (t.mentionedBy || latestIsMine(t, viewerId) || !name) return null;
  return { id: t.latestAuthorId ?? null, name, color: t.latestAuthorColor || undefined };
}

/** The assistant that mentioned the reader; null when a person did, or nobody says. */
export function mentioningAgent(t: Mentioned, viewerId: string | null): string | null {
  const by = saidMentioner(t, viewerId);
  if (!by) return nameOf(t.latestAgent);
  // A row pushed before a mention said its assistant: sure only when the thread's one comment is the mention.
  const only = t.commentCount === 1 && by.id === (t.latestAuthorId ?? null);
  return nameOf(by.agent ?? (only ? t.latestAgent : null));
}

/** Who mentioned the reader, by name: the assistant when an AI's comment did, else the person, whatever was written
 *  after it; with neither said, whoever wrote last (never the reader), else `fallback`. */
export function threadMentioner(t: Mentioned, viewerId: string | null, fallback?: string): string {
  const name =
    saidMentioner(t, viewerId)?.name ?? (latestIsMine(t, viewerId) ? null : t.latestAuthorName);
  return commentSigner({ agent: mentioningAgent(t, viewerId), name }, fallback);
}

type OnCard = Pick<InboxThread | InboxAction, 'card'>;

/** The card a row is about, "WI-12 Fix login"; null off a card. */
export const cardOn = (r: OnCard): string | null => (r.card && cardName(r.card)) || null;

/** What a row is on: its card, else its file. */
export const rowOn = (r: OnCard & { itemTitle: string }): string =>
  cardOn(r) ?? (r.itemTitle || 'Untitled');
