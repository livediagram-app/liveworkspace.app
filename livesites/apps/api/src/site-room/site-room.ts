import { spendAskIn } from '@liveworkspace/ask/server';
import { ItemDb, type ItemHeadSync, sharesDueAt, ShareSchedule } from '@liveworkspace/index-app';
import { roomTier } from '@liveworkspace/automations/room';
import type { ItemTier } from '@liveworkspace/subscription';
import { type PutAwayRefusal, tellSourceChanged } from '@liveworkspace/index-app';
import type {
  AutomationStepAnswer,
  AutomationStepDoorCall,
  ShownChange,
  SourceChange,
} from '@liveworkspace/index-client';
import { DurableObject } from 'cloudflare:workers';
import { grantOwnImages } from '../db/image-grants';
import { ROOM_PING, ROOM_PONG, type AccessLevel } from '@livesites/api-schema';
import { RoomParticipantWrites } from '../room-participant';
import { RoomLedgerStore } from '@liveworkspace/api-kit/room-ledger-store';
import {
  ledgerKey,
  ledgerPrefix,
  recordInLedger,
  tabLedgerFrom,
  type TabLedger,
} from '@livesites/design';
import { RoomSelectionStore } from '@liveworkspace/api-core/room-selections';
import { agentPresenceLog, RoomAgentPresence } from '@liveworkspace/api-kit/room-agent-presence';
import { armRoomAlarm } from '@liveworkspace/api-kit/room-alarm';
import type { Env, SiteEnv, ServerMessage } from '../types';
import { type LoggedOp } from '../site-room-rules';
import { ROOM_ELEMENT_RULES } from '../room-element-rules';
import { createRoomElementGate } from '@liveworkspace/api-kit/room-element-ops';
import { type InternalRoom } from '../room-internal';
import { readSessionAttachment, type SessionAttachment } from '../room-session';
import { siteHasTab } from '../db/tabs';
import type {
  ExportCommentsResult,
  ExportTablesResult,
  ExportQuery,
  ExportResult,
} from '@liveworkspace/index-app';
import { siteShares, type ShareAnswer, type ShareMessage, type SharedTabCopy } from './tab-shares';
import { hasSiteSchema } from './site-schema';
import {
  importSiteCopy,
  readSiteItemOutline,
  type SiteCopy,
  type SiteItemOutline,
  takeSiteTitle,
} from './site-content';
import type { CommunityListing, CopySource } from '../site-client';
import type { Copier } from '@liveworkspace/index-app';
import { importSiteFile, type SiteFileImport } from './site-file';
import type { ConnectedTabOutcome, DisconnectedTabOutcome } from '@liveworkspace/index-app';
import type { ConnectedTabWrite } from '@liveworkspace/index-client';
import { type RouteIdentity } from './site-route';
import {
  MAINTENANCE_KEY,
  restoreContentState,
  ensureSchema,
  noteWrite,
  drain,
  drainShares,
  drainIndex,
  maintain,
  checkCommunity,
  purge,
} from './site-room-content';
import {
  route,
  communityOf,
  communityListing,
  communityPostTitle,
  exportImage,
  exportFile,
  exportComments,
  exportTables,
  takeEnquiry,
  enquiryKept,
  clearPublishedFiles,
  recordVisits,
  addConnectedTab,
  removeConnectedTab,
  servesImage,
  retainedImagesOf,
  exportCopy,
  revokeCodes,
  joined,
  accessRequested,
  approvalGiven,
  anonymise,
  receiveShares,
} from './site-room-doors';
import { renewGrant, acceptSession, roomFetch, type SessionArgs } from './site-room-grants';
import { broadcastSystemOp, restoreOrder } from '@liveworkspace/index-app/room/sessions/order';
import { checkGrants, nextGrantDue } from '@liveworkspace/index-app/room/sessions/grants';
import {
  broadcastFramed,
  closeAllReverted,
  sendToPresenceFramed,
} from '@liveworkspace/index-app/room/sessions/sockets';
import { webSocketMessage } from './site-room-frames';
import { localNamespace, roomHead, roomParticipantWrites, roomInternal } from './site-room-wiring';
import {
  broadcastPresence,
  dropSession,
  roomPeople,
} from '@liveworkspace/index-app/room/sessions/presence';
import { FRAME_RULES } from './site-room-presence';
import type { ItemStanding } from '@liveworkspace/index-client';
import {
  incomingItemHook,
  itemEmailOptOut,
  type CollabWatch,
  type HookAnswer,
  type HookCall,
  type ItemEngine,
  type ItemStandingKeeper,
  type StandingGrant,
} from '@liveworkspace/automations/room';
import { runRoomAutomations } from '@liveworkspace/automations/room';
import {
  automationDoors,
  newCollabWatch,
  newSiteAutomations,
  newSiteSources,
  newStanding,
  newTimedChanges,
} from './automations/site-automations';
import type { TimedChanges } from '../publish/timed/timed-changes';
import { itemAutomationStep } from './automations/cross-app-door';
import {
  noteWaiting,
  shownChanged,
  SITE_SOURCES_KEY,
  type SiteSources,
} from './automations/site-sources';
import { Enquiries, type NewAnswer, type Taken } from '../enquiries/enquiry-keeper';
import { roomVisitStore, type VisitStore } from '../visits/visit-store';
import type { Cleared } from '../publish/clear-published';
import { newNotedSources } from '../connected/source-people';
import { LinkChanges } from '@liveworkspace/api-kit/room-link-changes';
import type { IsOwnId } from '@liveworkspace/api-kit/hidden-people';

// One SQLite-backed Durable Object per site id (docs/specs/015-api/api.md "Storage" and "Realtime model"). It is
// two things at once:
//
//   - The site's content: tabs (with their stats), image references and grants
//     and the changeset log, in its own SQLite (site-schema.ts), which the content modules reach as
//     `env.SITE_DB` (index-app item-db.ts). Every API request about the site runs here (`route`,
//     site-route.ts), so a save is one call to this object and one SQLite transaction. What the index's cross-design reads need (the
//     Inbox, the listing summary, History) and the media service's references are pushed from the outbox on
//     idle (site-outbox.ts).
//   - The realtime room: connected WebSockets and their identity, presence, and the ordered op stream. It
//     classifies each op by kind, orders mutations (seq within an epoch, kept in storage), rewrites comment
//     authors, and keeps collaboration state (the ledger). Payloads stay `op: unknown` so the editor can evolve
//     its vocabulary without changing the room. Two edits to the same element are last-writer-wins in room order.
//
// Duration cost: the object is billed while it runs a request or an alarm, not while sockets idle (hibernation,
// below). Content requests and preview drawings now run here rather than in the worker, so a site with heavy
// API traffic keeps its object awake for that traffic; an idle design costs nothing.
//
// WebSocket HIBERNATION (why this shape): sockets are accepted via
// `state.acceptWebSocket()` and events arrive through the class-level
// `webSocketMessage` / `webSocketClose` / `webSocketError` handlers
// instead of per-socket `addEventListener`. That lets the runtime evict
// the DO from memory between messages while keeping every client's
// WebSocket open: an idle room (people connected, nobody moving a
// cursor) stops accruing duration billing instead of pinning the DO
// for the life of the longest session. The trade-offs this forces:
//
//   - Per-session state must survive eviction, so it lives in each
//     socket's serialized attachment (see SessionAttachment below),
//     not in an in-memory Map keyed by socket.
//   - Anything left in memory silently resets when the DO hibernates
//     and wakes (the constructor re-runs). Only `opRates` lives there,
//     and that reset is deliberately acceptable: see its comment.
//   - The keepalive is a `setWebSocketAutoResponse` pair (ROOM_PING answered
//     with ROOM_PONG, room-messages.ts): the runtime answers it without waking
//     the DO, so a client can learn its socket is still alive (or find out it
//     died silently, a laptop asleep or a NAT that dropped the connection)
//     without costing the room a wake per ping.

// How long the outbox waits after a write before it pushes, the least gap between two pushes, and the retry after a
// failed one: @liveworkspace/index-app's (outbox.ts), the same for every app's items.
export { MAINTENANCE_EVERY_MS } from './site-room-content';

// The collaboration ledger: this product's pure module (collab-ledger.ts) on the shared store
// (liveworkspace/docs/specs/002-architecture/architecture.md "A room's collaboration ledger").
type LedgerEntry = NonNullable<Parameters<typeof recordInLedger>[0]>;
const LEDGER_RULES = { ledgerKey, ledgerPrefix, recordInLedger, tabLedgerFrom };

export class SiteRoom extends DurableObject<Env> {
  // What the sibling modules (site-room-*.ts) act on is public to them; nothing outside this folder reaches in.
  // The object's state under the name the room's code has always used for it (`this.ctx` is the same).
  state: DurableObjectState;
  // Per-session op-rate window (sliding 1s) so one connected peer can't
  // flood the room. Legit cursor / laser / edit ops are client-throttled
  // well under the cap; over-cap ops are silently dropped, not a
  // disconnect, so a brief burst just thins rather than kicking the peer.
  //
  // Deliberately in-memory (NOT in the attachment): hibernation resets it,
  // which merely re-opens a fresh 1s window on wake: the cap is a flood
  // gate, not an accounting ledger, and a flood keeps the DO awake anyway
  // so the window never resets mid-flood. Persisting it would add an
  // attachment write per frame for nothing. Entries are cleaned on
  // close / error / dead-send so the map can't leak across a long-lived
  // in-memory period.
  opRates: Map<WebSocket, { count: number; windowStart: number }> = new Map();

  // Ordering state for reconnect catch-up (docs/specs/012-collaboration/realtime-conflict-resolution.md, Level 1).
  //
  // `epoch` + `seq` are PERSISTED (docs/specs/012-collaboration/resync-without-reload.md); `opLog` is not. This split used
  // to be "all three in memory", on the reasoning that a hibernation wake
  // only ever forces a resync, which is safe and rare. The first half held;
  // the second didn't. Hibernation is routine (it's the whole point of the
  // WebSocket Hibernation API), so every wake minted a fresh epoch, and any
  // client that reconnected afterwards mismatched and resynced. Live
  // telemetry had `RealtimeResync` as the single most common client error.
  //
  // With both values restored on wake, a client that reconnects fully
  // caught-up matches the epoch AND satisfies `lastSeq >= this.seq`, so it
  // gets an empty delta instead of a resync. The cost is one storage write
  // per mutation op, which is dwarfed by the fan-out broadcast beside it.
  //
  // `opLog` stays in memory: it's a replay buffer, and a client that fell
  // behind across a wake genuinely did miss ops it can no longer be sent.
  // `floor` in sendCatchup already reports an empty log honestly, so that
  // client still resyncs, correctly, and now only when it really must.
  seq = 0;
  opLog: LoggedOp[] = [];
  // Stable for the life of the room, not per DO instantiation. Scopes seq
  // numbers: a client compares the epoch on an incoming op against the last
  // it saw to know whether the room restarted (seq reset) versus advanced.
  epoch: string = crypto.randomUUID();
  // The collaboration ledger (docs/specs/012-collaboration/collab-race-hardening.md phase 3); see room-ledger-store.
  ledger: RoomLedgerStore<LedgerEntry, TabLedger>;
  // Each session's selection, for the api's held check (room-selections.ts).
  selections: RoomSelectionStore;
  // Agent presence entries (docs/specs/024-agents/agent-presence.md "Presence").
  agents: RoomAgentPresence;

  // The env the site's code runs with here: the worker's bindings, its own SQLite as `SITE_DB`, and a
  // SITE_ROOM that answers this site's own id with this object (no hop). Undefined only for a unit test that
  // builds a room from a fake state alone; then the content and telemetry paths are skipped.
  roomEnv: SiteEnv | undefined;
  // The site's SQLite behind the D1 surface (@liveworkspace/index-app item-db.ts).
  readonly db: ItemDb;
  // The site this object is, from the first call that names it (every RPC and room join does).
  siteId: string | null = null;
  schemaReady = false;
  siteRowReady = false;
  // The outbox's next push (null: nothing pending), and the last one.
  flushAt: number | null = null;
  // The next send to the other holders of its shared tabs (tab-shares.ts): on idle, not held to the outbox's once a
  // minute, since it is a call to another site rather than a push.
  readonly shares = new ShareSchedule(() =>
    this.schemaReady ? sharesDueAt(this.state.storage.sql) : null,
  );
  lastFlushAt = 0;
  // Content writes so far (noteWrite), so route() can tell a request that wrote from one that didn't.
  writes = 0;
  // Whether a rule tried to publish in this wake, so the sessions hear once its run is written (alarm).
  rulesPublished = false;
  // The next daily upkeep (persisted, so a wake keeps the day).
  maintenanceAt: number | null = null;
  // When the site's Community post next asks where it stands (null: no post).
  communityAt: number | null = null;
  // Where the site stands at the index: while it is archived or in the Trash its rules hear nothing and nothing
  // of theirs wakes it.
  readonly standing: ItemStandingKeeper;
  // The site's Automations (automations/; docs/specs/013-workspace/automations.md): its rules, what they hear,
  // and what waits to run on the alarm.
  readonly automations: ItemEngine;
  // The item's tier (liveworkspace/docs/specs/019-subscription/subscription.md "Who pays for an item"): what its
  // Automations allow and spend, read from its owner. With Pro off it asks nothing and every limit is the legacy one.
  readonly tier: ItemTier;
  // The comment and action triggers' watch over each tab's threads.
  readonly collab: CollabWatch;
  // What the site asks the index to tell it of, for the rules that hear connected content change.
  readonly sources: SiteSources;
  // What the site's rules have up on the published site, and when each comes down.
  readonly timed: TimedChanges;
  // What visitors sent through its Contact forms, and when one next needs the room awake.
  readonly enquiries: Enquiries;
  // Who a connected source came from, noted from the live ops before anyone has saved it (connected/source-people.ts).
  readonly noted = newNotedSources();
  // The published site's counts (docs/specs/040-publishing/site-dashboard.md "What is kept").
  readonly visits: VisitStore;

  // The tab write queue. Every write this room makes to this site's tabs
  // runs through here ONE AT A TIME. A Durable Object only serialises the
  // synchronous parts of its handlers: while one write is awaiting D1, the
  // runtime happily starts the next request, and two read-modify-writes of the
  // same row would be exactly the race that loses one of the two writes.
  // In memory because a queue only matters while requests are in flight; a
  // hibernation wake has none.
  // Blueprint SR2: a Participant's writes, one at a time per site.
  private tabWriteQueue: Promise<unknown> = Promise.resolve();
  // The surface the api worker's internal endpoints act on (room-internal.ts).
  readonly internal: InternalRoom;
  // A Participant's content and answers (docs/specs/013-workspace/share-roles.md), see room-participant.ts.
  participantWrites: RoomParticipantWrites;
  // The site's owner and team, kept from every grant the room is handed (a socket's ticket, a renewal, an API
  // request's grant), so a guest's merge into an account or a move to another team reaches the site's emails,
  // pushes and alarm (@liveworkspace/index-app item-head.ts).
  readonly head: ItemHeadSync;
  // The element gate (@liveworkspace/api-kit/room-element-ops, docs/specs/015-api/blueprints/room-element-ops.md):
  // one per room instance, so its bounded log is per room. Answers a refused op to its sender alone.
  readonly elementGate = createRoomElementGate(ROOM_ELEMENT_RULES);
  // A socket's tab scope. Read from the attachment, so it survives
  // hibernation; fixed for the life of the session (a rescoped link closes
  // its sessions), so it is read once per socket and kept here: every op
  // frame asks it of every recipient, and a cursor stream in a full room
  // made that a structured-clone read per peer per packet. Lost with the
  // object when the room hibernates, and read again on the next frame.
  readonly scopes = new WeakMap<WebSocket, string | null>();
  // A Viewer socket's own ids (null for anyone who reads every id), kept per socket for the same reason
  // (docs/specs/013-workspace/share-roles.md "Ids a Viewer sees"; viewerOf).
  readonly viewers = new WeakMap<WebSocket, IsOwnId | null>();
  // When each share link last changed, so a socket still joining on a grant signed before it is turned away
  // (@liveworkspace/api-kit/room-link-changes, docs/specs/013-workspace/tab-scoped-share-links.md).
  readonly linkChanges = new LinkChanges();

  constructor(state: DurableObjectState, env?: Env) {
    super(state, env as Env);
    this.state = state;
    this.visits = roomVisitStore(state.storage);
    this.db = new ItemDb(state.storage.sql, {
      transaction: (fn) => state.storage.transactionSync(fn),
      ensureSchema: () => ensureSchema(this),
      onWrite: () => noteWrite(this),
    });
    this.standing = newStanding(this);
    this.automations = newSiteAutomations(this);
    this.collab = newCollabWatch(this);
    this.sources = newSiteSources(this);
    this.timed = newTimedChanges(this);
    this.enquiries = new Enquiries(this);
    this.roomEnv = env
      ? {
          ...env,
          SITE_DB: this.db.asD1(),
          AUTOMATIONS: this.automations,
          COLLAB: this.collab,
          SITE_ROOM: localNamespace(this, env.SITE_ROOM),
          ROOM_PEOPLE: () => roomPeople(this),
          SNAPSHOT_REVERTED: () => closeAllReverted(this, this.ledger),
          PUBLISH_CHANGED: () => this.broadcast({ kind: 'publish-changed' }),
          VISITS: this.visits,
          TIMED: this.timed,
          ENQUIRIES: this.enquiries,
        }
      : undefined;
    this.tier = roomTier({
      app: 'livesites.app',
      env: () => this.roomEnv ?? null,
      sql: () => this.state.storage.sql,
      ready: () => this.schemaReady,
      table: 'site',
      id: () => this.siteId,
      defer: (work) => this.state.waitUntil(work),
    });
    this.ledger = new RoomLedgerStore(state.storage, LEDGER_RULES);
    this.head = roomHead(this);
    this.participantWrites = roomParticipantWrites(this);
    this.internal = roomInternal(this);
    this.selections = new RoomSelectionStore(state.storage);
    // The keepalive (see the hibernation notes above): answered by the runtime, never by this class. Absent from a
    // test double of the state, and from a runtime without the hibernation API.
    if (typeof WebSocketRequestResponsePair !== 'undefined')
      state.setWebSocketAutoResponse?.(new WebSocketRequestResponsePair(ROOM_PING, ROOM_PONG));
    this.agents = new RoomAgentPresence(
      state.storage,
      () => Date.now(),
      () => crypto.randomUUID(),
    );
    // Restore before any request can observe `epoch`/`seq`. A wake re-runs
    // the constructor, so without this gate a socket could be handed the
    // freshly-minted field values above and defeat the whole point.
    void state.blockConcurrencyWhile(async () => {
      await restoreOrder(this);
      for (const r of await this.agents.restore()) agentPresenceLog('expired', r);
      this.standing.restore(await state.storage.get(this.standing.key));
      restoreContentState(this, await state.storage.get<number>(MAINTENANCE_KEY));
      this.sources.restore(await state.storage.get(SITE_SOURCES_KEY));
      this.timed.restore();
      this.enquiries.rearm();
      this.armAlarm();
    });
  }

  // ---------- The site's content --------------------------------------------------------------------------

  // Every call names its site; an object answers for one site only.
  bindSite(siteId: string): void {
    if (this.siteId === null) this.siteId = siteId;
    else if (this.siteId !== siteId) throw new Error('design id does not match this object');
  }

  drain(): Promise<void> {
    return drain(this);
  }

  // ---------- RPC: what the worker asks of a site (site-client.ts) -------------------------------------------

  async outline(siteId: string): Promise<SiteItemOutline> {
    this.bindSite(siteId);
    return readSiteItemOutline(this.requireEnv(), siteId);
  }

  route(siteId: string, request: Request, identity: RouteIdentity): Promise<Response> {
    return route(this, siteId, request, identity);
  }

  // The site's Community post's link as the doors read it: its code, and whether it opens the site now
  // (community-post.ts openCommunityCode). Null for a site with no post.
  async community(siteId: string): Promise<{ code: string; open: boolean } | null> {
    this.bindSite(siteId);
    return communityOf(this, siteId);
  }

  communityListing(siteId: string, code: string): Promise<CommunityListing | null> {
    return communityListing(this, siteId, code);
  }

  communityPostTitle(siteId: string, code: string): Promise<string | null> {
    return communityPostTitle(this, siteId, code);
  }

  // Whether this object's SQLite holds a site schema: an id nothing has written answers no post.
  storedSchema(): boolean {
    const sql = this.state.storage.sql;
    return this.schemaReady || (!!sql && hasSiteSchema((q) => sql.exec(q)));
  }

  exportImage(siteId: string, query: ExportQuery): Promise<ExportResult> {
    return exportImage(this, siteId, query);
  }

  exportFile(siteId: string, query: ExportQuery): Promise<ExportResult> {
    return exportFile(this, siteId, query);
  }

  // The host's totals (site-room-doors.ts).
  recordVisits(siteId: string, pages: unknown[]): Promise<void> {
    return recordVisits(this, siteId, pages);
  }

  // One visitor's answer to a Contact form, kept before they are thanked (enquiries/enquiry-keeper.ts), and whether
  // one is kept already.
  takeEnquiry(siteId: string, answer: NewAnswer): Promise<Taken | 'gone'> {
    return takeEnquiry(this, siteId, answer);
  }

  enquiryKept(siteId: string, id: string): Promise<boolean> {
    return enquiryKept(this, siteId, id);
  }

  // The daily run's: its published files go, 30 days after it was unpublished (publish/clear-published.ts).
  clearPublished(siteId: string): Promise<Cleared> {
    return clearPublishedFiles(this, siteId);
  }

  exportTables(siteId: string): Promise<ExportTablesResult> {
    return exportTables(this, siteId);
  }

  exportComments(siteId: string): Promise<ExportCommentsResult> {
    return exportComments(this, siteId);
  }

  // A new site from a Drive file (routes/internal-file.ts read it): its tabs land as a copy's do, and it starts as
  // its owner's.
  async importFile(siteId: string, file: SiteFileImport): Promise<void> {
    this.bindSite(siteId);
    await importSiteFile(this.requireEnv(), siteId, file);
  }

  addConnectedTab(siteId: string, write: ConnectedTabWrite): Promise<ConnectedTabOutcome> {
    return addConnectedTab(this, siteId, write);
  }

  removeConnectedTab(siteId: string, connectionId: string): Promise<DisconnectedTabOutcome> {
    return removeConnectedTab(this, siteId, connectionId);
  }

  async hasTab(siteId: string, tabId: string): Promise<boolean> {
    this.bindSite(siteId);
    return siteHasTab(this.requireEnv(), siteId, tabId);
  }

  servesImage(siteId: string, imageId: string, onlyTabId: string | null): Promise<boolean> {
    return servesImage(this, siteId, imageId, onlyTabId);
  }

  retainedImages(siteId: string, ids: string[]): Promise<string[]> {
    return retainedImagesOf(this, siteId, ids);
  }

  // A Participant's placement claim (routes/images.ts checked the caller may add to the site): the images of `ids`
  // that `personId` uploaded are granted here (db/image-grants.ts grantOwnImages). Answers how many.
  async grantOwnImages(siteId: string, ids: string[], personId: string): Promise<number> {
    this.bindSite(siteId);
    return grantOwnImages(this.requireEnv(), ids, personId, Date.now());
  }

  exportCopy(
    siteId: string,
    onlyTabId: string | null,
    copier: Copier | null,
  ): Promise<CopySource | null> {
    return exportCopy(this, siteId, onlyTabId, copier);
  }

  async importCopy(siteId: string, copy: SiteCopy): Promise<void> {
    this.bindSite(siteId);
    await importSiteCopy(this.requireEnv(), siteId, copy);
  }

  // The index's new name for the site (the title door): taken when it holds another; the name written, or null.
  async takeTitle(siteId: string, title: string): Promise<string | null> {
    this.bindSite(siteId);
    return takeSiteTitle(this.requireEnv(), siteId, title);
  }

  revokeCodes(
    siteId: string,
    codes: string[],
    reason: 'revoked' | 'rescoped' = 'revoked',
  ): Promise<number> {
    return revokeCodes(this, siteId, codes, reason);
  }

  joined(siteId: string, personId: string, level?: AccessLevel): Promise<void> {
    return joined(this, siteId, personId, level);
  }

  // Someone asked for access to the site (the index's notice): the rules that hear it (site-room-doors.ts).
  async accessRequested(
    siteId: string,
    requester: { id: string; name: string | null; requestId?: string },
  ): Promise<void> {
    accessRequested(this, siteId, requester);
  }

  // Its approval request closed as approved (the index's notice): the rules that hear it.
  async approvalGiven(
    siteId: string,
    given: { approvalId: string; approverId: string; approverName: string | null },
  ): Promise<void> {
    approvalGiven(this, siteId, given);
  }

  // Something the site shows from another app changed (the index's notice): the rules that hear it.
  shownChanged(siteId: string, change: ShownChange): Promise<void> {
    return shownChanged(this, siteId, change);
  }

  // A step from another app's rule: Publish a Site (automations/cross-app-door.ts).
  automationStep(siteId: string, call: AutomationStepDoorCall): Promise<AutomationStepAnswer> {
    return itemAutomationStep(this, siteId, call);
  }

  // ---------- RPC: Automations' doors (@liveworkspace/automations/room doors.ts, standing.ts) --------------------

  // An Incoming Webhook call to one rule, proved by the rule's secret.
  incomingHook(siteId: string, ruleId: string, call: HookCall): Promise<HookAnswer> {
    this.bindSite(siteId);
    return incomingItemHook(automationDoors(this), ruleId, call);
  }

  // A rule email's unsubscribe: false for a token the site never made.
  async emailOptOut(siteId: string, token: string): Promise<boolean> {
    this.bindSite(siteId);
    return itemEmailOptOut(automationDoors(this), token);
  }

  // Where the site stands at the index, after an archive, move out, trash or restore.
  takeStanding(siteId: string, standing: ItemStanding): Promise<void> {
    this.bindSite(siteId);
    return this.standing.take(standing);
  }

  // Live again from the Trash: what should have come down meanwhile comes down now.
  async timedOwed(siteId: string): Promise<void> {
    this.bindSite(siteId);
    this.timed.owe();
  }

  takeGrantStanding(grant: StandingGrant): Promise<PutAwayRefusal | null> {
    return this.standing.takeGrant(grant);
  }

  // A Sheet a linked chart reads changed (the index's source-changed door, @liveworkspace/index-app
  // tellSourceChanged): every open session hears the ids and reads it again with its own access.
  async sourceChanged(siteId: string, change: SourceChange): Promise<void> {
    tellSourceChanged(
      { bind: (id) => this.bindSite(id), broadcast: (frame) => this.broadcast(frame) },
      siteId,
      change,
    );
  }

  anonymise(siteId: string, personId: string, guestIds: readonly string[] = []): Promise<number> {
    return anonymise(this, siteId, personId, guestIds);
  }

  // Take the owner and team a grant names as the site's own copy. A failure is logged, never the caller's: the
  // next grant tries again.
  async takeHead(grant: { owner?: string | null; team: string | null }): Promise<void> {
    if (!this.roomEnv) return;
    try {
      await this.head.sync(grant);
    } catch (err) {
      console.warn('[room] owner and team not taken from the grant', { error: String(err) });
    }
  }

  // ---------- RPC: a tab shared with other sites (tab-shares.ts) --------------------------------------------

  // A site joining this tab's holders: the tab as held here and who holds it.
  async sharedTabCopy(siteId: string, tabId: string): Promise<SharedTabCopy | null> {
    this.bindSite(siteId);
    return siteShares.copyOf(this.requireEnv(), siteId, tabId);
  }

  // `member` now holds the tab too.
  async shareJoined(
    siteId: string,
    tabId: string,
    member: string,
    seenUpdatedAt: number,
  ): Promise<boolean> {
    this.bindSite(siteId);
    return siteShares.recordJoin(this.requireEnv(), siteId, tabId, member, seenUpdatedAt);
  }

  receiveShares(siteId: string, from: string, messages: ShareMessage[]): Promise<ShareAnswer[]> {
    return receiveShares(this, siteId, from, messages);
  }

  requireEnv(): SiteEnv {
    if (!this.roomEnv) throw new Error('design room has no env');
    return this.roomEnv;
  }

  // The room's own doors: its internal endpoints (room-internal.ts) and the WebSocket upgrade. Takes what a
  // stub's fetch takes, so the worker's relays (room-client.ts) call it the same way here as through a stub.
  override fetch(input: Request | string, init?: RequestInit): Promise<Response> {
    return roomFetch(this, input, init);
  }

  renewGrant(ws: WebSocket, ticket: unknown): Promise<void> {
    return renewGrant(this, ws, ticket);
  }

  acceptSession(ws: WebSocket, ...session: SessionArgs): void {
    acceptSession(this, ws, ...session);
  }

  // Read a socket's session attachment (room-session.ts); frames from a null one are dropped.
  readSession(ws: WebSocket): SessionAttachment | null {
    return readSessionAttachment(ws);
  }

  sendToPresence(presenceId: string, payload: ServerMessage, except?: WebSocket): void {
    sendToPresenceFramed(this, FRAME_RULES, presenceId, payload, except);
  }

  broadcast(payload: ServerMessage, except?: WebSocket): void {
    broadcastFramed(this, FRAME_RULES, payload, except);
  }

  purge(siteId?: string): Promise<void> {
    return purge(this, siteId);
  }

  broadcastSystemOp(op: unknown): void {
    broadcastSystemOp(this, op);
  }

  // One step on the tab write queue (blueprint SR2), after every step before it. A failed step must not wedge
  // every write after it.
  queueTabWrite<T>(step: () => Promise<T>): Promise<T> {
    const run = this.tabWriteQueue.then(step);
    this.tabWriteQueue = run.catch(() => undefined);
    return run;
  }

  override webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): void {
    webSocketMessage(this, ws, message);
  }

  // The room's one alarm, at the earliest of: an agent presence expiry (agent-presence I5, PR29), the outbox's
  // next push, the Community post's next check, the site's next upkeep, and its Automations (a waiting trigger,
  // a time rule's moment, a Wait's end, a quiet stretch's end, the comment triggers' baseline). None when nothing is
  // due.
  armAlarm(): void {
    const due = [
      this.agents.nextExpiry(),
      this.flushAt,
      this.shares.at,
      this.communityAt,
      this.maintenanceAt,
      nextGrantDue(this),
      this.automations.schedule.wakeAt,
      this.collab.at,
      this.sources.at,
      this.timed.at,
      this.enquiries.at,
    ];
    // Never sooner than a second from now, and no write when it already stands there (api-kit room-alarm.ts).
    armRoomAlarm(this.state.storage, due, Date.now());
  }

  /** Agent entries past their expiry go; the outbox pushes and the upkeep runs when due. Safe to call early. */
  // ---------- RPC: Ask AI's built-in allowance (@liveworkspace/ask/server daily-count.ts) -------------------------

  // Only on an account's `~ask-ai:` instance, never an item's: one storage key, no schema made or read.
  spendAsk(day: string, cap: number): Promise<boolean> {
    return spendAskIn(this.state.storage, day, cap);
  }

  override async alarm(): Promise<void> {
    const expired = await this.agents.sweep();
    for (const r of expired) agentPresenceLog('expired', r);
    if (expired.length > 0) this.broadcastPresence();
    const now = Date.now();
    checkGrants(this, now);
    // Before the drain, so a tab's standing threads are read before the drain diffs them (the platform's CollabWatch).
    this.collab.baseline(now);
    if (this.flushAt !== null && this.flushAt <= now) {
      noteWaiting(this);
      this.sources.owe();
      await drainIndex(this);
    }
    if (this.sources.at !== null && this.sources.at <= Date.now()) await this.sources.sync(now);
    // A shared tab written while the push was in flight (its write armed nothing then).
    this.shares.noteWrite();
    if (this.shares.due(now)) await drainShares(this);
    if (this.communityAt !== null && this.communityAt <= now) await checkCommunity(this, now);
    if (this.maintenanceAt !== null && this.maintenanceAt <= now) await maintain(this, now);
    // The site's rules, after the drain that may have queued their comment triggers. Never throws.
    await runRoomAutomations(this, Date.now());
    // After the rules, whose runs put changes up and take them down: what is left is what no run did.
    await this.timed.sweep(Date.now());
    // And what their runs made of the answers waiting.
    await this.enquiries.sweep(Date.now());
    if (this.rulesPublished) {
      this.rulesPublished = false;
      this.broadcast({ kind: 'publish-changed', rules: true });
    }
    this.armAlarm();
  }

  // Hibernation event handlers for a session ending. The runtime removes
  // the socket from getWebSockets() itself; our job is only to shed the
  // rate window (so the map can't leak) and re-announce the roster.
  override webSocketClose(ws: WebSocket): void {
    dropSession(this, ws);
  }

  override webSocketError(ws: WebSocket): void {
    dropSession(this, ws);
  }

  broadcastPresence(except?: WebSocket): void {
    broadcastPresence(this, except);
  }
}
