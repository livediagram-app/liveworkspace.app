// The emails a new comment sends, and the one rule between them: one comment, one email for the item's owner (each
// product's docs/specs/012-collaboration/comment-mentions.md "The email"). A comment that @-mentions the owner would
// reach them twice, as a mention and as a new comment on their item; the mention quotes the comment, so it is the one
// that goes. An email too many is the safe mistake, never none: the new-comment email is held back only when every
// comment it would cover reaches the owner as a mention.
//
// Every way a comment arrives (the comment routes, a tab save, a changeset) goes through here. A product binds its
// emails, and where its mention emails are sent from.

import type { MentionEmailed } from '@liveworkspace/index-app';
import type { CommentMention } from '@liveworkspace/model-core/comment-mentions';

/** A comment, as far as its emails read it. */
export type EmailedComment = { id: string; mentions?: readonly CommentMention[] };

export type CommentEmailItem = { id: string; ownerId: string; name: string; teamId: string | null };

/** New comments by one person on one item. */
export type NewComments<C extends EmailedComment, At = undefined> = {
  item: Omit<CommentEmailItem, 'teamId'> & { teamId?: string | null };
  authorId: string;
  authorName: string | null;
  /** Who signs a mention when the author has no profile name (their verified address). */
  authorFallbackName?: string | null;
  /** An API token's: it mentions nobody by email, and the owner's email says an AI wrote it. */
  agent: boolean;
  /** Read only when somebody could be emailed. */
  comments: () => readonly C[];
  /** Where the comments are, for a product whose mention email opens there. */
  at?: At;
};

export type MentionsToSend<C extends EmailedComment, At = undefined> = {
  item: CommentEmailItem & { teamId: string };
  authorId: string;
  authorFallbackName?: string | null;
  comments: readonly C[];
  at?: At;
};

export type CommentEmailBindings<Env, C extends EmailedComment, At = undefined> = {
  enabled: (env: Env) => boolean;
  /** The owner's new-comment email, with its own switch and throttle. */
  emailOwner: (
    env: Env,
    item: CommentEmailItem,
    authorName: string | null,
    ai: boolean,
  ) => Promise<unknown>;
  mentions:
    | {
        from: 'comment';
        /** Sends the mention emails, answering each that went. */
        send: (env: Env, input: MentionsToSend<C, At>) => Promise<readonly MentionEmailed[]>;
      }
    | {
        /** The editor asks for them in a request of its own, later: that route ends with `ownerMissedMention`. */
        from: 'request';
        /** Whether the owner takes mention emails. */
        ownerTakesMentions: (env: Env, ownerId: string) => Promise<boolean>;
      };
};

export function createCommentEmails<Env, C extends EmailedComment, At = undefined>(
  bind: CommentEmailBindings<Env, C, At>,
) {
  const { mentions } = bind;

  /** Sends what these new comments send. Best-effort, off the response's path. */
  return async function emailComments(env: Env, posted: NewComments<C, At>): Promise<void> {
    const { authorId, authorName, authorFallbackName, agent, at } = posted;
    const { id, ownerId, name, teamId = null } = posted.item;
    if (!bind.enabled(env)) return;
    const mentionable = !!teamId && !agent;
    // The owner's own comment emails only whom it mentions, and only where the mentions go from here.
    if (authorId === ownerId && (!mentionable || mentions.from === 'request')) return;
    const comments = posted.comments();
    if (comments.length === 0) return;

    const emailOwner = async () => {
      if (authorId !== ownerId)
        await bind.emailOwner(env, { id, ownerId, name, teamId }, authorName, agent);
    };

    if (mentions.from === 'request') {
      const covered =
        mentionable &&
        comments.every((c) => c.mentions?.some((m) => m.userId === ownerId)) &&
        (await mentions.ownerTakesMentions(env, ownerId));
      return covered ? undefined : emailOwner();
    }

    const sendMentions = async (): Promise<readonly MentionEmailed[]> => {
      if (!teamId || !mentionable || !comments.some((c) => c.mentions?.length)) return [];
      const input = { authorId, authorFallbackName, comments, at };
      try {
        return await mentions.send(env, { ...input, item: { id, ownerId, name, teamId } });
      } catch (error) {
        // Nobody is known to have been reached, so the owner's own email goes.
        console.warn('[comment-email] mentions_failed', { error: String(error) });
        return [];
      }
    };

    // An owner no comment could be naming is told at once, not after the mentions.
    if (!comments.every((c) => c.mentions?.some((m) => mayBe(m, ownerId)))) {
      const sending = sendMentions();
      try {
        await emailOwner();
      } finally {
        await sending;
      }
      return;
    }
    const went = await sendMentions();
    const reached = new Set(went.flatMap((m) => (m.userId === ownerId ? [m.commentId] : [])));
    if (!comments.every((c) => reached.has(c.id))) await emailOwner();
  };
}

// Whether a mention may turn out to be this person: by account, or by a team membership that names no account.
const mayBe = (mention: CommentMention, personId: string): boolean =>
  mention.userId === personId || (!mention.userId && !!mention.memberId);

/** For the request that sends a comment's mention emails later: whether the owner was mentioned and their email did
 *  not go, so the new-comment email the comment's own path held back goes now. `emailed` holds recipients' ids. */
export function ownerMissedMention(
  ownerId: string,
  sent: {
    authorId: string;
    recipients: readonly { id: string; userId: string | null }[];
    emailed: readonly string[];
  },
): boolean {
  const owner = sent.recipients.find((p) => p.userId === ownerId);
  return !!owner && sent.authorId !== ownerId && !sent.emailed.includes(owner.id);
}
