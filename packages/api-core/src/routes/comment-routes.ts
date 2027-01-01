// The comment endpoints (each product's docs/specs/024-agents/agent-presence.md "Comments", blueprint "REST"): add,
// edit-own, delete-own, reply, resolve, reopen and react on a tab. People and agents use the same endpoints, gated by
// participation; every write goes through the tab's revision (I8), retried once on a lost race, and reaches the room as
// an `el-delta` without author or token ids. A product binds its gates, its store, where its threads sit, who it tells,
// and which of edit and react it takes.

import { collabKeyFor, reactionPersonFor } from '@liveworkspace/api-kit/collab-key';
import { COMMENT_TEXT_MAX } from '@liveworkspace/api-schema/comment-threads';
import { COMMENT_MAX_TEXT } from '@liveworkspace/element-model/comment-thread';
import { agentCommentMarksOf } from '@liveworkspace/index-app';
import { sanitizeMentions } from '@liveworkspace/model-core/comment-mentions';
import { isReactionId, type CommentReactionId } from '@liveworkspace/model-core/comment-reactions';
import { cutText } from '@liveworkspace/model-core/text-cut';
import { commentAuthor, type StoredComment } from '../comments';
import {
  createCommentList,
  loggedCommentRoutes,
  type CommentContext,
  type CommentedItem,
  type CommentListBindings,
} from './comment-list';

type Body = Record<string, unknown>;
type Writer = { name: string; color: string } | null;
type El = { id: string; type: string };

/** What a comment verb changes of an element. `Place` says where on it the thread sits, past its own. */
export type CommentDelta<Place> =
  | ({ kind: 'comment-add'; comment: StoredComment } & Partial<Place>)
  | ({ kind: 'comment-resolve'; resolved: boolean } & Partial<Place>)
  | { kind: 'comment-remove'; commentId: string };
/** The deltas of the verbs only some products take: a product's `Extra` names those its elements know. */
export type CommentEdit = {
  kind: 'comment-edit';
  commentId: string;
  text: string;
  editedAt: number;
};
export type CommentReact = {
  kind: 'comment-react';
  commentId: string;
  emoji: CommentReactionId;
  by: string;
  name: string;
  person: string;
  on: boolean;
};

/** What a verb does to the tab it read: new elements and the delta the room hears. `host` is an element the change made
 *  to hold the thread. */
export type TabChange<E, D> = { elements: E[]; elementId: string; delta: D; host?: E };
type Mutation<E, D> = TabChange<E, D> | 'unchanged' | Response;
type Written<T, E, D> = { tab: T; change: TabChange<E, D> | null };

export type Commenter<Item> = { doc: Item; owner: string };

type Answers = {
  noContent: () => Response;
  notFound: () => Response;
  forbidden: () => Response;
  badRequest: (message: string) => Response;
  methodNotAllowed: () => Response;
  payloadTooLarge: () => Response;
};

export type CommentRouteBindings<
  Env,
  C extends CommentContext<Env>,
  Item extends CommentedItem,
  E extends El,
  T extends { id: string; rev: number; elements: E[]; orderIndex: number },
  Place extends object,
  At,
  Extra extends CommentEdit | CommentReact,
> = CommentListBindings<Env, C, Item, T> & {
  answers: Answers;
  /** How the refusal log names a path with a comment's id and no verb. */
  ownVerb: 'own' | 'delete';
  agentHeaders: Parameters<typeof agentCommentMarksOf>[2];
  requireOwner: (ctx: C) => string | Response;
  readBody: (ctx: C) => Promise<Body | Response>;
  gateParticipate: (ctx: C, item: Item, tabId: string) => Promise<boolean>;
  deniedParticipate: (ctx: C, item: Item, tabId: string) => Promise<Response>;
  getParticipant: (env: Env, id: string) => Promise<Writer>;
  /** Writes `next` over the tab as read, at the revision read. */
  writeOver: (ctx: C, id: string, next: T, stored: T) => Promise<unknown>;
  isTabRevStale: (err: unknown) => boolean;
  /** Runs a tab write; false when the tab is over the cap. */
  storeTab: (write: () => Promise<unknown>) => Promise<boolean>;
  applyElementDelta: (el: E, delta: CommentDelta<Place> | Extra) => E;
  findCommentHost: (
    elements: E[],
    commentId: string,
  ) => { comment: StoredComment; elementId: string; cell?: string } | null;
  removeComment: (elements: E[], commentId: string) => E[];

  /** Whether a person with no profile name (a guest, say) is credited by the name they send: the one on their cursor. */
  takesSentName: boolean;
  /** The product's own fields of a new comment, read before the profile is, or their refusal; null for none. */
  readCommentFields: ((body: Body) => object | Response) | null;
  /** Where a new comment goes on its element, or the refusal; null for a product whose threads are all an element's own. */
  places: {
    read: (body: Body) => Place | Response;
    /** Where the thread holding a comment sits. */
    ofHost: (host: { cell?: string }) => Partial<Place>;
    /** Why a reply may not go there, or null. */
    refusesReply: (place: Partial<Place>) => Response | null;
    /** Why this element takes no thread there, or null. */
    refuses: (target: E, place: Partial<Place>) => Response | null;
    /** What the log of an add says of where it went. */
    logged: (place: Partial<Place>) => object;
  } | null;
  threadAt: (el: E, place: Partial<Place>) => { resolved: boolean } | undefined;
  /** The error a full element answers. */
  fullError: 'thread_full' | 'too_many_threads';
  /** Makes the element a first comment starts its thread on, and tells the room of it; null for a product whose
   *  threads sit on elements that exist. */
  hosts: {
    make: (tab: T, elementId: string) => E | null;
    relay: (env: Env, id: string, tabId: string, host: E, elements: E[]) => Promise<unknown>;
  } | null;
  relayElementDelta: (
    env: Env,
    id: string,
    tabId: string,
    elementId: string,
    delta: CommentDelta<Place> | Extra,
  ) => Promise<unknown>;

  emailEnabled: (env: Env) => boolean;
  /** Emails the item's owner of a comment somebody else posted. */
  emailOwner: (env: Env, item: Item, comment: StoredComment) => Promise<unknown>;
  /** Emails the teammates a comment on a team item @-mentions; null for a product that sends them elsewhere. */
  emailMentioned:
    | ((
        ctx: C,
        item: Item & { teamId: string },
        authorId: string,
        comment: StoredComment,
        at: At,
      ) => Promise<unknown>)
    | null;
  /** What `emailMentioned` is told of where a tab's comment is. */
  mentionedAt: (tabId: string, tab: T) => At;
  push: (
    env: Env,
    item: Item,
    posted: {
      tabId: string;
      authorId: string;
      authorName: string;
      next: E[];
      previous: E[];
    },
  ) => Promise<unknown>;

  /** Whether a comment's author may change its words. */
  edits: CommentEdit extends Extra ? true : false;
  /** Whether a path with a verb after a comment's id reacts to it; null for a product whose comments take no reaction.
   *  The product compares the verb itself, so its drift test (`testing/dispatch-probe`) reads the route as its own. */
  isReact: CommentReact extends Extra ? (ctx: C) => boolean : null;
  /** What a token is told of a comment no agent wrote. */
  notAiMessage: string;
};

export function createCommentRoutes<
  Env,
  C extends CommentContext<Env>,
  Item extends CommentedItem,
  E extends El,
  T extends { id: string; rev: number; elements: E[]; orderIndex: number },
  Place extends object,
  At,
  Extra extends CommentEdit | CommentReact,
>(bind: CommentRouteBindings<Env, C, Item, E, T, Place, At, Extra>) {
  type Delta = CommentDelta<Place> | Extra;
  const { idKey, json, places } = bind;
  const { noContent, notFound, forbidden, badRequest, methodNotAllowed } = bind.answers;

  // The caller and the item, when the caller may take part on the tab.
  async function participant(
    ctx: C,
    id: string,
    tabId: string,
  ): Promise<Commenter<Item> | Response> {
    const owner = bind.requireOwner(ctx);
    if (owner instanceof Response) return owner;
    const doc = await bind.getItem(ctx.env, id);
    if (!doc) return bind.missingItem(ctx, id);
    // Commenting is a Participant's (docs/specs/013-workspace/share-roles.md): a Viewer only looks.
    if (!(await bind.gateParticipate(ctx, doc, tabId)))
      return bind.deniedParticipate(ctx, doc, tabId);
    return { doc, owner };
  }

  /** Reads the tab, applies `mutate` and writes at the revision read; a lost race re-reads and repeats once, then
   *  answers 409 `tab_busy` (PR22). The delta is relayed after the write lands. */
  async function writeTab<D extends Delta | { kind: string }>(
    ctx: C,
    id: string,
    tabId: string,
    mutate: (tab: T) => Mutation<E, D>,
  ): Promise<Written<T, E, D> | Response> {
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      const tab = await bind.getTab(ctx.env, id, tabId);
      if (!tab) return notFound();
      const change = mutate(tab);
      if (change instanceof Response) return change;
      if (change === 'unchanged') return { tab, change: null };
      try {
        const next = { ...tab, elements: change.elements };
        const write = () => bind.writeOver(ctx, id, next, tab);
        if (!(await bind.storeTab(write))) return bind.answers.payloadTooLarge();
      } catch (err) {
        if (!bind.isTabRevStale(err)) throw err;
        console.info('[comments] lost race', { [idKey]: id, tabId, attempt });
        continue;
      }
      ctx.waitUntil?.(relayChange(ctx.env, id, tabId, change));
      return { tab, change };
    }
    return json(
      { error: 'tab_busy', message: 'the tab kept changing; try again' },
      { status: 409 },
    );
  }

  // The room hears a host the change made first, then the delta.
  async function relayChange<D>(
    env: Env,
    id: string,
    tabId: string,
    change: TabChange<E, D>,
  ): Promise<void> {
    if (bind.hosts && change.host)
      await bind.hosts.relay(env, id, tabId, change.host, change.elements);
    await bind.relayElementDelta(env, id, tabId, change.elementId, change.delta as Delta);
  }

  /** A new comment from the caller, its author fields server-stamped (and the token id, for an agent: PR23). */
  async function newComment(ctx: C, owner: string, body: Body): Promise<StoredComment | Response> {
    const text = textOf(body);
    if (!text) return badRequest('missing text');
    if (text.length > COMMENT_TEXT_MAX) return badRequest('text too long');
    const mentions = sanitizeMentions(body.mentions);
    const fields = bind.readCommentFields?.(body);
    if (fields instanceof Response) return fields;
    const writer = await bind.getParticipant(ctx.env, owner);
    return {
      id: crypto.randomUUID(),
      text,
      createdAt: Date.now(),
      ...commentAuthor(writer, bind.takesSentName ? { name: sentName(ctx, body) } : undefined),
      authorId: owner,
      // An agent's comment (an API token: the MCP, the CLI, a script) says so: Generated by AI
      // (docs/specs/024-agents/agent-presence.md "Comments").
      ...(ctx.token
        ? {
            tokenId: ctx.token.id,
            ai: true as const,
            // Its assistant's name, and its ask when the body asks (inbox-reading.md "AI comments").
            ...agentCommentMarksOf(ctx.request, ctx.token, bind.agentHeaders, body),
          }
        : {}),
      ...(mentions ? { mentions } : {}),
      ...fields,
    };
  }

  // Appends `comment` to the thread of `elementId` (or to the one at its `place`), as the editor does (it unresolves a
  // resolved thread).
  function appended(
    tab: T,
    elementId: string,
    comment: StoredComment,
    place: Partial<Place>,
  ): Mutation<E, Delta> {
    const stored = tab.elements.find((el) => el.id === elementId);
    const host = stored ? null : (bind.hosts?.make(tab, elementId) ?? null);
    const target = stored ?? host;
    if (!target || target.type === 'arrow') return notFound();
    const refused = places?.refuses(target, place);
    if (refused) return refused;
    const { authorId: _a, tokenId: _t, ...publicComment } = comment;
    const next = bind.applyElementDelta(target, { kind: 'comment-add', comment, ...place });
    // A thread at the cap takes no more: said, never answered 201 for a comment nobody stored, nor written, relayed or
    // emailed about.
    if (next === target) return json({ error: bind.fullError }, { status: 409 });
    const delta: Delta = { kind: 'comment-add', comment: publicComment, ...place };
    if (host) {
      console.info('[comments] section thread started', { tabId: tab.id, elementId });
      return { elements: [...tab.elements, next], elementId, delta, host };
    }
    return { elements: withElement(tab.elements, next), elementId, delta };
  }

  /** The emails a posted comment sends (add and reply alike): the owner's new-comment email, and on a team item one to
   *  each teammate it @-mentions (docs/specs/012-collaboration/comment-mentions.md), for a signed-in person's comment
   *  (never an API token's). */
  function afterCommentPosted(
    ctx: C,
    caller: Commenter<Item>,
    comment: StoredComment,
    at: At,
  ): void {
    const { doc, owner } = caller;
    if (!bind.emailEnabled(ctx.env)) return;
    if (owner !== doc.ownerId) ctx.waitUntil?.(bind.emailOwner(ctx.env, doc, comment));
    if (bind.emailMentioned && doc.teamId && comment.mentions?.length && !ctx.token)
      ctx.waitUntil?.(bind.emailMentioned(ctx, { ...doc, teamId: doc.teamId }, owner, comment, at));
  }

  // Who a comment that landed on a tab is told to: by email, and by a phone notification
  // (docs/specs/014-identity/phone-notifications.md), which is a signed-in person's, never an API token's.
  function tell(
    ctx: C,
    caller: Commenter<Item>,
    comment: StoredComment,
    tabId: string,
    { tab, change }: Written<T, E, Delta>,
  ): void {
    afterCommentPosted(ctx, caller, comment, bind.mentionedAt(tabId, tab));
    if (ctx.token) return;
    ctx.waitUntil?.(
      bind.push(ctx.env, caller.doc, {
        tabId,
        authorId: caller.owner,
        authorName: comment.authorName,
        next: change!.elements,
        previous: tab.elements,
      }),
    );
  }

  async function addComment(ctx: C, id: string, tabId: string): Promise<Response> {
    const caller = await participant(ctx, id, tabId);
    if (caller instanceof Response) return caller;
    const body = await bind.readBody(ctx);
    if (body instanceof Response) return body;
    const elementId = typeof body.elementId === 'string' ? body.elementId : null;
    if (!elementId) return badRequest('missing elementId');
    const place = places ? places.read(body) : {};
    if (place instanceof Response) return place;
    const comment = await newComment(ctx, caller.owner, body);
    if (comment instanceof Response) return comment;
    const written = await writeTab(ctx, id, tabId, (tab) =>
      appended(tab, elementId, comment, place),
    );
    if (written instanceof Response) return written;
    tell(ctx, caller, comment, tabId, written);
    console.info('[comments] added', {
      [idKey]: id,
      tabId,
      agent: ctx.token !== null,
      ...places?.logged(place),
    });
    return json({ comment }, { status: 201 });
  }

  // Whether the caller may change `comment` (edit or delete it): their own, and for an API token only one an agent
  // wrote, so an assistant never rewrites or removes a person's words, even its own person's (agent-presence.md "Edit
  // and delete own").
  function notOwned(ctx: C, caller: Commenter<Item>, comment: StoredComment): Response | null {
    if (comment.authorId !== caller.owner) return forbidden();
    if (ctx.token && !comment.ai)
      return json({ error: 'not_ai_comment', message: bind.notAiMessage }, { status: 403 });
    return null;
  }

  // Edit-own: the caller's own comment's text, stamped `editedAt` and relayed as a `comment-edit` delta.
  async function editOwn(ctx: C, id: string, tabId: string, commentId: string): Promise<Response> {
    const caller = await participant(ctx, id, tabId);
    if (caller instanceof Response) return caller;
    const body = await bind.readBody(ctx);
    if (body instanceof Response) return body;
    const text = textOf(body);
    if (!text) return badRequest('missing text');
    if (text.length > COMMENT_MAX_TEXT) return badRequest('text too long');
    const editedAt = Date.now();
    let edited: StoredComment | null = null;
    const written = await writeTab<Delta>(ctx, id, tabId, (tab) => {
      const host = bind.findCommentHost(tab.elements, commentId);
      if (!host) return notFound();
      const refused = notOwned(ctx, caller, host.comment);
      if (refused) return refused;
      // A comment credited from the room was claimed by a save, which proves nothing: its words stay as posted
      // (docs/specs/012-collaboration/collab-race-hardening.md). Deleting it is still the claimer's.
      if (host.comment.roomCredited)
        return json(
          { error: 'room_credited', message: 'a comment credited from the room keeps its words' },
          { status: 403 },
        );
      // The same words again write and relay nothing, and answer the comment as it is.
      if (host.comment.text === text) {
        edited = host.comment;
        return 'unchanged';
      }
      edited = { ...host.comment, text, editedAt };
      const delta: CommentEdit = { kind: 'comment-edit', commentId, text, editedAt };
      return changed(tab, host.elementId, delta as Extra);
    });
    if (written instanceof Response) return written;
    console.info('[comments] edited', { [idKey]: id, tabId, agent: ctx.token !== null });
    return json({ comment: edited });
  }

  // Delete-own only: removing someone else's comment goes through the edit-gated tab save.
  async function deleteOwn(
    ctx: C,
    id: string,
    tabId: string,
    commentId: string,
  ): Promise<Response> {
    const caller = await participant(ctx, id, tabId);
    if (caller instanceof Response) return caller;
    const written = await writeTab<Delta>(ctx, id, tabId, (tab) => {
      const host = bind.findCommentHost(tab.elements, commentId);
      if (!host) return notFound();
      const refused = notOwned(ctx, caller, host.comment);
      if (refused) return refused;
      return {
        elements: bind.removeComment(tab.elements, commentId),
        elementId: host.elementId,
        delta: { kind: 'comment-remove', commentId },
      };
    });
    if (written instanceof Response) return written;
    console.info('[comments] deleted', { [idKey]: id, tabId, agent: ctx.token !== null });
    return noContent();
  }

  async function reply(ctx: C, id: string, tabId: string, commentId: string): Promise<Response> {
    const caller = await participant(ctx, id, tabId);
    if (caller instanceof Response) return caller;
    const body = await bind.readBody(ctx);
    if (body instanceof Response) return body;
    const comment = await newComment(ctx, caller.owner, body);
    if (comment instanceof Response) return comment;
    const written = await writeTab<Delta>(ctx, id, tabId, (tab) => {
      const host = bind.findCommentHost(tab.elements, commentId);
      if (!host) return notFound();
      const place = places ? places.ofHost(host) : {};
      return places?.refusesReply(place) ?? appended(tab, host.elementId, comment, place);
    });
    if (written instanceof Response) return written;
    tell(ctx, caller, comment, tabId, written);
    console.info('[comments] replied', { [idKey]: id, tabId, agent: ctx.token !== null });
    return json({ comment }, { status: 201 });
  }

  async function setResolved(
    ctx: C,
    id: string,
    tabId: string,
    commentId: string,
    verb: 'resolve' | 'reopen',
  ): Promise<Response> {
    const caller = await participant(ctx, id, tabId);
    if (caller instanceof Response) return caller;
    const resolved = verb === 'resolve';
    const written = await writeTab<Delta>(ctx, id, tabId, (tab) => {
      const host = bind.findCommentHost(tab.elements, commentId);
      if (!host) return notFound();
      const place = places ? places.ofHost(host) : {};
      const thread = bind.threadAt(
        tab.elements.find((e) => e.id === host.elementId)!,
        place,
      )!;
      // Resolving a resolved thread, or reopening an open one, writes and relays nothing (PR17).
      if (thread.resolved === resolved) return 'unchanged';
      return changed(tab, host.elementId, { kind: 'comment-resolve', resolved, ...place });
    });
    if (written instanceof Response) return written;
    console.info(
      `[comments] ${written.change ? (resolved ? 'resolved' : 'reopened') : `${verb} unchanged`}`,
      { [idKey]: id, tabId, agent: ctx.token !== null },
    );
    return noContent();
  }

  // POST .../comments/:commentId/react { emoji, on }: a Participant's reaction on a comment
  // (docs/specs/012-collaboration/comment-reactions.md "How it is stored and travels"). The room relays element deltas
  // from an Editor only, so a session that may comment but not edit reacts here, as it comments. The name is the
  // caller's profile's; `by` is their collab key, derived from who they are (docs/specs/013-workspace/share-roles.md
  // "The collab key"), never a `key` the body names (an older editor still sends one, unread). People react,
  // agents only read: a token is refused.
  async function reactTo(ctx: C, id: string, tabId: string, commentId: string): Promise<Response> {
    const caller = await participant(ctx, id, tabId);
    if (caller instanceof Response) return caller;
    if (ctx.token) return forbidden();
    const body = await bind.readBody(ctx);
    if (body instanceof Response) return body;
    const { emoji, on } = body;
    if (!isReactionId(emoji)) return badRequest('unknown emoji');
    if (typeof on !== 'boolean') return badRequest('missing on');
    const writer = await bind.getParticipant(ctx.env, caller.owner);
    const react: CommentReact = {
      kind: 'comment-react',
      commentId,
      emoji,
      by: await collabKeyFor(caller.owner),
      name: commentAuthor(writer).authorName,
      // The reactor's hashed person id, so a closed account's reactions can be found and anonymised.
      person: await reactionPersonFor(caller.owner),
      on,
    };
    const delta = react as Extra;
    const written = await writeTab<Delta>(ctx, id, tabId, (tab) => {
      const host = bind.findCommentHost(tab.elements, commentId);
      if (!host) return notFound();
      const el = tab.elements.find((e) => e.id === host.elementId)!;
      // A resolved thread keeps its chips but takes no new reaction until it is reopened (comment-reactions.md
      // "Reacting"); taking one's own away still works.
      if (on && bind.threadAt(el, {})?.resolved === true)
        return json({ error: 'thread_resolved' }, { status: 409 });
      const next = bind.applyElementDelta(el, delta);
      if (next === el) return 'unchanged';
      return { elements: withElement(tab.elements, next), elementId: el.id, delta };
    });
    if (written instanceof Response) return written;
    console.info(
      `[comments] ${written.change ? (on ? 'reacted' : 'unreacted') : 'react unchanged'}`,
      { [idKey]: id, tabId },
    );
    return noContent();
  }

  const changed = (tab: T, elementId: string, delta: Delta): TabChange<E, Delta> => ({
    elements: tab.elements.map((el) =>
      el.id === elementId ? bind.applyElementDelta(el, delta) : el,
    ),
    elementId,
    delta,
  });

  const listThreads = createCommentList(bind);

  async function commentRoute(ctx: C): Promise<Response | null> {
    const { segments, request } = ctx;
    const id = segments[2]!;
    if (segments.length === 4 && segments[3] === 'comments')
      return request.method === 'GET' ? listThreads(ctx, id) : methodNotAllowed();
    if (segments[3] !== 'tabs' || segments[5] !== 'comments') return null;
    const tabId = segments[4]!;
    if (segments.length === 6 && request.method === 'POST') return addComment(ctx, id, tabId);
    const commentId = segments[6]!;
    if (segments.length === 7 && request.method === 'DELETE')
      return deleteOwn(ctx, id, tabId, commentId);
    if (segments.length === 7 && request.method === 'PUT' && bind.edits)
      return editOwn(ctx, id, tabId, commentId);
    if (segments.length !== 8) return null;
    const post = request.method === 'POST';
    if (bind.isReact?.(ctx)) return post ? reactTo(ctx, id, tabId, commentId) : methodNotAllowed();
    if (segments[7] === 'reply')
      return post ? reply(ctx, id, tabId, commentId) : methodNotAllowed();
    if (segments[7] === 'resolve')
      return post ? setResolved(ctx, id, tabId, commentId, 'resolve') : methodNotAllowed();
    if (segments[7] === 'reopen')
      return post ? setResolved(ctx, id, tabId, commentId, 'reopen') : methodNotAllowed();
    return null;
  }

  return {
    handleCommentRoutes: loggedCommentRoutes<C>(bind, commentRoute),
    writeTab,
    newComment,
    afterCommentPosted,
  };
}

// The longest display name a comment takes from the caller (a presence name's bound).
const SENT_NAME_MAX = 80;

// The name on the caller's cursor: display identity, as presence's is, and the name the room would stamp on the same
// comment from an Editor. An agent's is its token's, never one it sends.
const sentName = ({ token }: { token?: object | null }, { name }: Body): string =>
  !token && typeof name === 'string' ? cutText(name.trim(), SENT_NAME_MAX) : '';

const textOf = (body: Body): string => (typeof body.text === 'string' ? body.text.trim() : '');

const withElement = <E extends El>(elements: E[], next: E): E[] =>
  elements.map((el) => (el.id === next.id ? next : el));
