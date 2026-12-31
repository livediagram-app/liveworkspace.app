// Agent changesets over REST (docs/specs/024-agents/agent-changesets.md; blueprint "Interfaces and
// contracts"):
//   POST /api/sites/<id>/tabs/<tabId>/changesets          refused: a site has no drawn elements to change
//   GET  /api/sites/<id>/changesets[?tab=&limit=]         the history, newest first
//   GET  /api/sites/<id>/changesets/<changesetId>         one, with its result lines
//   POST /api/sites/<id>/changesets/<changesetId>/revert  its inverse, as a new changeset

import {
  CHANGESET_LIST_DEFAULT,
  CHANGESET_LIST_MAX,
  NO_ELEMENTS_WORDS,
  type ChangesetSummary,
  type ResultLine,
} from '@livesites/api-schema';
import { getChangeset, getChangesetPart, getSite, listChangesets } from '../db';
import { getParticipant } from '../accounts/profiles';
import type { ChangesetRecord } from '../db';
import { elementsRetired, json, notFound } from '../responses';
import { personTagFor } from '@liveworkspace/api-kit/person-tag';
import { refreshAgentPresence } from '../room-client';
import { agentPresenceStamps } from '@liveworkspace/api-kit/agent-presence-stamps';
import { frontDoorOf } from '../changesets/front-door';
import { revertChangeset } from '../changesets/revert';
import type { Author } from '../changesets/write';
import type { SiteDTO } from '../types';
import {
  agentLevel,
  deniedEdit,
  gateEdit,
  gateGrant,
  gateRead,
  grantOn,
  missingSite,
  requireOwner,
  type SiteRouteContext,
} from './context';

// The author's name and colour when they have no participant row (CS16).
const FALLBACK_AUTHOR = { name: 'Someone', color: '#0ea5e9' };

// Null when the path is not a changeset route.
export async function handleChangesetRoutes(ctx: SiteRouteContext): Promise<Response | null> {
  const { request, segments } = ctx;
  const id = segments[2];
  if (!id || segments[1] !== 'sites') return null;
  const submit =
    segments.length === 6 &&
    segments[3] === 'tabs' &&
    segments[5] === 'changesets' &&
    request.method === 'POST';
  const list = segments.length === 4 && segments[3] === 'changesets' && request.method === 'GET';
  const one = segments.length === 5 && segments[3] === 'changesets' && request.method === 'GET';
  const revert =
    segments.length === 6 &&
    segments[3] === 'changesets' &&
    segments[5] === 'revert' &&
    request.method === 'POST';
  if (!submit && !list && !one && !revert) return null;

  const owner = requireOwner(ctx);
  if (owner instanceof Response) return owner;
  const siteItem = await getSite(ctx.env, id);
  if (!siteItem) return missingSite(ctx, id);
  if (submit) return handleSubmit(ctx, siteItem, segments[4]!);
  if (list) return handleList(ctx, siteItem, owner);
  const record = await getChangeset(ctx.env, id, segments[4]!);
  if (!record) return notFound();
  if (one) return handleOne(ctx, siteItem, record, owner);
  return handleRevert(ctx, siteItem, record, owner);
}

// A changeset drew elements, and a site has none to draw (docs/specs/024-agents/site-for-agents.md "No drawn
// elements"): refused, writing nothing, after the same gate as before, so it says nothing of a site out of reach.
async function handleSubmit(
  ctx: SiteRouteContext,
  siteItem: SiteDTO,
  tabId: string,
): Promise<Response> {
  if (!(await gateEdit(ctx, siteItem.id, siteItem.ownerId, siteItem.teamId, tabId)))
    return deniedEdit(ctx, siteItem.id, tabId);
  console.info('[changeset] elements-retired', { siteId: siteItem.id, tabId });
  return elementsRetired(NO_ELEMENTS_WORDS);
}

async function handleList(
  ctx: SiteRouteContext,
  siteItem: SiteDTO,
  owner: string,
): Promise<Response> {
  const grant = await gateGrant(ctx, siteItem.id, siteItem.ownerId, siteItem.teamId);
  if (!grant) return notFound();
  const limit = parseLimit(ctx.url.searchParams.get('limit'));
  if (limit === null) {
    return json(
      { error: 'invalid_value', message: `limit is an integer from 1 to ${CHANGESET_LIST_MAX}` },
      { status: 400 },
    );
  }
  const asked = ctx.url.searchParams.get('tab');
  // A tab-scoped link reads its own tab's history only (docs/specs/013-workspace/tab-scoped-share-links.md).
  if (grant.tabScope !== null && asked !== null && asked !== grant.tabScope) {
    return json({ changesets: [] });
  }
  const tabId = grant.tabScope ?? asked ?? undefined;
  const records = await listChangesets(ctx.env, siteItem.id, {
    limit,
    ...(tabId ? { tabId } : {}),
  });
  return json({ changesets: records.map((r) => summaryOf(r, owner)) });
}

async function handleOne(
  ctx: SiteRouteContext,
  siteItem: SiteDTO,
  record: ChangesetRecord,
  owner: string,
): Promise<Response> {
  if (!(await gateRead(ctx, siteItem.id, siteItem.ownerId, siteItem.teamId, record.tabId))) {
    return notFound();
  }
  const part = await getChangesetPart(ctx.env, record.id, 'results');
  const { results, text } = part
    ? (JSON.parse(part) as { results: ResultLine[]; text: string })
    : { results: [], text: '' };
  return json({ changeset: summaryOf(record, owner), results, text });
}

async function handleRevert(
  ctx: SiteRouteContext,
  siteItem: SiteDTO,
  record: ChangesetRecord,
  owner: string,
): Promise<Response> {
  if (!(await gateEdit(ctx, siteItem.id, siteItem.ownerId, siteItem.teamId, record.tabId))) {
    return deniedEdit(ctx, siteItem.id, record.tabId);
  }
  const author = await authorOf(ctx, owner);
  const result = await revertChangeset({
    env: ctx.env,
    site: siteItem,
    record,
    author,
    tokenId: ctx.token?.id ?? null,
    tokenName: ctx.token?.name ?? null,
    frontDoor: frontDoorOf(ctx.request),
    ...(ctx.waitUntil ? { waitUntil: ctx.waitUntil } : {}),
  });
  refreshAfterWrite(ctx, siteItem.id, record.tabId, author, result);
  return respond(result);
}

// A token's written change or revert keeps its presence on the tab (docs/specs/024-agents/agent-presence.md
// "Presence"); a refusal and a session's write leave presence alone. Off the response path.
export function refreshAfterWrite(
  ctx: SiteRouteContext,
  siteId: string,
  tabId: string,
  author: Author,
  result: { status: number; body: unknown },
): void {
  const written = (result.body as { changeset?: unknown } | null)?.changeset;
  if (!ctx.token || result.status !== 200 || !written) return;
  const tokenId = ctx.token.id;
  // A read of this tab inside the stamp window has nothing to add (PR38).
  agentPresenceStamps.note(siteId, tokenId, tabId, Date.now());
  ctx.waitUntil?.(
    personTagFor(siteId, author.id).then((personTag) =>
      refreshAgentPresence(ctx.env, {
        siteId,
        tokenId,
        tabId,
        personTag,
        shareCode: grantOn(ctx, siteId)?.shareCode ?? null,
        name: author.name,
        color: author.color,
        // The write passed the edit gate.
        role: 'edit',
      }),
    ),
  );
}

// A token's read of a tab keeps its presence there too (docs/specs/024-agents/agent-presence.md "Presence"): at most
// once per agent, design and tab every AGENT_PRESENCE_STAMP_MS, checked in memory before anything is looked up
// (PR38), and off the response path. A session's read leaves presence alone.
export function refreshAfterRead(
  ctx: SiteRouteContext,
  siteItem: { id: string; ownerId: string; teamId: string | null },
  tabId: string,
  owner: string,
): void {
  const token = ctx.token;
  if (!token || !ctx.waitUntil) return;
  if (!agentPresenceStamps.shouldStamp(siteItem.id, token.id, tabId, Date.now())) return;
  const siteId = siteItem.id;
  ctx.waitUntil(
    (async () => {
      const [author, personTag] = await Promise.all([
        authorOf(ctx, owner),
        personTagFor(siteId, owner),
      ]);
      await refreshAgentPresence(ctx.env, {
        siteId,
        tokenId: token.id,
        tabId,
        personTag,
        shareCode: grantOn(ctx, siteId)?.shareCode ?? null,
        name: author.name,
        color: author.color,
        // The level the gates resolve for the token, as an explicit set's (PR27).
        role: agentLevel(ctx, siteId, tabId, !!token.readOnly),
      });
    })().catch((err: unknown) =>
      console.warn('[agent-presence] read stamp failed', { siteId, tabId, error: String(err) }),
    ),
  );
}

// The resolved owner of the request: the token's owner for an agent. Nothing in the body names an
// author.
export async function authorOf(ctx: SiteRouteContext, owner: string): Promise<Author> {
  const participant = await getParticipant(ctx.env, owner);
  return {
    id: owner,
    name: participant?.name ?? FALLBACK_AUTHOR.name,
    color: participant?.color ?? FALLBACK_AUTHOR.color,
  };
}

function summaryOf(record: ChangesetRecord, viewer: string): ChangesetSummary {
  return {
    id: record.id,
    tabId: record.tabId,
    rev: record.rev,
    author: { name: record.authorName, color: record.authorColor },
    agent: record.tokenId !== null,
    // The audit field reaches only the changeset's author (CS26).
    ...(record.tokenId !== null && record.authorId === viewer ? { tokenId: record.tokenId } : {}),
    summary: record.summary,
    counts: record.counts,
    revertOf: record.revertOf,
    createdAt: record.createdAt,
  };
}

function parseLimit(raw: string | null): number | null {
  if (raw === null) return CHANGESET_LIST_DEFAULT;
  if (!/^\d+$/.test(raw)) return null;
  const limit = Number(raw);
  return limit >= 1 && limit <= CHANGESET_LIST_MAX ? limit : null;
}

function respond(result: { status: number; body: unknown }): Response {
  return json(result.body, { status: result.status });
}
