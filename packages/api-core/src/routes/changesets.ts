// Agent changesets over REST (each product's docs/specs/024-agents/agent-changesets.md; blueprint "Interfaces and
// contracts"):
//   POST /api/<items>/<id>/tabs/<tabId>/changesets          submit (`?dryRun=1` plans only)
//   GET  /api/<items>/<id>/changesets[?tab=&limit=]         the history, newest first
//   GET  /api/<items>/<id>/changesets/<changesetId>         one, with its result lines
//   POST /api/<items>/<id>/changesets/<changesetId>/revert  its inverse, as a new changeset
//
// Each api's `routes/changesets.ts` binds this once. Who may write, read and revert, what a refusal answers, what a
// token's write meets first and what a submit carries are its bindings, with no default.

import { agentPresenceStamps } from '@liveworkspace/api-kit/agent-presence-stamps';
import { personTagFor } from '@liveworkspace/api-kit/person-tag';
import type { AccessLevel } from '@liveworkspace/api-schema/access-levels';
import type { ChangesetFields } from '../changeset-store';
import type { SubmitResult } from '../changesets/submit';
import type { ItemAccess, ItemRouteContext } from './access';

/** The most changesets one page of the history holds, and how many it holds unasked. */
type ListLimits = { default: number; max: number };

/** An item as these routes read it. */
type ChangesetItem = {
  id: string;
  ownerId: string;
  teamId: string | null;
  tabs: readonly { id: string }[];
};

/** Who a changeset is credited to. */
export type RouteAuthor = { id: string; name: string; color: string };

// The author's name and colour when they have no participant row (CS16).
export const FALLBACK_AUTHOR = { name: 'Someone', color: '#0ea5e9' };

/** An agent as it is shown to the room after it wrote or read a tab. */
export type ShownAgent = {
  tokenId: string;
  tabId: string;
  personTag: string;
  shareCode: string | null;
  name: string;
  color: string;
  role: AccessLevel;
};

/** What a submit and a revert share, whatever the product adds. */
type WriteCall<C, Item> = {
  ctx: C;
  item: Item;
  author: RouteAuthor;
  tokenId: string | null;
  waitUntil?: (promise: Promise<unknown>) => void;
};
export type SubmitCall<C, Item, Body> = WriteCall<C, Item> & {
  tabId: string;
  request: Body;
  dryRun: boolean;
};
export type RevertCall<C, Item, R> = WriteCall<C, Item> & { record: R };

type Gate<C> = (
  ctx: C,
  itemId: string,
  ownerId?: string,
  teamId?: string | null,
  tabId?: string,
) => Promise<boolean>;

/** A product's submit: what reads the body, what writes it, and what hides a comment author's id from a reader. */
type Submits<C, Item, Body> = {
  parse: (
    raw: unknown,
    where: { itemId: string; tabId: string },
  ) => { ok: true; value: Body } | { ok: false; refusal: { status: number; body: unknown } };
  run: (call: SubmitCall<C, Item, Body>) => Promise<SubmitResult>;
  /** Whether a grant confined to a tab the item no longer holds is refused here (404), before the body is read. A
   *  product that says no refuses it in its submit, which is told the grant may make no tab. */
  refusesGoneTab: boolean;
  /** One element as `viewer` reads it: comment author ids never leave the server for a non-owner. */
  redact: (element: never, viewer: string) => unknown;
};

export type ChangesetRouteBindings<
  C extends ItemRouteContext<unknown>,
  Item extends ChangesetItem,
  R extends ChangesetFields,
  Body,
> = {
  /** The path's second segment: `documents`, `projects`. */
  collection: string;
  /** The name this product's logs give an item's id. */
  logId: string;
  limits: ListLimits;
  json: (body: unknown, init?: ResponseInit) => Response;
  notFound: () => Response;
  access: {
    requireOwner: (ctx: C) => string | Response;
    gateRead: Gate<C>;
    gateGrant: (
      ctx: C,
      itemId: string,
      ownerId?: string | null,
      teamId?: string | null,
    ) => Promise<ItemAccess | null>;
    grantOn: (ctx: C, itemId: string) => ItemAccess | null;
    /** Who may submit to a tab and revert on it: an Editor, or whoever else the product lets write a page. */
    gateWrite: Gate<C>;
    /** What a write the gate refused answers: 403, or 404 to a grant confined to another tab. */
    deniedWrite: (ctx: C, itemId: string, tabId: string) => Response;
    /** What else refuses a write the gate let through (an item's own setting for agents); null lets it on. */
    writeRefusal: (ctx: C, item: Item, tabId: string) => Response | null;
    missingItem: (ctx: C, itemId: string) => Promise<Response>;
    /** The level a token that read a tab is shown to the room at; null shows nothing. */
    shownLevel: (
      ctx: C,
      item: { id: string; ownerId: string; teamId: string | null },
      tabId: string,
    ) => Promise<AccessLevel | null>;
  };
  store: {
    getItem: (env: C['env'], itemId: string) => Promise<Item | null>;
    getChangeset: (env: C['env'], itemId: string, changesetId: string) => Promise<R | null>;
    getChangesetPart: (
      env: C['env'],
      changesetId: string,
      part: 'results',
    ) => Promise<string | null>;
    listChangesets: (
      env: C['env'],
      itemId: string,
      opts: { limit: number; tabId?: string },
    ) => Promise<R[]>;
    getParticipant: (
      env: C['env'],
      personId: string,
    ) => Promise<{ name?: string | null; color?: string | null } | null>;
  };
  /** The submit, or for a product whose agents submit none, what answers one (after the write gate). */
  submit: Submits<C, Item, Body> | { retired: (itemId: string, tabId: string) => Response };
  revert: (call: RevertCall<C, Item, R>) => Promise<SubmitResult>;
  /** What the product keeps of a write beside the changeset, awaited before the answer; null keeps nothing. */
  noteWrite:
    | ((
        ctx: C,
        tabId: string,
        owner: string,
        result: SubmitResult,
        author: RouteAuthor,
      ) => Promise<void>)
    | null;
  /** More reads of one changeset, each `GET .../changesets/<changesetId>/<name>` for whoever reads its tab; answers
   *  null for a name the product has none at. The product compares the segment itself, so its parity test reads the
   *  literal. */
  recordView: (
    segments: readonly string[],
  ) => ((ctx: C, item: Item, record: R, owner: string) => Promise<Response>) | null;
  /** What a summary says of its agent beside that there was one; `{}` for a product that says no more. */
  agentFields: (record: R) => object;
  /** Shows an agent to the item's room. */
  showAgent: (env: C['env'], itemId: string, agent: ShownAgent) => Promise<unknown>;
};

export function createChangesetRoutes<
  C extends ItemRouteContext<unknown>,
  Item extends ChangesetItem,
  R extends ChangesetFields,
  Body,
>(b: ChangesetRouteBindings<C, Item, R, Body>) {
  const { json, notFound, access, store } = b;

  /** Null when the path is not a changeset route. */
  async function handleChangesetRoutes(ctx: C): Promise<Response | null> {
    const { request, segments } = ctx;
    const id = segments[2];
    if (!id || segments[1] !== b.collection) return null;
    const post = request.method === 'POST';
    const get = request.method === 'GET';
    const six = segments.length === 6;
    const submit = six && segments[3] === 'tabs' && segments[5] === 'changesets' && post;
    const history = segments[3] === 'changesets';
    const list = segments.length === 4 && history && get;
    const one = segments.length === 5 && history && get;
    const revert = six && history && segments[5] === 'revert' && post;
    const view = six && history && get ? b.recordView(segments) : null;
    if (!submit && !list && !one && !revert && !view) return null;

    const owner = access.requireOwner(ctx);
    if (owner instanceof Response) return owner;
    const item = await store.getItem(ctx.env, id);
    if (!item) return access.missingItem(ctx, id);
    if (submit) return handleSubmit(ctx, item, segments[4]!, owner);
    if (list) return handleList(ctx, item, owner);
    const record = await store.getChangeset(ctx.env, id, segments[4]!);
    if (!record) return notFound();
    if (revert) return handleRevert(ctx, item, record, owner);
    // Any read of one changeset is for whoever reads its tab.
    if (!(await access.gateRead(ctx, item.id, item.ownerId, item.teamId, record.tabId))) {
      return notFound();
    }
    return view ? view(ctx, item, record, owner) : handleOne(ctx, record, owner);
  }

  /** The refusal of a write to this tab, or null. */
  async function refusedWrite(ctx: C, item: Item, tabId: string): Promise<Response | null> {
    return (await access.gateWrite(ctx, item.id, item.ownerId, item.teamId, tabId))
      ? null
      : access.deniedWrite(ctx, item.id, tabId);
  }

  async function handleSubmit(ctx: C, item: Item, tabId: string, owner: string): Promise<Response> {
    const refused = await refusedWrite(ctx, item, tabId);
    if (refused) return refused;
    const { submit } = b;
    if ('retired' in submit) return submit.retired(item.id, tabId);
    // A tab-scoped grant writes its own tab and never makes one (docs/specs/013-workspace/tab-scoped-share-links.md):
    // its tab gone reads as missing, so a `replace` cannot bring it back under a name of the caller's choosing.
    const scoped = (access.grantOn(ctx, item.id)?.tabScope ?? null) !== null;
    if (submit.refusesGoneTab && scoped && !item.tabs.some((t) => t.id === tabId)) {
      return notFound();
    }
    const setting = access.writeRefusal(ctx, item, tabId);
    if (setting) return setting;
    const raw = await ctx.request.json().catch(() => undefined);
    const parsed = submit.parse(raw, { itemId: item.id, tabId });
    if (!parsed.ok) return json(parsed.refusal.body, { status: parsed.refusal.status });
    const author = await authorOf(ctx, owner);
    const result = await submit.run({
      ...callOf(ctx, item, author),
      tabId,
      request: parsed.value,
      dryRun: ctx.url.searchParams.get('dryRun') === '1',
    });
    refreshAfterWrite(ctx, item.id, tabId, author, result);
    await b.noteWrite?.(ctx, tabId, owner, result, author);
    return respond(redactConflicts(result, item, owner, submit.redact));
  }

  async function handleList(ctx: C, item: Item, owner: string): Promise<Response> {
    const grant = await access.gateGrant(ctx, item.id, item.ownerId, item.teamId);
    if (!grant) return notFound();
    const limit = parseLimit(ctx.url.searchParams.get('limit'), b.limits);
    if (limit === null) {
      return json(
        { error: 'invalid_value', message: `limit is an integer from 1 to ${b.limits.max}` },
        { status: 400 },
      );
    }
    const asked = ctx.url.searchParams.get('tab');
    // A tab-scoped link reads its own tab's history only (docs/specs/013-workspace/tab-scoped-share-links.md).
    if (grant.tabScope !== null && asked !== null && asked !== grant.tabScope) {
      return json({ changesets: [] });
    }
    const tabId = grant.tabScope ?? asked ?? undefined;
    const records = await store.listChangesets(ctx.env, item.id, {
      limit,
      ...(tabId ? { tabId } : {}),
    });
    return json({ changesets: records.map((r) => summaryOf(r, owner)) });
  }

  // The caller reads the changeset's tab (handleChangesetRoutes).
  async function handleOne(ctx: C, record: R, owner: string): Promise<Response> {
    const part = await store.getChangesetPart(ctx.env, record.id, 'results');
    const { results, text } = part
      ? (JSON.parse(part) as { results: unknown[]; text: string })
      : { results: [], text: '' };
    return json({ changeset: summaryOf(record, owner), results, text });
  }

  async function handleRevert(ctx: C, item: Item, record: R, owner: string): Promise<Response> {
    const refused =
      (await refusedWrite(ctx, item, record.tabId)) ?? access.writeRefusal(ctx, item, record.tabId);
    if (refused) return refused;
    const author = await authorOf(ctx, owner);
    const result = await b.revert({ ...callOf(ctx, item, author), record });
    refreshAfterWrite(ctx, item.id, record.tabId, author, result);
    await b.noteWrite?.(ctx, record.tabId, owner, result, author);
    return respond(result);
  }

  const callOf = (ctx: C, item: Item, author: RouteAuthor): WriteCall<C, Item> => ({
    ctx,
    item,
    author,
    tokenId: ctx.token?.id ?? null,
    ...(ctx.waitUntil ? { waitUntil: ctx.waitUntil } : {}),
  });

  /** A token's written changeset or revert keeps its presence on the tab (docs/specs/024-agents/agent-presence.md
   *  "Presence"); a dry run, a refusal and a session's write leave presence alone. Off the response path. */
  function refreshAfterWrite(
    ctx: C,
    itemId: string,
    tabId: string,
    author: RouteAuthor,
    result: SubmitResult,
  ): void {
    if (!ctx.token || !wasWritten(result)) return;
    const tokenId = ctx.token.id;
    // A read of this tab inside the stamp window has nothing to add (PR38).
    agentPresenceStamps.note(itemId, tokenId, tabId, Date.now());
    ctx.waitUntil?.(
      personTagFor(itemId, author.id).then((personTag) =>
        b.showAgent(ctx.env, itemId, {
          tokenId,
          tabId,
          personTag,
          shareCode: access.grantOn(ctx, itemId)?.shareCode ?? null,
          name: author.name,
          color: author.color,
          // A changeset passed the edit gate.
          role: 'edit',
        }),
      ),
    );
  }

  /** A token's read of a tab keeps its presence there too (docs/specs/024-agents/agent-presence.md "Presence"): at
   *  most once per agent, item and tab every AGENT_PRESENCE_STAMP_MS, checked in memory before anything is looked up
   *  (PR38), and off the response path. A session's read leaves presence alone. */
  function refreshAfterRead(
    ctx: C,
    item: { id: string; ownerId: string; teamId: string | null },
    tabId: string,
    owner: string,
  ): void {
    const token = ctx.token;
    if (!token || !ctx.waitUntil) return;
    if (!agentPresenceStamps.shouldStamp(item.id, token.id, tabId, Date.now())) return;
    const show = async () => {
      // The level the gates resolve for the token, as an explicit set's (PR27).
      const role = await access.shownLevel(ctx, item, tabId);
      if (role === null) return;
      const [author, personTag] = await Promise.all([
        authorOf(ctx, owner),
        personTagFor(item.id, owner),
      ]);
      await b.showAgent(ctx.env, item.id, {
        tokenId: token.id,
        tabId,
        personTag,
        shareCode: access.grantOn(ctx, item.id)?.shareCode ?? null,
        name: author.name,
        color: author.color,
        role,
      });
    };
    ctx.waitUntil(
      show().catch((err: unknown) =>
        console.warn('[agent-presence] read stamp failed', {
          [b.logId]: item.id,
          tabId,
          error: String(err),
        }),
      ),
    );
  }

  /** The resolved owner of the request: the token's owner for an agent. Nothing in the body names an author. */
  async function authorOf(ctx: C, owner: string): Promise<RouteAuthor> {
    const participant = await store.getParticipant(ctx.env, owner);
    return {
      id: owner,
      name: participant?.name ?? FALLBACK_AUTHOR.name,
      color: participant?.color ?? FALLBACK_AUTHOR.color,
    };
  }

  function summaryOf(record: R, viewer: string) {
    return {
      id: record.id,
      tabId: record.tabId,
      rev: record.rev,
      author: { name: record.authorName, color: record.authorColor },
      agent: record.tokenId !== null,
      ...b.agentFields(record),
      // The audit field reaches only the changeset's author (CS26).
      ...(record.tokenId !== null && record.authorId === viewer ? { tokenId: record.tokenId } : {}),
      summary: record.summary,
      counts: record.counts,
      revertOf: record.revertOf,
      createdAt: record.createdAt,
    };
  }

  const respond = (result: SubmitResult): Response => json(result.body, { status: result.status });

  return { handleChangesetRoutes, refreshAfterWrite, refreshAfterRead, authorOf, summaryOf };
}

/** Whether a submit or a revert wrote a changeset: a dry run and a refusal carry none. */
export function wasWritten(result: SubmitResult): boolean {
  const written = (result.body as { changeset?: unknown } | null)?.changeset;
  return result.status === 200 && !!written;
}

function parseLimit(raw: string | null, limits: ListLimits): number | null {
  if (raw === null) return limits.default;
  if (!/^\d+$/.test(raw)) return null;
  const limit = Number(raw);
  return limit >= 1 && limit <= limits.max ? limit : null;
}

// Comment author ids never leave the server for a non-owner, conflicts included.
function redactConflicts(
  result: SubmitResult,
  item: { ownerId: string },
  viewer: string,
  redact: (element: never, viewer: string) => unknown,
): SubmitResult {
  if (viewer === item.ownerId) return result;
  const body = result.body as { conflicts?: { now: unknown }[] } | null;
  if (!Array.isArray(body?.conflicts)) return result;
  const conflicts = body.conflicts.map((c) =>
    c.now ? { ...c, now: redact(c.now as never, viewer) ?? null } : c,
  );
  return { ...result, body: { ...body, conflicts } };
}
