// The bodies of the room's RPC doors (plan-room.ts) that do more than one read: what the worker asks of a plan
// (its routes, the Community post, the export door, copies, share links, a closed account). Each takes the room.
import type { PlanEnv } from '../types';
import { AGENT_HEADERS } from '../changesets/front-door';
import {
  openRoomSockets,
  recordItemEditor,
  type ExportCommentsResult,
  type ExportQuery,
  type ExportResult,
  type ExportTablesResult,
  putAwayGate,
  itemAgentOf,
} from '@liveworkspace/index-app';
import { getTab, planHasTab } from '../db/tabs';
import { RoomScopedStructure, cachedStoredTab } from '../room-scoped-structure';
import { itemIdsShownOnTab, tabShowsEveryCard } from '@liveplanner/items';
import { drawPlan } from '../thumbnail';
import { planShares, type ShareAnswer, type ShareMessage } from './tab-shares';
import {
  formServesImage,
  planGrantedImages,
  planServesImage,
  recordImageGrant,
} from './image-grants';
import {
  mintUploadTicketHere,
  takeUploadTicketHere,
  type UploadTicket,
} from './image-upload-tickets';
import { ruleForCopier } from './automations/automation-copy';
import { copyAuthorsFor, exportPlanCopy, readPlanMeta, readPlanOutline } from './plan-content';
import { copiedPlacedImages, noteCopyClaim } from './copy-image-claims';
import {
  communityCheckDueAt,
  communityPostAuthor,
  openCommunityCode,
  readCommunityPost,
  type CommunityPost,
} from './community-post';
import type { CommunityLink, CommunityListing, CopySource } from '../plan-client';
import type { Copier } from '@liveworkspace/index-app';
import { notifyProjectJoin } from '../email/notifications';
import { anonymisePlan } from './plan-anonymise';
import { handBackRevoked } from './assistant-revoked';
import { withoutLegacyThread } from '@liveplanner/project';
import { PLAN_OUTBOX } from './plan-outbox';
import { exportProjectFile } from './project-file';
import { addConnectedPlanTab, connectedTabArrival, removeConnectedPlanTab } from './connected-tab';
import type { ConnectedTabOutcome, DisconnectedTabOutcome } from '@liveworkspace/index-app';
import type { ConnectedTabWrite } from '@liveworkspace/index-client';
import { exportPlanComments, exportPlanTables } from './plan-export';
import { answerPlanRequest, isPlanCreate, type RouteIdentity } from './plan-route';
import type { PlanRoom } from './plan-room';
import { indexAppClient } from '../index-service';
import { SheetWatches } from './sheet-watchers';
import { SentCards } from './sent-cards';
import { listItems } from '../db/items';
import { PlanViews } from './plan-views';
import { boardGraph, readBoard } from './plan-diagram-door';
import { typesOf, type PlanGraph } from '@liveplanner/items';
import { readCardPlaces } from './card-places';
import { CrossPlanLinks } from './cross-plan-links';
import { planRoom } from '../plan-client';
import { ensureSchema, noteWrite } from './plan-room-content';
import { closeSessionsOfChangedLink } from './plan-room-sockets';
import { clearAgentsFor } from './plan-room-presence';
import { admitAfterPurge } from './plan-room-purged';
import { json, notFound, PUT_AWAY_ANSWERS } from '../responses';

// What the export door answers a drawing as.
const SVG_CONTENT_TYPE = 'image/svg+xml; charset=utf-8';

// A public form link's door (routes/forms.ts): `/api/forms/<code>` and everything under it.
const isFormLinkRequest = (request: Request) =>
  new URL(request.url).pathname.startsWith('/api/forms/');

export async function route(
  room: PlanRoom,
  planId: string,
  request: Request,
  identity: RouteIdentity,
): Promise<Response> {
  room.bindPlan(planId);
  const env = room.requireEnv();
  // A purged plan answers a grant from before its purge as an id that never existed, and stores nothing again.
  const held = identity.grant?.item === planId ? identity.grant : null;
  if (!(await admitAfterPurge(room, held, isPlanCreate(request)))) return notFound();
  if (identity.grant?.item === planId) {
    await room.takeHead(identity.grant);
    // A grant from before the plan was archived or trashed (an API token's, kept by its worker until it
    // lapses) is refused here, where every isolate's requests meet (Work Tracker 1323).
    const away = putAwayGate(await room.takeGrantStanding(identity.grant), PUT_AWAY_ANSWERS);
    if (away) return away;
  }
  // A form link on a plan in the Trash or archived is a miss like any other (docs/specs/030-forms/forms.md "Abuse and
  // limits"): its form, pictures, responses and reports all answer form_not_found until the plan is back.
  if (room.standing.putAway && isFormLinkRequest(request))
    return json({ error: 'form_not_found' }, { status: 404 });
  const community = await communityOf(room, planId);
  const writesBefore = room.writes;
  const response = await answerPlanRequest(
    env,
    request,
    identity,
    (p) => room.state.waitUntil(p),
    community,
  );
  // A request that wrote is an edit by whoever asked: their History entry and a Most Used day
  // (@liveworkspace/index-app recordItemEditor). Reads, refusals and requests that changed nothing are not, nor is
  // the create, the plan's making (isPlanCreate).
  if (response.ok && identity.owner && room.writes > writesBefore) {
    if (!isPlanCreate(request)) {
      const sql = room.state.storage.sql;
      recordItemEditor(
        (q, ...b) => sql.exec(q, ...b),
        PLAN_OUTBOX,
        planId,
        identity.owner,
        Date.now(),
        // An agent's write for its person names the agent (Work Tracker 1381).
        itemAgentOf(request, identity.token, AGENT_HEADERS),
      );
    }
    noteWrite(room);
  }
  // A post published or removed by this request starts or stops its checks.
  if (request.method !== 'GET' && new URL(request.url).pathname.endsWith('/community')) {
    room.communityAt = communityCheckDueAt(await readCommunityPost(env));
    room.armAlarm();
  }
  return response;
}

// Never makes a schema: a request for an id nothing has written finds no post.
export async function communityOf(room: PlanRoom, planId: string): Promise<CommunityLink | null> {
  if (!room.storedSchema()) return null;
  const env = room.requireEnv();
  const post = await readCommunityPost(env);
  if (!post) return null;
  const meta = await readPlanMeta(env, planId);
  return { code: post.shareCode, open: openCommunityCode(env, post, meta) === post.shareCode };
}

// The post when `code` is its link and it opens the plan now; null otherwise.
async function openPost(
  room: PlanRoom,
  planId: string,
  code: string,
): Promise<CommunityPost | null> {
  room.bindPlan(planId);
  if (!room.storedSchema()) return null;
  const env = room.requireEnv();
  const post = await readCommunityPost(env);
  if (!post || post.shareCode !== code) return null;
  const meta = await readPlanMeta(env, planId);
  return openCommunityCode(env, post, meta) === code ? post : null;
}

// What a visitor through the plan's Community post's open link is told of the post (docs/specs/025-community/
// community.md "Viewing a post's plan"): its id at the service and who it shows as author.
export async function communityListing(
  room: PlanRoom,
  planId: string,
  code: string,
): Promise<CommunityListing | null> {
  const post = await openPost(room, planId, code);
  if (!post) return null;
  return { postId: post.postId, author: await communityPostAuthor(room.requireEnv(), post) };
}

// A copy through the plan's Community post's link is named after the post (docs/specs/025-community/community.md
// "Viewing a post's plan"): its title, when `code` is the post's open link. Null otherwise.
export async function communityPostTitle(
  room: PlanRoom,
  planId: string,
  code: string,
): Promise<string | null> {
  return (await openPost(room, planId, code))?.title ?? null;
}

// The export door (liveworkspace/docs/specs/006-media/previews.md, routes/internal-items.ts): the plan drawn as an SVG, the first
// tab or one, with its last save as the version. Unchanged since `ifVersion`, it is not drawn. A plan never
// started is not found, and asking does not start it.
export async function exportImage(
  room: PlanRoom,
  planId: string,
  query: ExportQuery,
): Promise<ExportResult> {
  if (room.holdsNothing()) return { status: 'not_found' };
  room.bindPlan(planId);
  const env = room.requireEnv();
  const { meta, savedAt, itemTypes } = await readPlanOutline(env, planId);
  if (!meta) return { status: 'not_found' };
  // Through the plan's Community post's link it is the redacted drawing, and nothing while the post does not open
  // the plan (docs/specs/025-community/community.md "Viewing a post's plan").
  // A website's visitor sees the same redacted drawing (previews.md "A site's link").
  let community = query.site === true;
  if (query.code !== null) {
    const post = await readCommunityPost(env);
    if (post?.shareCode === query.code) {
      if (openCommunityCode(env, post, meta) !== query.code) return { status: 'not_found' };
      community = true;
    }
  }
  if (query.ifVersion === savedAt) return { status: 'unchanged', version: savedAt };
  if (query.tabId !== null && !(await planHasTab(env, planId, query.tabId))) {
    return { status: 'not_found' };
  }
  const svg = await drawPlan(env, { id: planId, name: meta.name, itemTypes }, query.tabId, {
    defer: (p) => room.state.waitUntil(p),
    community,
  });
  return svg === null
    ? { status: 'empty', version: savedAt }
    : { status: 'ok', body: svg, contentType: SVG_CONTENT_TYPE, version: savedAt };
}

// The export door's `file` format (liveworkspace/docs/specs/005-drive/drive.md "Contracts > The apps", project-file.ts): the
// plan's whole envelope, its last save as the version, unread when the caller holds that save. A plan never
// started is not found, and asking does not start it.
export async function exportFile(
  room: PlanRoom,
  planId: string,
  query: ExportQuery,
): Promise<ExportResult> {
  if (room.holdsNothing()) return { status: 'not_found' };
  room.bindPlan(planId);
  return exportProjectFile(room.requireEnv(), planId, query.ifVersion);
}

export async function exportComments(
  room: PlanRoom,
  planId: string,
): Promise<ExportCommentsResult> {
  if (room.holdsNothing()) return { status: 'not_found' };
  room.bindPlan(planId);
  return exportPlanComments(room.requireEnv(), planId);
}

// The index's reverse write of a connected tab (connected-tab.ts): appended at the end of the tab bar, and everyone
// with the plan open sees it arrive, as an ordered system op a blipped socket replays. A plan never started is not
// found, and asking does not start it.
export async function addConnectedTab(
  room: PlanRoom,
  planId: string,
  write: ConnectedTabWrite,
): Promise<ConnectedTabOutcome> {
  if (room.holdsNothing()) return 'not_found';
  room.bindPlan(planId);
  const env = room.requireEnv();
  const outcome = await addConnectedPlanTab(env, planId, write);
  if (typeof outcome === 'object' && outcome.made) {
    const op = await connectedTabArrival(env, planId);
    if (op) room.broadcastOrderedSystemOp(op);
  }
  return outcome;
}

// Connect as tabs: a linked tab whose pair was removed in the other file, removed here, and everyone with the item
// open sees it go.
export async function removeConnectedTab(
  room: PlanRoom,
  planId: string,
  connectionId: string,
): Promise<DisconnectedTabOutcome> {
  if (room.holdsNothing()) return 'not_found';
  room.bindPlan(planId);
  const env = room.requireEnv();
  const outcome = await removeConnectedPlanTab(env, planId, connectionId);
  if (outcome === 'removed') {
    const op = await connectedTabArrival(env, planId);
    if (op) room.broadcastOrderedSystemOp(op);
  }
  return outcome;
}

// A plan never started serves nothing, and asking does not start it. A tab-scoped reader (`tabScope`) reads a
// picture only through a card its tab shows (docs/specs/026-plan/items.md "Who sees the bytes"): a tab with a board
// or plan view shows every card, any other only the cards its Plan cards point at, and a tab the plan doesn't hold
// serves nothing.
export async function servesImage(
  room: PlanRoom,
  planId: string,
  imageId: string,
  tabScope: string | null = null,
): Promise<boolean> {
  if (room.holdsNothing()) return false;
  room.bindPlan(planId);
  ensureSchema(room);
  const shown = await shownToTab(
    room.requireEnv(),
    room.state.storage.sql,
    planId,
    [imageId],
    tabScope,
  );
  return shown.length > 0;
}

// Which of `imageIds` the plan serves to a reader confined to `tabScope` now (items.md "What a tab-scoped writer
// places"): what such a writer may place again, and what the grant check answers it.
export async function imagesShownOnTab(
  room: PlanRoom,
  planId: string,
  imageIds: readonly string[],
  tabScope: string,
): Promise<string[]> {
  if (room.holdsNothing() || imageIds.length === 0) return [];
  room.bindPlan(planId);
  ensureSchema(room);
  return shownToTab(room.requireEnv(), room.state.storage.sql, planId, imageIds, tabScope);
}

// Of `imageIds`, each once in the order asked, those the plan serves to a reader confined to `tabScope` (null: to
// anyone who may read it). The tab is read once: a tab with a board or plan view reads through every card, any other
// only the cards its Plan cards point at, and a tab the plan doesn't hold serves nothing. Then, per id, a card's
// picture first (the common read), and only then a Form tab's cover or picture block
// (docs/specs/030-forms/forms.md "Pictures"), within the scope's tab when scoped, so card reads never scan tab data.
export async function shownToTab(
  env: PlanEnv,
  sql: Parameters<typeof planServesImage>[0],
  planId: string,
  imageIds: readonly string[],
  tabScope: string | null,
): Promise<string[]> {
  let onlyCards: string[] | null = null;
  if (tabScope !== null) {
    const tab = await getTab(env, planId, tabScope);
    if (!tab) return [];
    if (!tabShowsEveryCard(tab.elements)) onlyCards = [...itemIdsShownOnTab(tab.elements, [])];
  }
  return [...new Set(imageIds)].filter(
    (id) =>
      planServesImage(sql, planId, id, onlyCards) || formServesImage(sql, planId, id, tabScope),
  );
}

// Whether a tab-scoped session's op naming `imageIds` reaches beyond its tab (docs/specs/030-forms/forms.md "A
// tab-scoped Editor's pictures"): an unscoped peer on the tab saves the op as its own, so the room drops one naming a
// picture the plan holds a grant for, places somewhere (a card, or any tab's data) and the scoped tab does not show.
// The room knows no person: a granted picture placed nowhere yet (the sender's fresh upload) passes. A plan never
// started holds none, and asking does not start it.
export async function scopedNamesForeignImage(
  room: PlanRoom,
  planId: string,
  tabScope: string,
  imageIds: readonly string[],
): Promise<boolean> {
  if (room.holdsNothing() || imageIds.length === 0) return false;
  room.bindPlan(planId);
  ensureSchema(room);
  return namesForeignPicture(room.requireEnv(), room.state.storage.sql, planId, tabScope, imageIds);
}

// The room's gate for a scoped session's ops (room-scoped-structure.ts): its tab's structure, then its pictures.
export function roomScopedStructure(room: PlanRoom): RoomScopedStructure {
  return new RoomScopedStructure(cachedStoredTab(room.roomEnv), (planId, scope, ids) =>
    scopedNamesForeignImage(room, planId, scope, ids),
  );
}

// The check itself, over the plan's SQL: the grant (a key lookup), then what the tab shows, then, for the rest only,
// whether any card or tab places it.
export async function namesForeignPicture(
  env: PlanEnv,
  sql: Parameters<typeof planServesImage>[0],
  planId: string,
  tabScope: string,
  imageIds: readonly string[],
): Promise<boolean> {
  const granted = planGrantedImages(sql, planId, imageIds);
  if (granted.length === 0) return false;
  const shown = new Set(await shownToTab(env, sql, planId, granted, tabScope));
  return granted.some(
    (id) =>
      !shown.has(id) && (planServesImage(sql, planId, id) || formServesImage(sql, planId, id)),
  );
}

// Which of `imageIds` the plan holds a grant for (an agent's pictures, checked before a card is written). A plan never
// started holds none, and asking does not start it.
export function grantedImages(
  room: PlanRoom,
  planId: string,
  imageIds: readonly string[],
): string[] {
  const sql = room.state.storage.sql;
  if (room.holdsNothing()) return [];
  room.bindPlan(planId);
  ensureSchema(room);
  return planGrantedImages(sql, planId, imageIds);
}

// The source side of a copy (plan-content.ts exportPlanCopy); a copy through the plan's open Community post's link
// takes it as the link shows it (docs/specs/025-community/community.md). `community` says which, so the copy is
// counted toward the post. `copyId` names the plan the copy lands in: this plan vouches for the pictures it holds
// until its own report lands (copy-image-claims.ts).
export async function exportCopy(
  room: PlanRoom,
  planId: string,
  onlyTabId: string | null,
  copier: Copier | null,
  copyId: string | null = null,
): Promise<CopySource | null> {
  room.bindPlan(planId);
  const env = room.requireEnv();
  const post = copier?.code ? await communityOf(room, planId) : null;
  const community = post !== null && post.open && post.code === copier?.code;
  // The rules go with a whole-plan copy by someone not reaching it through a link (its owner or team).
  const withRules = onlyTabId === null && !community && !copier?.code;
  const authorsFor = await copyAuthorsFor(env, planId, copier);
  const copy = await exportPlanCopy(env, planId, onlyTabId, authorsFor, community, withRules);
  if (!copy) return null;
  if (copy.automations)
    copy.automations = copy.automations.map((r) => ruleForCopier(r, copier?.by ?? null));
  if (copyId !== null) {
    // A tab copy's cards are the ones it carries.
    const itemIds = onlyTabId === null ? null : copy.items.map((row) => String(row.id));
    const images = await copiedPlacedImages(env, planId, itemIds);
    if (await noteCopyClaim(env, planId, copyId, images, Date.now())) noteWrite(room);
  }
  return { copy, community };
}

// Share links the index revoked: each one's sessions hear it and end now, as the worker's own revoke does.
export async function revokeCodes(
  room: PlanRoom,
  planId: string,
  codes: string[],
  reason: 'revoked' | 'rescoped' = 'revoked',
): Promise<number> {
  room.bindPlan(planId);
  let closed = 0;
  for (const code of codes) {
    // Noted first, so a socket whose join is still on its way is turned away as it lands.
    room.linkChanges.note(code);
    const op = { kind: reason === 'rescoped' ? 'share-rescoped' : 'share-revoked', code };
    const before = openRoomSockets(room.state.getWebSockets()).length;
    room.broadcastSystemOp(op);
    closeSessionsOfChangedLink(room, op);
    await clearAgentsFor(room, op);
    closed += before - openRoomSockets(room.state.getWebSockets()).length;
  }
  return closed;
}

// Someone opened the plan through a share link for the first time: the owner hears of it (email/notifications.ts
// notifyProjectJoin), off the caller's path. A plan never started has no owner to tell.
export async function joined(room: PlanRoom, planId: string, personId: string): Promise<void> {
  room.bindPlan(planId);
  const env = room.requireEnv();
  const meta = await readPlanMeta(env, planId);
  if (!meta) return;
  room.state.waitUntil(
    notifyProjectJoin(
      env,
      { id: planId, ownerId: meta.ownerId, name: meta.name, teamId: meta.teamId },
      personId,
    ),
  );
}

// A plan never started (or purged) holds nothing of anyone: its storage read as it is, without making the schema and
// plan row a first query would.
function planStarted(room: PlanRoom, planId: string): boolean {
  const sql = room.state.storage.sql;
  return (
    sql.exec(`SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'plan'`).toArray()
      .length > 0 &&
    sql.exec('SELECT 1 FROM plan WHERE id = ? AND created_at > 0', planId).toArray().length > 0
  );
}

// An AI tool whose token was revoked (assistant-revoked.ts): forgotten, and its cards handed back to its person, each
// landed batch relayed to everyone in the room. Answers the cards handed back.
export async function assistantRevoked(
  room: PlanRoom,
  planId: string,
  personId: string,
  client: string,
): Promise<number> {
  room.bindPlan(planId);
  if (!planStarted(room, planId)) return 0;
  const { cards } = await handBackRevoked(
    room.requireEnv(),
    planId,
    personId,
    client,
    (items, rev) =>
      room.broadcastOrderedSystemOp({
        kind: 'items',
        upserts: items.map(withoutLegacyThread),
        removed: [],
        rev,
      }),
  );
  return cards;
}

// A closed account's name off this plan (plan-anonymise.ts): the index's person purge, through the api.
export async function anonymise(
  room: PlanRoom,
  planId: string,
  personId: string,
  guestIds: readonly string[] = [],
): Promise<number> {
  room.bindPlan(planId);
  if (!planStarted(room, planId)) return 0;
  const changed = await anonymisePlan(room.requireEnv(), planId, personId, guestIds);
  // The owner may have been the one anonymised: the next grant reads the stored copy again.
  room.head.forget();
  if (changed > 0) console.info('[room] anonymised a closed account', { rows: changed });
  return changed;
}

// What another holder of a shared tab sent. A plan with nothing stored holds no tab, and makes no schema to say
// so.
export async function receiveShares(
  room: PlanRoom,
  planId: string,
  from: string,
  messages: ShareMessage[],
): Promise<ShareAnswer[]> {
  if (room.holdsNothing()) return messages.map(() => 'gone');
  room.bindPlan(planId);
  return planShares.receive(room.requireEnv(), planId, from, messages);
}

// The export door's `csv` and `comments` formats (liveworkspace/docs/specs/003-accounts/data-export.md,
// plan-export.ts): every board and Sheet as CSV, and every comment thread with its real authors. A plan never
// started is not found, and asking does not start it.
export async function exportTables(room: PlanRoom, planId: string): Promise<ExportTablesResult> {
  if (room.holdsNothing()) return { status: 'not_found' };
  room.bindPlan(planId);
  return exportPlanTables(room.requireEnv(), planId);
}

// A chart in another app reading this plan's Sheets (liveworkspace/docs/specs/004-index/sheet-sources.md): its Sheets
// for a picker, and one range of one, with a watch for the item that asked (sheet-source.ts, sheet-watchers.ts).
export function roomSheetWatches(room: PlanRoom): SheetWatches {
  return new SheetWatches(room.state.storage.sql, () =>
    room.roomEnv ? indexAppClient(room.roomEnv) : null,
  );
}

// Send to Plan's chips (sent-cards.ts): a sent card's column by name and whether it is done, read once a burst.
export function roomSentCards(room: PlanRoom): SentCards {
  return new SentCards(
    () => room.state.storage.sql,
    () => room.planId,
    async () => {
      const env = room.roomEnv;
      const planId = room.planId;
      return env && planId ? readCardPlaces(env, planId) : null;
    },
    () => (room.roomEnv ? indexAppClient(room.roomEnv) : null),
  );
}

// Back-links across plans (cross-plan-links.ts): each linked plan told over its room's RPC.
export function roomCrossPlanLinks(room: PlanRoom): CrossPlanLinks {
  return new CrossPlanLinks(
    () => room.roomEnv,
    () => room.planId,
    () => {
      const env = room.roomEnv;
      return env
        ? (plan, from, adds, removes) => planRoom(env, plan).crossPlanLinked(from, adds, removes)
        : null;
    },
  );
}

// View As Diagram's live diagrams (plan-views.ts): each view's board drawn again for its maker, read once a burst.
export function roomPlanViews(room: PlanRoom): PlanViews {
  return new PlanViews(
    () => room.state.storage.sql,
    () => room.planId,
    async (views) => {
      const env = room.roomEnv;
      const planId = room.planId;
      if (!env || !planId) return null;
      const items = await listItems(env, planId);
      const boards = new Map<string, Awaited<ReturnType<typeof readBoard>>>();
      const out = new Map<string, PlanGraph | null>();
      for (const view of views) {
        if (!boards.has(view.board))
          boards.set(view.board, await readBoard(env, planId, view.board));
        const board = boards.get(view.board);
        out.set(
          view.diagramId,
          board
            ? boardGraph(
                env,
                planId,
                { setup: board.setup, types: typesOf(board.head.itemTypes) },
                items,
                view.person,
                view.filtered,
              )
            : null,
        );
      }
      return out;
    },
    () => (room.roomEnv ? indexAppClient(room.roomEnv) : null),
  );
}

// An image uploaded for this plan becomes one it may serve (image-grants.ts): not a content write, so nothing is
// pushed to the index.
export function grantImageHere(room: PlanRoom, planId: string, imageId: string): void {
  room.bindPlan(planId);
  ensureSchema(room);
  recordImageGrant(room.state.storage.sql, planId, imageId, Date.now());
}

// An agent's upload URL for this plan (image-upload-tickets.ts): recorded, unless too many already wait.
export function mintUploadTicket(
  room: PlanRoom,
  planId: string,
  hash: string,
  ticket: UploadTicket,
): 'minted' | 'full' {
  room.bindPlan(planId);
  ensureSchema(room);
  return mintUploadTicketHere(room.state.storage.sql, planId, hash, ticket, Date.now());
}

// The ticket an upload URL's PUT names, taken once. A plan never started holds none, and asking does not start it.
export function takeUploadTicket(
  room: PlanRoom,
  planId: string,
  hash: string,
): UploadTicket | null {
  if (room.holdsNothing()) return null;
  room.bindPlan(planId);
  ensureSchema(room);
  return takeUploadTicketHere(room.state.storage.sql, planId, hash, Date.now());
}

// The owner and team a grant names, taken as the plan's own copy. A failure is logged, never the caller's: the next
// grant tries again.
export async function takeHeadHere(
  room: PlanRoom,
  grant: { owner?: string | null; team: string | null },
): Promise<void> {
  if (!room.roomEnv) return;
  try {
    await room.head.sync(grant);
  } catch (err) {
    console.warn('[room] owner and team not taken from the grant', { error: String(err) });
  }
}
