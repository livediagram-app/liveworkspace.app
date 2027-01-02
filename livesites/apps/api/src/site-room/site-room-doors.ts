// The bodies of the room's RPC doors (site-room.ts) that do more than one read: what the worker asks of a site
// (its routes, the Community post, the export door, copies, share links, a closed account). Each takes the room.
import { revokeLinkSessions } from '@liveworkspace/index-app/room/sessions/door';
import { AGENT_HEADERS } from '../changesets/front-door';
import { recordItemEditor, putAwayGate, itemAgentOf } from '@liveworkspace/index-app';
import { siteServesImage } from '../db/image-grants';
import { retainedImages } from '../db/image-refs';
import { siteHasTab } from '../db/tabs';
import { drawSite } from '../thumbnail';
import type {
  ExportCommentsResult,
  ExportTablesResult,
  ExportQuery,
  ExportResult,
} from '@liveworkspace/index-app';
import { siteShares, type ShareAnswer, type ShareMessage } from './tab-shares';
import { hasSiteSchema } from './site-schema';
import { exportSiteCopy, readSiteMeta, readSiteHead } from './site-content';
import {
  communityCheckDueAt,
  communityPostAuthor,
  openCommunityCode,
  readCommunityPost,
  type CommunityPost,
} from './community-post';
import type { CommunityListing, CopySource } from '../site-client';
import type { Copier } from '@liveworkspace/index-app';
import { notifySiteJoin } from '../email/notifications';
import { anonymiseSite } from './site-anonymise';
import { SITE_OUTBOX } from './site-outbox';
import { exportSiteFile } from './site-file';
import {
  addConnectedDesignTab,
  connectedTabArrival,
  removeConnectedDesignTab,
} from './connected-tab';
import type { ConnectedTabOutcome, DisconnectedTabOutcome } from '@liveworkspace/index-app';
import type { ConnectedTabWrite } from '@liveworkspace/index-client';
import { exportSiteComments } from './site-comments';
import { answerSiteRequest, isSiteCreate, type RouteIdentity } from './site-route';
import type { NewAnswer, Taken } from '../enquiries/enquiry-keeper';
import type { SiteRoom } from './site-room';
import { ensureSchema, noteWrite, planUpkeep } from './site-room-content';
import { clearPublished, type Cleared } from '../publish/clear-published';
import { siteRegistry } from '../publish/site-registry';
import type { RegistryApi } from '../publish/publish-service';
import type { AccessLevel } from '@livesites/api-schema';
import { getParticipant } from '../accounts/profiles';
import {
  SOMEONE,
  hearsEvent,
  queueApprovalGiven,
  queueEvent,
  roleOfLevel,
} from '@liveworkspace/automations/room';
import { sequenceMutation } from '@liveworkspace/index-app/room/sessions/order';
import { closeSessionsOfChangedLink } from '@liveworkspace/index-app/room/sessions/sockets';
import { clearAgentsFor } from '@liveworkspace/index-app/room/sessions/presence';
import { PUT_AWAY_ANSWERS } from '../responses';

// What the export door answers a drawing as.
const SVG_CONTENT_TYPE = 'image/svg+xml; charset=utf-8';

export async function route(
  room: SiteRoom,
  siteId: string,
  request: Request,
  identity: RouteIdentity,
): Promise<Response> {
  room.bindSite(siteId);
  const env = room.requireEnv();
  // Before the write counter is read: taking the owner and team is no edit.
  if (identity.grant?.item === siteId) {
    await room.takeHead(identity.grant);
    // A grant signed since the site was last put away says it is back (@liveworkspace/automations/room
    // standing.ts).
    // A grant from before the site was archived or trashed (an API token's, kept by its worker until it
    // lapses) is refused here, where every isolate's requests meet (Work Tracker 1323).
    const away = putAwayGate(await room.takeGrantStanding(identity.grant), PUT_AWAY_ANSWERS);
    if (away) return away;
  }
  // Before anything of the site is served or saved: its Contact forms have their rules (enquiries/form-moves.ts).
  if (room.storedSchema()) await meetForms(room);
  const community = await communityOf(room, siteId);
  const writesBefore = room.writes;
  const response = await answerSiteRequest(
    env,
    request,
    identity,
    (p) => room.state.waitUntil(p),
    community,
  );
  // A request that wrote is an edit by whoever asked: their History entry and a Most Used day
  // (@liveworkspace/index-app recordItemEditor). Reads, refusals and requests that changed nothing are not, nor is
  // the create, the site's making (isSiteCreate).
  if (response.ok && identity.owner && room.writes > writesBefore) {
    if (!isSiteCreate(request)) {
      const sql = room.state.storage.sql;
      recordItemEditor(
        (q, ...b) => sql.exec(q, ...b),
        SITE_OUTBOX,
        siteId,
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

// A form that can't be met now is met at the next request, or with its first answer: never the caller's failure.
async function meetForms(room: SiteRoom): Promise<void> {
  try {
    ensureSchema(room);
    await room.enquiries.meetSaved();
  } catch (error) {
    console.warn('[enquiries] forms not met', { siteId: room.siteId, error: String(error) });
  }
}

// Never makes a schema: a request for an id nothing has written finds no post.
export async function communityOf(
  room: SiteRoom,
  siteId: string,
): Promise<{ code: string; open: boolean } | null> {
  if (!room.storedSchema()) return null;
  const env = room.requireEnv();
  const post = await readCommunityPost(env);
  if (!post) return null;
  const meta = await readSiteMeta(env, siteId);
  return { code: post.shareCode, open: openCommunityCode(env, post, meta) === post.shareCode };
}

// The post when `code` is its link and it opens the site now; null otherwise.
async function openPost(
  room: SiteRoom,
  siteId: string,
  code: string,
): Promise<CommunityPost | null> {
  room.bindSite(siteId);
  if (!room.storedSchema()) return null;
  const env = room.requireEnv();
  const post = await readCommunityPost(env);
  if (!post || post.shareCode !== code) return null;
  const meta = await readSiteMeta(env, siteId);
  return openCommunityCode(env, post, meta) === code ? post : null;
}

// What a visitor through the site's Community post's open link is told of the post (docs/specs/025-community/
// community.md "Viewing a post's design"): its id at the service and who it shows as author.
export async function communityListing(
  room: SiteRoom,
  siteId: string,
  code: string,
): Promise<CommunityListing | null> {
  const post = await openPost(room, siteId, code);
  if (!post) return null;
  return { postId: post.postId, author: await communityPostAuthor(room.requireEnv(), post) };
}

// A copy through the site's Community post's link is named after the post (docs/specs/025-community/
// community.md "Viewing a post's design"): its title, when `code` is the post's open link. Null otherwise.
export async function communityPostTitle(
  room: SiteRoom,
  siteId: string,
  code: string,
): Promise<string | null> {
  return (await openPost(room, siteId, code))?.title ?? null;
}

// The site drawn for liveworkspace's previews (liveworkspace/docs/specs/006-media/previews.md "The export door"): the first tab or
// the one asked for, versioned by its last save. Stores nothing; the platform keeps and serves the picture.
export async function exportImage(
  room: SiteRoom,
  siteId: string,
  query: ExportQuery,
): Promise<ExportResult> {
  room.bindSite(siteId);
  // A site this object never held: nothing to draw, and no schema made just to say so.
  const sql = room.state.storage.sql;
  if (!hasSiteSchema((q) => sql.exec(q))) return { status: 'not_found' };
  const env = room.requireEnv();
  const { meta, savedAt } = await readSiteHead(env, siteId);
  if (!meta) return { status: 'not_found' };
  // Through the site's Community post's link it is the redacted drawing, and nothing while the post does not
  // open the site (docs/specs/025-community/community.md "Viewing a post's design").
  let community = false;
  if (query.code !== null) {
    const post = await readCommunityPost(env);
    if (post?.shareCode === query.code) {
      if (openCommunityCode(env, post, meta) !== query.code) return { status: 'not_found' };
      community = true;
    }
  }
  if (query.ifVersion === savedAt) return { status: 'unchanged', version: savedAt };
  if (query.tabId !== null && !(await siteHasTab(env, siteId, query.tabId))) {
    return { status: 'not_found' };
  }
  const svg = await drawSite(env, { id: siteId, name: meta.name }, query.tabId, {
    defer: (p) => room.state.waitUntil(p),
    community,
  });
  return svg === null
    ? { status: 'empty', version: savedAt }
    : { status: 'ok', body: svg, contentType: SVG_CONTENT_TYPE, version: savedAt };
}

// The export door's `file` format (liveworkspace/docs/specs/005-drive/drive.md "Contracts > The apps", site-file.ts): the
// site's whole envelope, its last save as the version, unread when the caller holds that save.
export async function exportFile(
  room: SiteRoom,
  siteId: string,
  query: ExportQuery,
): Promise<ExportResult> {
  room.bindSite(siteId);
  const sql = room.state.storage.sql;
  if (!hasSiteSchema((q) => sql.exec(q))) return { status: 'not_found' };
  return exportSiteFile(room.requireEnv(), siteId, query.ifVersion);
}

// The export door's `comments` format (liveworkspace/docs/specs/003-accounts/data-export.md "The apps' doors",
// site-comments.ts): every thread in the site with its real authors, for the data export. A site never started
// is not found, and asking does not start it.
export async function exportComments(
  room: SiteRoom,
  siteId: string,
): Promise<ExportCommentsResult> {
  room.bindSite(siteId);
  const sql = room.state.storage.sql;
  if (!hasSiteSchema((q) => sql.exec(q))) return { status: 'not_found' };
  return exportSiteComments(room.requireEnv(), siteId);
}

// The published site's counts (docs/specs/040-publishing/site-dashboard.md). A room with nothing stored, one never used
// or purged, takes none: a count that arrives after its site was deleted never brings it back.
function countsOf(room: SiteRoom, siteId: string) {
  room.bindSite(siteId);
  if (!room.storedSchema()) return null;
  ensureSchema(room);
  return room.visits;
}

/** Deletes the published files of a site long unpublished. A room with nothing stored has only the files to go. */
export async function clearPublishedFiles(room: SiteRoom, siteId: string): Promise<Cleared> {
  room.bindSite(siteId);
  const stored = room.storedSchema();
  if (stored) ensureSchema(room);
  const env = room.requireEnv();
  const registry = siteRegistry(env) as unknown as RegistryApi | null;
  if (!registry || !env.SITES_BUCKET) return 'kept';
  const done = await clearPublished(siteId, {
    registry,
    bucket: env.SITES_BUCKET,
    db: stored ? env.SITE_DB : null,
  });
  // An open editor's Publish panel offers no Roll Back to what has gone.
  if (done === 'cleared') env.PUBLISH_CHANGED?.();
  return done;
}

export async function recordVisits(
  room: SiteRoom,
  siteId: string,
  pages: unknown[],
): Promise<void> {
  const counts = countsOf(room, siteId);
  if (!counts) return;
  counts.record(pages);
  // What is kept is dropped in time by the daily upkeep, so a site with counts always has one coming.
  planUpkeep(room);
}

// A visitor's answer. A room with nothing stored is a site deleted for good: nothing is kept, so nobody is thanked.
export async function takeEnquiry(
  room: SiteRoom,
  siteId: string,
  answer: NewAnswer,
): Promise<Taken | 'gone'> {
  return countsOf(room, siteId) ? room.enquiries.take(answer) : 'gone';
}

export async function enquiryKept(room: SiteRoom, siteId: string, id: string): Promise<boolean> {
  return countsOf(room, siteId) !== null && room.enquiries.store.has(id);
}

/** The counts as tables, for Download Your Data. */
export async function exportTables(room: SiteRoom, siteId: string): Promise<ExportTablesResult> {
  const counts = countsOf(room, siteId);
  return counts ? { status: 'ok', tables: counts.tables() } : { status: 'not_found' };
}

// The index's reverse write of a connected tab (connected-tab.ts): appended at the end of the tab bar, and everyone
// with the site open sees it arrive, as an ordered system op a blipped socket replays.
export async function addConnectedTab(
  room: SiteRoom,
  siteId: string,
  write: ConnectedTabWrite,
): Promise<ConnectedTabOutcome> {
  room.bindSite(siteId);
  const sql = room.state.storage.sql;
  if (!hasSiteSchema((q) => sql.exec(q))) return 'not_found';
  const env = room.requireEnv();
  const outcome = await addConnectedDesignTab(env, siteId, write);
  if (typeof outcome === 'object' && outcome.made) {
    const op = await connectedTabArrival(env, siteId);
    if (op) sequenceMutation(room, 'system', op);
  }
  return outcome;
}

// Connect as tabs: a linked tab whose pair was removed in the other file, removed here, and everyone with the item
// open sees it go.
export async function removeConnectedTab(
  room: SiteRoom,
  siteId: string,
  connectionId: string,
): Promise<DisconnectedTabOutcome> {
  room.bindSite(siteId);
  const sql = room.state.storage.sql;
  if (!hasSiteSchema((q) => sql.exec(q))) return 'not_found';
  const env = room.requireEnv();
  const outcome = await removeConnectedDesignTab(env, siteId, connectionId);
  if (outcome === 'removed') {
    const op = await connectedTabArrival(env, siteId);
    if (op) sequenceMutation(room, 'system', op);
  }
  return outcome;
}

export async function servesImage(
  room: SiteRoom,
  siteId: string,
  imageId: string,
  onlyTabId: string | null,
): Promise<boolean> {
  room.bindSite(siteId);
  return siteServesImage(room.requireEnv(), siteId, imageId, onlyTabId);
}

// Of `ids`, those a kept snapshot of the site still names (db/image-refs.ts retainedImages): the unused offer's
// check of what only the room knows. An id nothing has written holds none.
export async function retainedImagesOf(
  room: SiteRoom,
  siteId: string,
  ids: string[],
): Promise<string[]> {
  room.bindSite(siteId);
  if (ids.length === 0 || !room.storedSchema()) return [];
  return retainedImages(room.requireEnv(), siteId, ids);
}

// The source side of a copy, for whoever copies (site-content.ts exportSiteCopy): anyone but the owner takes
// the comments as the tab read serves them to them; a copy through the site's open Community post's link takes it
// without its comments or the people on its actions (docs/specs/025-community/community.md). `community` says
// which, so the copy is counted toward the post.
export async function exportCopy(
  room: SiteRoom,
  siteId: string,
  onlyTabId: string | null,
  copier: Copier | null,
): Promise<CopySource | null> {
  room.bindSite(siteId);
  const env = room.requireEnv();
  const post = copier?.code ? await communityOf(room, siteId) : null;
  const community = post !== null && post.open && post.code === copier?.code;
  // The rules go with a copy the site's own people make, never one made through a share link or a Community
  // post: the rules are an Editor's of the whole site, and may name addresses
  // (docs/specs/013-workspace/automations.md).
  const withRules = !community && !copier?.code;
  if (room.storedSchema()) await meetForms(room);
  const copy = await exportSiteCopy(
    env,
    siteId,
    onlyTabId,
    copier?.by ?? null,
    community,
    withRules,
  );
  return copy ? { copy, community } : null;
}

// Share links the index revoked: each one's sessions hear it and end now, as the worker's own revoke does.
export function revokeCodes(
  room: SiteRoom,
  siteId: string,
  codes: string[],
  reason: 'revoked' | 'rescoped' = 'revoked',
): Promise<number> {
  room.bindSite(siteId);
  return revokeLinkSessions(room, codes, reason, {
    broadcastSystemOp: (op) => room.broadcastSystemOp(op),
    closeSessionsOfChangedLink: (op) => closeSessionsOfChangedLink(room, op),
    clearAgentsFor: (op) => clearAgentsFor(room, op),
  });
}

// Someone opened the site through a share link for the first time: the owner hears of it (email/notifications.ts
// notifySiteJoin), off the caller's path. A site never started has no owner to tell.
export async function joined(
  room: SiteRoom,
  siteId: string,
  personId: string,
  level?: AccessLevel,
): Promise<void> {
  room.bindSite(siteId);
  const env = room.requireEnv();
  const meta = await readSiteMeta(env, siteId);
  if (!meta) return;
  room.state.waitUntil(
    notifySiteJoin(
      env,
      { id: siteId, ownerId: meta.ownerId, name: meta.name, teamId: meta.teamId },
      personId,
    ),
  );
  // Someone Joined (docs/specs/013-workspace/automations.md): the same first time in through a link.
  if (hearsEvent(env, 'joined')) {
    const who = await getParticipant(env, personId);
    queueEvent(env, {
      id: `joined:${personId}`,
      kind: 'joined',
      at: Date.now(),
      by: { id: personId, name: who?.name ?? SOMEONE.name, color: who?.color ?? SOMEONE.color },
      role: roleOfLevel(level),
    });
  }
}

// Someone asked for access to the site (the index's `access_requested` notice): Access Requested, for the rules
// that hear it. A site never started has none, and is not started to say so.
export function accessRequested(
  room: SiteRoom,
  siteId: string,
  requester: { id: string; name: string | null; requestId?: string },
): void {
  room.bindSite(siteId);
  if (!room.storedSchema()) return;
  ensureSchema(room);
  queueEvent(room.requireEnv(), {
    id: `access:${requester.requestId ?? requester.id}`,
    kind: 'access_requested',
    at: Date.now(),
    by: { id: requester.id, name: requester.name?.trim() || SOMEONE.name, color: SOMEONE.color },
  });
}

// Its approval request closed as approved (the index's `approval_given` notice): Approval Given, for the rules that
// hear it. One never started has none, and is not started to say so.
export function approvalGiven(
  room: SiteRoom,
  siteId: string,
  given: { approvalId: string; approverId: string; approverName: string | null },
): void {
  room.bindSite(siteId);
  if (!room.storedSchema()) return;
  ensureSchema(room);
  queueApprovalGiven(room.requireEnv(), given);
}

// A closed account's name off this site (site-anonymise.ts): the index's person purge, through the api.
export async function anonymise(
  room: SiteRoom,
  siteId: string,
  personId: string,
  guestIds: readonly string[] = [],
): Promise<number> {
  room.bindSite(siteId);
  // A site never started (or purged) holds nothing of anyone: read its storage as it is, without making the
  // schema and design row a first query would.
  const sql = room.state.storage.sql;
  const started =
    sql.exec(`SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'site'`).toArray()
      .length > 0 &&
    sql.exec('SELECT 1 FROM site WHERE id = ? AND created_at > 0', siteId).toArray().length > 0;
  if (!started) return 0;
  const changed = await anonymiseSite(room.requireEnv(), siteId, personId, guestIds);
  countsOf(room, siteId)?.forgetPeople([personId, ...guestIds]);
  room.enquiries.store.forgetPeople([personId, ...guestIds]);
  // The owner may have been the one anonymised: the next grant reads the stored copy again.
  room.head.forget();
  if (changed > 0) console.info('[room] anonymised a closed account', { rows: changed });
  return changed;
}

// What another holder of a shared tab sent. A site with nothing stored holds no tab, and makes no schema to say
// so.
export async function receiveShares(
  room: SiteRoom,
  siteId: string,
  from: string,
  messages: ShareMessage[],
): Promise<ShareAnswer[]> {
  const sql = room.state.storage.sql;
  if (room.siteId === null && !hasSiteSchema((q) => sql.exec(q))) return messages.map(() => 'gone');
  room.bindSite(siteId);
  return siteShares.receive(room.requireEnv(), siteId, from, messages);
}
