// The comment endpoints (docs/specs/024-agents/agent-presence.md "Comments", blueprint "REST"): add, delete-own,
// reply, resolve and reopen on a tab, and the thread listing across a site. People and agents use the same
// endpoints, gated by participation; every write goes through the tab's revision (I8), retried once on a lost
// race, and reaches the room as an `el-delta` without author or token ids.

import { logRefusal } from '@liveworkspace/api-kit/refusal-log';
import { peopleForReader } from '@liveworkspace/api-kit/hidden-people';
import { agentCommentMarksOf } from '@liveworkspace/index-app';
import { AGENT_HEADERS } from '../changesets/front-door';
import {
  COMMENT_TEXT_MAX,
  isCommentListStatus,
  type SiteCommentThread,
  type SiteCommentsResponse,
} from '@livesites/api-schema';
import {
  COMMENT_MAX_TEXT,
  applyElementDelta,
  sanitizeMentions,
  type Comment,
  type Element,
  type ElementDelta,
} from '@livesites/design';
import {
  commentThreadOf,
  findCommentHost,
  removeComment,
  threadsOfTab,
  UNKNOWN_AUTHOR_COLOR,
  UNKNOWN_AUTHOR_NAME,
} from '../comments';
import { getSite, getTab, isTabRevStale, tabIdsWithComments, upsertTabAtRev } from '../db';
import { getParticipant } from '../accounts/profiles';
import { emailEnabled } from '../email/client';
import { notifyMentions, notifyNewComment } from '../email/notifications';
import { storeTab } from '../limits';
import { pushItemOf, pushNewComments } from '../accounts/push';
import {
  badRequest,
  forbidden,
  json,
  methodNotAllowed,
  noContent,
  notFound,
  payloadTooLarge,
} from '../responses';
import { relayElementDelta, relayRoomOps } from '../room-client';
import { newSectionThreadHost, sectionOfThreadId } from '@livesites/design/site';
import { kindLabel } from '@livesites/templates/site';
import type { TabDTO } from '../types';
import {
  deniedOnTab,
  deniedParticipate,
  gateParticipate,
  gateRead,
  grantOn,
  missingSite,
  readBody,
  requireOwner,
  type SiteRouteContext,
} from './context';

type ThreadVerb = 'reply' | 'resolve' | 'reopen';

type Doc = NonNullable<Awaited<ReturnType<typeof getSite>>>;
type CommentCaller = { doc: Doc; owner: string };
type Caller = CommentCaller;

// The caller and the site, when the caller may take part on the tab.
async function participant(
  ctx: SiteRouteContext,
  id: string,
  tabId: string,
): Promise<Caller | Response> {
  const owner = requireOwner(ctx);
  if (owner instanceof Response) return owner;
  const doc = await getSite(ctx.env, id);
  if (!doc) return missingSite(ctx, id);
  // Commenting is a Participant's (docs/specs/013-workspace/share-roles.md): a Viewer only looks.
  if (!(await gateParticipate(ctx, id, doc.ownerId, doc.teamId, tabId)))
    return deniedParticipate(ctx, doc, tabId);
  return { doc, owner };
}

// What a verb does to the tab it read: new elements and the delta the room hears, nothing to write, or a refusal.
// `host` is a section's thread host the change made (docs/specs/030-site/section-comments.md "Starting a thread"):
// the room hears it, without its thread, before the delta.
type Change = { elements: Element[]; elementId: string; delta: ElementDelta; host?: Element };
type Mutation = Change | 'unchanged' | Response;

// Reads the tab, applies `mutate` and writes at the revision read; a lost race re-reads and repeats once, then
// answers 409 `tab_busy` (PR22). The delta is relayed after the write lands.
async function writeTab(
  ctx: SiteRouteContext,
  id: string,
  tabId: string,
  mutate: (tab: TabDTO) => Mutation,
): Promise<{ tab: TabDTO; change: Change | null } | Response> {
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const tab = await getTab(ctx.env, id, tabId);
    if (!tab) return notFound();
    const change = mutate(tab);
    if (change instanceof Response) return change;
    if (change === 'unchanged') return { tab, change: null };
    try {
      const write = () =>
        upsertTabAtRev(
          ctx.env,
          id,
          { ...tab, elements: change.elements },
          tab.orderIndex,
          tab.rev,
          { by: ctx.resolveOwner(), stored: tab },
        );
      if (!(await storeTab(write))) return payloadTooLarge();
    } catch (err) {
      if (!isTabRevStale(err)) throw err;
      console.info('[comments] lost race', { siteId: id, tabId, attempt });
      continue;
    }
    ctx.waitUntil?.(relayChange(ctx, id, tabId, change));
    return { tab, change };
  }
  return json({ error: 'tab_busy', message: 'the tab kept changing; try again' }, { status: 409 });
}

// The room hears a written change: a host the change made first (bare, so a screen that started the same thread
// meanwhile keeps its own comment when the two merge), then the delta.
async function relayChange(
  ctx: SiteRouteContext,
  id: string,
  tabId: string,
  change: Change,
): Promise<void> {
  if (change.host) {
    const { commentThread: _thread, ...bare } = change.host as Element & {
      commentThread?: unknown;
    };
    const at = change.elements.findIndex((el) => el.id === change.host!.id);
    await relayRoomOps(
      ctx.env,
      id,
      [{ kind: 'el', tabId, op: { kind: 'add', element: bare, at } }],
      '[comments]',
    );
  }
  await relayElementDelta(ctx.env, id, tabId, change.elementId, change.delta);
}

// A new comment from the caller, its author fields server-stamped (and the token id, for an agent: PR23).
async function newComment(
  ctx: SiteRouteContext,
  owner: string,
  body: Record<string, unknown>,
): Promise<Comment | Response> {
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text) return badRequest('missing text');
  if (text.length > COMMENT_TEXT_MAX) return badRequest('text too long');
  const mentions = sanitizeMentions(body.mentions);
  const writer = await getParticipant(ctx.env, owner);
  return {
    id: crypto.randomUUID(),
    text,
    createdAt: Date.now(),
    authorName: writer?.name || UNKNOWN_AUTHOR_NAME,
    authorColor: writer?.color || UNKNOWN_AUTHOR_COLOR,
    authorId: owner,
    // An agent's comment (an API token: the MCP, the CLI, a script) says so: Generated by AI
    // (docs/specs/024-agents/agent-presence.md "Comments").
    ...(ctx.token
      ? {
          tokenId: ctx.token.id,
          ai: true as const,
          // Its assistant's name, and its ask when the body asks (inbox-reading.md "AI comments").
          ...agentCommentMarksOf(ctx.request, ctx.token, AGENT_HEADERS, body),
        }
      : {}),
    ...(mentions ? { mentions } : {}),
  };
}

// Which comment route a path of this many segments is; a thread verb names itself (its last segment).
const COMMENT_ROUTE_NAMES: Record<number, string> = { 4: 'list', 6: 'add', 7: 'own' };

// A section's thread host for `elementId` when the tab is a site's and holds that section, and has no such element
// yet (docs/specs/030-site/section-comments.md "Starting a thread"); null otherwise.
function newSectionHost(tab: TabDTO, elementId: string): Element | null {
  const sectionId = sectionOfThreadId(elementId);
  if (!sectionId || !tab.site) return null;
  return newSectionThreadHost(tab.site, sectionId, kindLabel);
}

// Appends `comment` to the thread of `elementId`, as the editor does (it unresolves a resolved thread). On a site
// tab, the first comment on a section makes its thread host.
function appended(tab: TabDTO, elementId: string, comment: Comment): Mutation {
  const stored = tab.elements.find((el) => el.id === elementId);
  const host = stored ? null : newSectionHost(tab, elementId);
  const target = stored ?? host;
  if (!target || target.type === 'arrow') return notFound();
  const { authorId: _a, tokenId: _t, ...publicComment } = comment;
  const next = applyElementDelta(target, { kind: 'comment-add', comment });
  // A thread at the cap takes no more (COMMENTS_MAX): said, never answered 201 for a comment nobody stored, nor
  // written, relayed or emailed about.
  if (next === target) return json({ error: 'thread_full' }, { status: 409 });
  if (host) {
    console.info('[comments] section thread started', { tabId: tab.id, elementId });
    return {
      elements: [...tab.elements, next],
      elementId,
      delta: { kind: 'comment-add', comment: publicComment },
      host,
    };
  }
  return {
    elements: tab.elements.map((el) => (el.id === elementId ? next : el)),
    elementId,
    delta: { kind: 'comment-add', comment: publicComment },
  };
}

// The emails a posted comment sends (add and reply alike): the owner's new-comment email, and on a team site one to each teammate it @-mentions
// (docs/specs/012-collaboration/comment-mentions.md), for a signed-in person's comment (never an API token's).
function afterCommentPosted(
  ctx: SiteRouteContext,
  caller: Caller,
  comment: Comment,
  at: { tabId: string; elements: readonly Element[] },
): void {
  const { doc, owner } = caller;
  if (!emailEnabled(ctx.env)) return;
  if (owner !== doc.ownerId)
    ctx.waitUntil?.(
      notifyNewComment(
        ctx.env,
        { id: doc.id, ownerId: doc.ownerId, name: doc.name, teamId: doc.teamId ?? null },
        comment.authorName,
        comment.ai === true,
      ),
    );
  if (doc.teamId && comment.mentions?.length && !ctx.token)
    ctx.waitUntil?.(
      notifyMentions(ctx.env, {
        site: { id: doc.id, name: doc.name, teamId: doc.teamId },
        authorId: owner,
        authorFallbackName: ctx.accountEmail,
        comments: [comment],
        at,
      }),
    );
}

// The phone notifications a comment posted on a tab sends (docs/specs/014-identity/phone-notifications.md), email or
// not: a signed-in person's, never an API token's.
function pushPosted(
  ctx: SiteRouteContext,
  caller: Caller,
  comment: Comment,
  tabId: string,
  written: { tab: TabDTO; change: Change | null },
): void {
  if (ctx.token || !written.change) return;
  ctx.waitUntil?.(
    pushNewComments(ctx.env, {
      site: pushItemOf(caller.doc),
      tabId,
      authorId: caller.owner,
      authorName: comment.authorName ?? null,
      next: written.change.elements,
      previous: written.tab.elements,
    }),
  );
}

async function addComment(ctx: SiteRouteContext, id: string, tabId: string): Promise<Response> {
  const caller = await participant(ctx, id, tabId);
  if (caller instanceof Response) return caller;
  const body = await readBody(ctx);
  if (body instanceof Response) return body;
  const elementId = typeof body.elementId === 'string' ? body.elementId : null;
  if (!elementId) return badRequest('missing elementId');
  const comment = await newComment(ctx, caller.owner, body);
  if (comment instanceof Response) return comment;
  const written = await writeTab(ctx, id, tabId, (tab) => appended(tab, elementId, comment));
  if (written instanceof Response) return written;
  afterCommentPosted(ctx, caller, comment, { tabId, elements: written.tab.elements });
  pushPosted(ctx, caller, comment, tabId, written);
  console.info('[comments] added', {
    siteId: id,
    tabId,
    agent: ctx.token !== null,
  });
  return json({ comment }, { status: 201 });
}

// Whether the caller may change `comment` (edit or delete it): their own, and for an API token only one an agent
// wrote, so an assistant never rewrites or removes a person's words, even its own person's (agent-presence.md "Edit
// and delete own").
function notOwned(ctx: SiteRouteContext, caller: Caller, comment: Comment): Response | null {
  if (comment.authorId !== caller.owner) return forbidden();
  if (ctx.token && !comment.ai)
    return json(
      {
        error: 'not_ai_comment',
        message: 'an agent edits and deletes only the comments it wrote (marked ai)',
      },
      { status: 403 },
    );
  return null;
}

// Edit-own: the caller's own comment's text, stamped `editedAt` and relayed as a `comment-edit` delta.
async function editOwn(
  ctx: SiteRouteContext,
  id: string,
  tabId: string,
  commentId: string,
): Promise<Response> {
  const caller = await participant(ctx, id, tabId);
  if (caller instanceof Response) return caller;
  const body = await readBody(ctx);
  if (body instanceof Response) return body;
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text) return badRequest('missing text');
  if (text.length > COMMENT_MAX_TEXT) return badRequest('text too long');
  const editedAt = Date.now();
  let edited: Comment | null = null;
  const written = await writeTab(ctx, id, tabId, (tab) => {
    const host = findCommentHost(tab.elements, commentId);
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
    const delta: ElementDelta = { kind: 'comment-edit', commentId, text, editedAt };
    return {
      elements: tab.elements.map((el) =>
        el.id === host.elementId ? applyElementDelta(el, delta) : el,
      ),
      elementId: host.elementId,
      delta,
    };
  });
  if (written instanceof Response) return written;
  console.info('[comments] edited', { siteId: id, tabId, agent: ctx.token !== null });
  return json({ comment: edited });
}

// Delete-own only: removing someone else's comment goes through the edit-gated tab save.
async function deleteOwn(
  ctx: SiteRouteContext,
  id: string,
  tabId: string,
  commentId: string,
): Promise<Response> {
  const caller = await participant(ctx, id, tabId);
  if (caller instanceof Response) return caller;
  const written = await writeTab(ctx, id, tabId, (tab) => {
    const host = findCommentHost(tab.elements, commentId);
    if (!host) return notFound();
    const refused = notOwned(ctx, caller, host.comment);
    if (refused) return refused;
    return {
      elements: removeComment(tab.elements, commentId),
      elementId: host.elementId,
      delta: { kind: 'comment-remove', commentId },
    };
  });
  if (written instanceof Response) return written;
  console.info('[comments] deleted', { siteId: id, tabId, agent: ctx.token !== null });
  return noContent();
}

async function threadVerb(
  ctx: SiteRouteContext,
  id: string,
  tabId: string,
  commentId: string,
  verb: ThreadVerb,
): Promise<Response> {
  const caller = await participant(ctx, id, tabId);
  if (caller instanceof Response) return caller;
  if (verb === 'reply') {
    const body = await readBody(ctx);
    if (body instanceof Response) return body;
    const comment = await newComment(ctx, caller.owner, body);
    if (comment instanceof Response) return comment;
    const written = await writeTab(ctx, id, tabId, (tab) => {
      const host = findCommentHost(tab.elements, commentId);
      return host ? appended(tab, host.elementId, comment) : notFound();
    });
    if (written instanceof Response) return written;
    afterCommentPosted(ctx, caller, comment, { tabId, elements: written.tab.elements });
    pushPosted(ctx, caller, comment, tabId, written);
    console.info('[comments] replied', { siteId: id, tabId, agent: ctx.token !== null });
    return json({ comment }, { status: 201 });
  }
  const resolved = verb === 'resolve';
  const written = await writeTab(ctx, id, tabId, (tab) => {
    const host = findCommentHost(tab.elements, commentId);
    if (!host) return notFound();
    const el = tab.elements.find((e) => e.id === host.elementId)!;
    const thread = commentThreadOf(el)!;
    // Resolving a resolved thread, or reopening an open one, writes and relays nothing (PR17).
    if (thread.resolved === resolved) return 'unchanged';
    const delta: ElementDelta = { kind: 'comment-resolve', resolved };
    return {
      elements: tab.elements.map((e) => (e.id === el.id ? applyElementDelta(e, delta) : e)),
      elementId: el.id,
      delta,
    };
  });
  if (written instanceof Response) return written;
  console.info(
    `[comments] ${written.change ? (resolved ? 'resolved' : 'reopened') : `${verb} unchanged`}`,
    {
      siteId: id,
      tabId,
      agent: ctx.token !== null,
    },
  );
  return noContent();
}

// GET /api/sites/:id/comments?status=: the threads across the site, one tab read at a time (PR21). A
// grant confined to one tab lists that tab only.
async function listThreads(ctx: SiteRouteContext, id: string): Promise<Response> {
  const status = ctx.url.searchParams.get('status') ?? 'open';
  if (!isCommentListStatus(status)) return json({ error: 'invalid_status' }, { status: 400 });
  const doc = await getSite(ctx.env, id);
  if (!doc) return missingSite(ctx, id);
  const whole = await gateRead(ctx, id, doc.ownerId, doc.teamId);
  const viewer = ctx.resolveOwner();
  const threads: SiteCommentThread[] = [];
  let readable = whole;
  let tabsRead = 0;
  for (const tabId of await tabIdsWithComments(ctx.env, id)) {
    if (!whole && !(await gateRead(ctx, id, doc.ownerId, doc.teamId, tabId))) continue;
    readable = true;
    // A tab whose body does not parse is left out of the list, not the whole list refused (E21).
    try {
      const tab = await getTab(ctx.env, id, tabId);
      if (tab) threads.push(...threadsOfTab(tab, status, viewer));
      tabsRead++;
    } catch (err) {
      console.warn('[comments] list skipped tab', { siteId: id, tabId, error: String(err) });
    }
  }
  // A grant confined to a tab with no comments yet still reads that tab: an empty list, as a whole-canvas reader
  // gets, rather than the refusal a caller with no grant at all gets.
  const scope = whole || readable ? null : (grantOn(ctx, id)?.tabScope ?? null);
  if (scope !== null && (await gateRead(ctx, id, doc.ownerId, doc.teamId, scope))) readable = true;
  if (!readable) return deniedOnTab(ctx, doc);
  console.info('[comments] listed', { siteId: id, status, tabsRead, threads: threads.length });
  // A Viewer reads who was mentioned by name, not by id (share-roles.md "Ids a Viewer sees").
  const body: SiteCommentsResponse = {
    threads: peopleForReader(threads, grantOn(ctx, id)?.role, viewer),
  };
  return json(body);
}

// The comment routes, or null for a path that is not theirs. Every refusal is logged here, once, with its code.
export async function handleCommentRoutes(ctx: SiteRouteContext): Promise<Response | null> {
  const res = await commentRoute(ctx);
  if (res && res.status >= 400)
    await logRefusal('[comments] refused', res, {
      siteId: ctx.segments[2],
      tabId: ctx.segments[4] ?? null,
      route: COMMENT_ROUTE_NAMES[ctx.segments.length] ?? ctx.segments[7] ?? 'comments',
      agent: ctx.token !== null,
    });
  return res;
}

async function commentRoute(ctx: SiteRouteContext): Promise<Response | null> {
  const { segments, request } = ctx;
  const id = segments[2]!;
  if (segments.length === 4 && segments[3] === 'comments')
    return request.method === 'GET' ? listThreads(ctx, id) : methodNotAllowed();
  if (segments[3] !== 'tabs' || segments[5] !== 'comments') return null;
  const tabId = segments[4]!;
  if (segments.length === 6 && request.method === 'POST') return addComment(ctx, id, tabId);
  if (segments.length === 7 && request.method === 'DELETE')
    return deleteOwn(ctx, id, tabId, segments[6]!);
  if (segments.length === 7 && request.method === 'PUT')
    return editOwn(ctx, id, tabId, segments[6]!);
  const verb: ThreadVerb | null =
    segments[7] === 'reply'
      ? 'reply'
      : segments[7] === 'resolve'
        ? 'resolve'
        : segments[7] === 'reopen'
          ? 'reopen'
          : null;
  if (segments.length === 8 && verb)
    return request.method === 'POST'
      ? threadVerb(ctx, id, tabId, segments[6]!, verb)
      : methodNotAllowed();
  return null;
}
