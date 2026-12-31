import type { CommentListStatus } from '@liveworkspace/api-schema/comment-threads';
import { MAX_COLOR_LEN, cutParticipantName } from '@liveworkspace/api-schema/participants';
import { isSafeColourValue } from '@liveworkspace/element-model/unsafe-colours';
import type { AgentCommentStamp } from '@liveworkspace/index-app';
import { sanitizeMentions, type CommentMention } from '@liveworkspace/model-core/comment-mentions';
import {
  cleanReactions,
  commentWithReactions,
  reactionSummary,
  type CommentReaction,
} from '@liveworkspace/model-core/comment-reactions';

// The comments an item's elements hold, as its api keeps them: whose words a save may change, whose ids a reader may
// see, and one tab's threads as the listing serves them (each product's docs/specs/012-collaboration and
// docs/specs/024-agents/agent-presence.md "Comments"). A product binds its element, where its threads sit and its views.

/** A comment as it is stored on an element. */
export type StoredComment = {
  id: string;
  text: string;
  createdAt: number;
  authorName: string;
  authorColor: string;
  authorId?: string;
  tokenId?: string;
  ai?: true;
  agent?: string;
  needsResponse?: true;
  editedAt?: number;
  mentions?: CommentMention[];
  roomCredited?: true;
  reactions?: CommentReaction[];
};

export type StoredThread = { comments: StoredComment[]; resolved: boolean };

/** A thread and where on its element it sits: `cell` for a sheet cell's, absent for the element's own. */
export type PlacedThread = { cell?: string; thread: StoredThread };

/** Who is saving: their profile, or only their id when none could be read. */
export type CommentWriter = {
  id: string;
  name: string | null;
  color: string | null;
  /** A participant record carries it; nothing here reads it. */
  createdAt?: number;
  agent?: AgentCommentStamp | null;
};

/** Where an element's threads sit. */
export type ThreadPlaces<El> = {
  threadsOf: (el: El) => PlacedThread[];
  /** The element with one thread set, or removed when `thread` is undefined. */
  withThread: (el: El, cell: string | undefined, thread: StoredThread | undefined) => El;
};

/** An element with one thread, its own (`commentThread`). */
export function ownThread<El extends object>(): ThreadPlaces<El> {
  return {
    threadsOf: (el) => {
      const thread = (el as { commentThread?: StoredThread }).commentThread;
      return thread ? [{ thread }] : [];
    },
    withThread: (el, _cell, thread) => {
      const { commentThread: _drop, ...rest } = el as El & { commentThread?: StoredThread };
      return (thread ? { ...rest, commentThread: thread } : rest) as El;
    },
  };
}

export type ItemCommentsBindings<El extends { id: string }, T extends { elements: El[] }> = {
  places: ThreadPlaces<El>;
  /**
   * Whether an empty name or colour on a writer's profile is kept as it is. When not, the comment keeps the name and
   * colour it was posted under, as it does in every product for a writer with no profile at all.
   */
  keepsEmptyProfile: boolean;
  /** Whether a new comment there is announced (emails, notices). */
  announces: (place: PlacedThread) => boolean;
  /** A tab's elements that can hold a thread, in its outline's order, with their refs and labels. */
  hostsOf: (tab: T) => { el: { id: string }; ref: string; label: string | null }[];
};

export const UNKNOWN_AUTHOR_NAME = 'Anonymous';
export const UNKNOWN_AUTHOR_COLOR = '#94a3b8';

// The name a new comment was posted under, for a writer with no profile to read, clamped as presence clamps it.
function claimedName(name: unknown): string {
  const trimmed = typeof name === 'string' ? cutParticipantName(name.trim()) : '';
  return trimmed || UNKNOWN_AUTHOR_NAME;
}

// Its colour, only when it is a safe one: it is painted into every peer's page.
function claimedColor(color: unknown): string {
  return typeof color === 'string' && color.length <= MAX_COLOR_LEN && isSafeColourValue(color)
    ? color
    : UNKNOWN_AUTHOR_COLOR;
}

export function createItemComments<El extends { id: string }, T extends { elements: El[] }>(
  bind: ItemCommentsBindings<El, T>,
) {
  const { threadsOf, withThread } = bind.places;

  // The element with each of its threads rewritten by `fn`; the same element when `fn` returns the same threads.
  function mapThreads(el: El, fn: (thread: StoredThread) => StoredThread): El {
    let next = el;
    for (const { cell, thread } of threadsOf(el)) {
      const mapped = fn(thread);
      if (mapped !== thread) next = withThread(next, cell, mapped);
    }
    return next;
  }

  // The marks a comment carries that only the comment routes stamp.
  function marksOf(c: StoredComment) {
    return {
      ...(c.ai ? { ai: true as const } : {}),
      ...(c.agent ? { agent: c.agent } : {}),
      ...(c.needsResponse ? { needsResponse: true as const } : {}),
      ...(c.editedAt ? { editedAt: c.editedAt } : {}),
    };
  }

  // A comment as a save sent it, without what no save may set: its mentions, its token id and its marks.
  function sentBody(c: StoredComment) {
    const {
      mentions: _sent,
      tokenId: _token,
      roomCredited: _credited,
      ai: _ai,
      agent: _agent,
      needsResponse: _needs,
      editedAt: _edited,
      ...body
    } = c;
    return body;
  }

  /**
   * A save's comments with every author field taken from the server's own record, never from the client. A comment is
   * matched by id to the tab before: a new one is the writer's, a stored one keeps its stored author. Otherwise a link
   * visitor could stamp somebody else's name and colour on a comment, or relabel one already there.
   *
   * A save can also carry SOMEBODY ELSE's new comment: it reached the saver live, and their save landed before the
   * author's own. `roomAuthors` credits it, with the name the room stamped it with when it was posted
   * (docs/specs/012-collaboration/collab-race-hardening.md). Its author id stays empty (every room op strips it) until
   * the author's own save claims it, below.
   */
  function rewriteCommentAuthors(
    nextElements: El[],
    prevElements: El[],
    writer: CommentWriter,
    roomAuthors: ReadonlyMap<string, { authorName: string; authorColor: string }> = new Map(),
  ): El[] {
    // Comment ids are uuids, so one map serves every element.
    const stored = new Map<string, StoredComment>();
    for (const { thread } of prevElements.flatMap(threadsOf)) {
      for (const c of thread.comments ?? []) stored.set(c.id, c);
    }
    const profileOr = (own: string | null, claimed: () => string) =>
      bind.keepsEmptyProfile ? (own ?? claimed()) : own || claimed();

    const rewritten = (c: StoredComment): StoredComment => {
      const prior = stored.get(c.id);
      if (prior) {
        // A stored comment locks its author fields, the id that delete-own checks among them, so no Editor can relabel
        // it or take it over. Its mentions lock too (comment-mentions.md): nobody retargets one after it was sent.
        //
        // The one opening: a comment stored WITHOUT an author id (credited from the room) is claimed by the save that
        // carries the writer's own id on it, which only the author's copy does. What that grants is delete-own over
        // REST, and an Editor can already delete any comment through this very save.
        const claimed = prior.authorId === undefined && c.authorId === writer.id;
        // The words and the time lock for anyone but the comment's author: an Editor may delete somebody else's
        // comment, never put words in their mouth. A claim takes the id only: the id on a saved copy is the saver's to
        // write, so any Editor could claim a room-credited comment, and its words stay as the room credited them. And
        // for good: a claimed comment stays room-credited, so the claimer's later saves lock its words too.
        const own =
          prior.authorId !== undefined && prior.authorId === writer.id && !prior.roomCredited;
        return {
          ...sentBody(c),
          ...(own ? {} : { text: prior.text, createdAt: prior.createdAt }),
          authorName: prior.authorName,
          authorColor: prior.authorColor,
          authorId: claimed ? writer.id : prior.authorId,
          // Only the server stamps a token id (agent-presence I7), and only the comment routes the marks.
          ...(prior.tokenId ? { tokenId: prior.tokenId } : {}),
          ...marksOf(prior),
          ...(prior.mentions ? { mentions: prior.mentions } : {}),
          ...(prior.roomCredited || claimed ? { roomCredited: true as const } : {}),
        };
      }
      // A new comment's mentions arrive from a client: cleaned, never trusted. A token id or a mark it sends is dropped,
      // so a person's save never marks a comment an agent's.
      const fresh = sentBody(c);
      const mentions = sanitizeMentions(c.mentions);
      const withMentions = mentions ? { mentions } : {};
      const posted = roomAuthors.get(c.id);
      if (posted && c.authorId !== writer.id) {
        const { authorId: _none, ...rest } = fresh;
        return {
          ...rest,
          authorName: posted.authorName,
          authorColor: posted.authorColor,
          roomCredited: true,
          ...withMentions,
        };
      }
      // The writer's own new comment. A writer whose profile could not be read keeps the name and colour it was posted
      // under, clamped and checked, rather than being stored nameless. The id is still the server's.
      return {
        ...fresh,
        authorName: profileOr(writer.name, () => claimedName(fresh.authorName)),
        authorColor: profileOr(writer.color, () => claimedColor(fresh.authorColor)),
        authorId: writer.id,
        ...withMentions,
        // An agent's changeset stamps its new comments as a comment route does (inbox-reading.md "AI comments").
        ...(writer.agent ?? {}),
      };
    };

    return nextElements.map((el) =>
      mapThreads(el, (thread) => {
        if (!thread.comments?.length) return thread;
        // Reactions (comment-reactions.md) are public and an Editor's save may carry anyone's (they reached it live), so
        // they pass, cleaned: a malformed one never reaches the store or a peer.
        const comments = thread.comments.map((c) => {
          const next = rewritten(c);
          return commentWithReactions(next, cleanReactions(next.reactions));
        });
        return { ...thread, comments };
      }),
    );
  }

  // The thread holding a comment, and where it sits.
  const holding = (el: El, commentId: string) =>
    threadsOf(el).find(({ thread }) => thread.comments?.some((c) => c.id === commentId));

  /** The elements with one comment gone, and its thread with it when it was the last, so the element's badge clears.
   * Unchanged when no thread holds it. */
  function removeComment(elements: El[], commentId: string): El[] {
    return elements.map((el) => {
      const holder = holding(el, commentId);
      if (!holder) return el;
      const comments = holder.thread.comments.filter((c) => c.id !== commentId);
      return withThread(
        el,
        holder.cell,
        comments.length ? { ...holder.thread, comments } : undefined,
      );
    });
  }

  /** The comment, the element whose thread holds it, and the cell when it is a cell's. */
  function findCommentHost(
    elements: El[],
    commentId: string,
  ): { comment: StoredComment; elementId: string; cell?: string } | null {
    for (const el of elements) {
      const holder = holding(el, commentId);
      if (!holder) continue;
      return {
        comment: holder.thread.comments.find((c) => c.id === commentId)!,
        elementId: el.id,
        ...(holder.cell !== undefined ? { cell: holder.cell } : {}),
      };
    }
    return null;
  }

  /**
   * The elements with the author id blanked on every comment `viewerId` did NOT write, before a tab is served to
   * anyone but its owner. The id is the account or guest id of whoever posted it, and showing other people's would
   * reopen the observe-then-claim hole `redactOwner` closes for the owner's. A visitor still sees their own, so the
   * client can offer to delete their own comments.
   */
  function redactCommentAuthorIds(elements: El[], viewerId: string | null): El[] {
    return elements.map((el) =>
      mapThreads(el, (thread) => {
        if (!thread.comments?.length) return thread;
        const comments = thread.comments.map((c) =>
          c.authorId && c.authorId === viewerId
            ? c
            : { ...c, authorId: undefined, tokenId: undefined },
        );
        return { ...thread, comments };
      }),
    );
  }

  /** A stored tab's elements as `readerId` is handed them: whole for the item's owner, redacted for anyone else. A save
   * answers through it as a read does, since its answer is the stored tab. */
  function elementsForReader(elements: El[], readerId: string | null, ownerId: string): El[] {
    return readerId === ownerId ? elements : redactCommentAuthorIds(elements, readerId);
  }

  /** A stored tab's data (JSON) redacted the same way, so a copy made by anyone but the owner carries no one else's
   * ids. Data with no author id at all is returned as it is, without a parse. */
  function redactTabDataAuthors(data: string, viewerId: string): string {
    if (!data.includes('"authorId"') && !data.includes('"tokenId"')) return data;
    try {
      const parsed = JSON.parse(data) as { elements?: unknown };
      if (!Array.isArray(parsed.elements)) return data;
      return JSON.stringify({
        ...parsed,
        elements: redactCommentAuthorIds(parsed.elements as El[], viewerId),
      });
    } catch {
      return data;
    }
  }

  /** The comments a save adds that `authorId` wrote, in order: what its new-comment and mention emails are about. Pass
   * the elements after `rewriteCommentAuthors`, whose author ids the server set. */
  function newCommentsBy(
    nextElements: El[],
    prevElements: El[],
    authorId: string,
  ): StoredComment[] {
    const seen = new Set<string>();
    for (const { thread } of prevElements.flatMap(threadsOf)) {
      for (const c of thread.comments ?? []) seen.add(c.id);
    }
    return nextElements
      .flatMap(threadsOf)
      .filter(bind.announces)
      .flatMap(({ thread }) => thread.comments ?? [])
      .filter((c) => !seen.has(c.id) && c.authorId === authorId);
  }

  /**
   * One tab's threads as the item's listing serves them (agent-presence blueprint "REST"): in the outline's order,
   * with each element's ref and label, author ids redacted for everyone but their author, and filtered by status. A
   * thread on a hidden layer is left out, as the views leave its element out. `placeOf` adds what the product says of
   * where a thread sits.
   */
  function threadsOfTab<Place extends object>(
    tab: T & { id: string; name: string },
    status: CommentListStatus,
    viewerId: string | null,
    placeOf: (el: El, cell: string | undefined) => Place,
  ) {
    const elements = redactCommentAuthorIds(tab.elements, viewerId);
    const byId = new Map(elements.map((el) => [el.id, el]));
    return bind.hostsOf({ ...tab, elements }).flatMap(({ el, ref, label }) => {
      const host = byId.get(el.id)!;
      return threadsOf(host).flatMap(({ cell, thread }) => {
        if (thread.comments.length === 0) return [];
        if (status !== 'all' && thread.resolved !== (status === 'resolved')) return [];
        return [
          {
            tabId: tab.id,
            tabName: tab.name,
            elementId: el.id,
            ref,
            label,
            ...placeOf(host, cell),
            resolved: thread.resolved,
            comments: thread.comments.map((c) => ({
              id: c.id,
              text: c.text,
              createdAt: c.createdAt,
              authorName: c.authorName,
              authorColor: c.authorColor,
              ...(c.mentions ? { mentions: c.mentions } : {}),
              ...(c.reactions?.length ? { reactions: reactionSummary(c.reactions) } : {}),
              ...(c.authorId ? { authorId: c.authorId } : {}),
              ...(c.tokenId ? { tokenId: c.tokenId } : {}),
              ...marksOf(c),
            })),
          },
        ];
      });
    });
  }

  return {
    rewriteCommentAuthors,
    removeComment,
    findCommentHost,
    redactCommentAuthorIds,
    elementsForReader,
    redactTabDataAuthors,
    newCommentsBy,
    threadsOfTab,
  };
}
