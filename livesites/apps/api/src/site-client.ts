// The worker's way into a site's Durable Object (docs/specs/015-api/api.md "Storage"): one typed stub per site,
// its RPC methods with the site id filled in. Every content read and write goes through here; D1 holds none.
//
// Inside the site's own Durable Object the same call is a plain method call on the room itself (site-room.ts
// `localNamespace`), so code shared by the worker and the room (getSite's outline, the room relays) costs no
// hop there.

import type {
  AutomationStepAnswer,
  AutomationStepDoorCall,
  ItemStanding,
  ShownChange,
  SourceChange,
} from '@liveworkspace/index-client';
import type { HookAnswer, HookCall } from '@liveworkspace/automations/room';
import type { AccessLevel, CommunityShareInfo } from '@livesites/api-schema';
import type { SiteCopy, SiteItemOutline } from './site-room/site-content';
import type { SiteFileImport } from './site-room/site-file';
import type { NewAnswer, Taken } from './enquiries/enquiry-keeper';
import type { RouteIdentity } from './site-room/site-route';
import type {
  Copier,
  ExportCommentsResult,
  ExportTablesResult,
  ExportQuery,
  ExportResult,
  ShareAnswer,
  ShareMessage,
  SharedTabCopy,
  ConnectedTabOutcome,
  DisconnectedTabOutcome,
  PutAwayRefusal,
  StandingGrant,
} from '@liveworkspace/index-app';
import type { ConnectedTabWrite } from '@liveworkspace/index-client';
import type { Cleared } from './publish/clear-published';
import type { Env } from './types';

// The source side of a copy, and whether it went through the site's open Community post's link.
export type CopySource = { copy: SiteCopy; community: boolean };

// The Community post a visitor through its open link is told of: its id at the service and who it shows as author.
export type CommunityListing = CommunityShareInfo;

// Whoever asked for access, as the index's notice names them.
type AccessRequester = { id: string; name: string | null; requestId?: string };

// The approval that closed, and who closed it, as the index's notice names them.
type ApprovalGiven = { approvalId: string; approverId: string; approverName: string | null };

type SiteRoomClient = {
  // The tabs (no bodies) and what the site knows of itself, for a site read.
  outline(): Promise<SiteItemOutline>;
  // One API request about this site, answered inside its Durable Object by the same handlers as before
  // (site-route.ts), with the caller's identity as the worker resolved it.
  route(request: Request, identity: RouteIdentity): Promise<Response>;
  // The site drawn for liveworkspace's previews (the export door, liveworkspace/docs/specs/006-media/previews.md), where the
  // content is.
  exportImage(query: ExportQuery): Promise<ExportResult>;
  // The site as its Drive file (the export door's `file` format, liveworkspace/docs/specs/005-drive/drive.md), and a new site
  // made from one (the import door).
  exportFile(query: ExportQuery): Promise<ExportResult>;
  importFile(file: SiteFileImport): Promise<void>;
  // Every comment thread in the site, its authors unredacted (the export door's `comments` format, for the data
  // export: liveworkspace/docs/specs/003-accounts/data-export.md).
  exportComments(): Promise<ExportCommentsResult>;
  // The published site's counts (docs/specs/040-publishing/site-dashboard.md): the host's totals, and all of them as
  // tables for the data export.
  recordVisits(pages: unknown[]): Promise<void>;
  // A visitor's answer to a Contact form (docs/specs/040-publishing/enquiries.md): kept, or why not; and whether one is
  // kept already, for a message sent twice.
  takeEnquiry(answer: NewAnswer): Promise<Taken | 'gone'>;
  enquiryKept(id: string): Promise<boolean>;
  // Its published files deleted, 30 days after it was unpublished (publish/clear-published.ts).
  clearPublished(): Promise<Cleared>;
  exportTables(): Promise<ExportTablesResult>;
  // Whether the site holds this tab (a workbench ticket's check).
  hasTab(tabId: string): Promise<boolean>;
  // The index's reverse write of a connected tab (site-room/connected-tab.ts).
  addConnectedTab(write: ConnectedTabWrite): Promise<ConnectedTabOutcome>;
  // Connect as tabs: a linked tab whose pair was removed in the other file (connected-tab.ts).
  removeConnectedTab(connectionId: string): Promise<DisconnectedTabOutcome>;
  // Whether the site places image `imageId` (on `onlyTabId`, for a tab-scoped reader) and may serve it
  // (db/image-grants.ts siteServesImage). The caller has checked the reader's grant on this site.
  servesImage(imageId: string, onlyTabId: string | null): Promise<boolean>;
  // Of `ids`, those a kept snapshot still names: the unused offer keeps them (routes/images.ts).
  retainedImages(ids: string[]): Promise<string[]>;
  // A Participant's placement claim: grants the images of `ids` that `personId` uploaded; answers how many.
  grantOwnImages(ids: string[], personId: string): Promise<number>;
  // A copy's two halves (site-content.ts): the source as `copier` may take it (anyone but the owner takes the
  // comments without other people's author ids), and whether it went through the site's open Community post's link.
  exportCopy(onlyTabId: string | null, copier: Copier | null): Promise<CopySource | null>;
  importCopy(copy: SiteCopy): Promise<void>;
  // The index's new name (the title door): the name written, or null when it held that name already.
  takeTitle(title: string): Promise<string | null>;
  // The site is gone for good: end every session and drop everything it stored.
  purge(): Promise<void>;
  // Share links revoked elsewhere (the index): their sessions end now.
  revokeCodes(codes: string[], reason?: 'revoked' | 'rescoped'): Promise<number>;
  // The site's Community post's link (its code, and whether it opens the site now), or null for none.
  community(): Promise<{ code: string; open: boolean } | null>;
  // The post's title when `code` is its open link: what a copy through it is named.
  communityPostTitle(code: string): Promise<string | null>;
  // The post's id and author, for a visitor through its open link; null otherwise.
  communityListing(code: string): Promise<CommunityListing | null>;
  // Someone opened the site through a share link for the first time (the index's notice): the owner's
  // "someone joined" email, sent from the room, which keeps its once-per-window claim.
  joined(personId: string, level?: AccessLevel): Promise<void>;
  // Someone asked for access to the site (the index's notice): Access Requested, for the rules that hear it.
  accessRequested(requester: AccessRequester): Promise<void>;
  // Its approval request closed as approved (the index's notice): Approval Given, for the rules that hear it.
  approvalGiven(given: ApprovalGiven): Promise<void>;
  // Automations' doors (@liveworkspace/automations/room doors.ts): an Incoming Webhook call to one rule, and a
  // rule email's unsubscribe (false for a token the site never made).
  incomingHook(ruleId: string, call: HookCall): Promise<HookAnswer>;
  emailOptOut(token: string): Promise<boolean>;
  // Where the site stands at the index (@liveworkspace/automations/room standing.ts): put away, its rules run
  // nothing.
  takeStanding(standing: ItemStanding): Promise<void>;
  timedOwed(): Promise<void>;
  // Whether the room refuses a grant as put away (Work Tracker 1323): the room-ticket door asks.
  standingRefusal(grant: StandingGrant): Promise<PutAwayRefusal | null>;
  // A Sheet a linked chart reads changed (the index's source-changed door): the room tells every open session.
  sourceChanged(change: SourceChange): Promise<void>;
  // Something the site shows from another app changed (the index's notice), for the rules that hear it.
  shownChanged(change: ShownChange): Promise<void>;
  // A step from another app's rule on this site: Publish a Site (site-room/automations/cross-app-door.ts).
  automationStep(call: AutomationStepDoorCall): Promise<AutomationStepAnswer>;
  // A closed account's name off the site (site-anonymise.ts), and the guests merged into it (`guestIds`) as its
  // own: answers the rows changed.
  anonymise(personId: string, guestIds?: readonly string[]): Promise<number>;
  // A tab shared between sites (site-room/tab-shares.ts): the tab and its holders for one joining, the join
  // recorded, and what another holder (`from`) sends.
  sharedTabCopy(tabId: string): Promise<SharedTabCopy | null>;
  shareJoined(tabId: string, member: string, seenUpdatedAt: number): Promise<boolean>;
  receiveShares(from: string, messages: ShareMessage[]): Promise<ShareAnswer[]>;
};

export function siteRoom(env: Pick<Env, 'SITE_ROOM'>, siteId: string): SiteRoomClient {
  const ns = env.SITE_ROOM;
  const stub = ns.get(ns.idFromName(siteId));
  // The stub's RPC types wrap every answer for the wire; the shapes here are the class's own.
  const room = stub as unknown as SiteRoomRpc;
  return {
    outline: () => room.outline(siteId),
    route: (request, identity) => room.route(siteId, request, identity),
    exportImage: (query) => room.exportImage(siteId, query),
    exportFile: (query) => room.exportFile(siteId, query),
    importFile: (file) => room.importFile(siteId, file),
    exportComments: () => room.exportComments(siteId),
    recordVisits: (pages) => room.recordVisits(siteId, pages),
    takeEnquiry: (answer) => room.takeEnquiry(siteId, answer),
    enquiryKept: (id) => room.enquiryKept(siteId, id),
    clearPublished: () => room.clearPublished(siteId),
    exportTables: () => room.exportTables(siteId),
    hasTab: (tabId) => room.hasTab(siteId, tabId),
    addConnectedTab: (write) => room.addConnectedTab(siteId, write),
    removeConnectedTab: (connectionId) => room.removeConnectedTab(siteId, connectionId),
    servesImage: (imageId, onlyTabId) => room.servesImage(siteId, imageId, onlyTabId),
    retainedImages: (ids) => room.retainedImages(siteId, ids),
    grantOwnImages: (ids, personId) => room.grantOwnImages(siteId, ids, personId),
    exportCopy: (onlyTabId, copier) => room.exportCopy(siteId, onlyTabId, copier),
    importCopy: (copy) => room.importCopy(siteId, copy),
    takeTitle: (title) => room.takeTitle(siteId, title),
    purge: () => room.purge(siteId),
    revokeCodes: (codes, reason) => room.revokeCodes(siteId, codes, reason),
    community: () => room.community(siteId),
    communityPostTitle: (code) => room.communityPostTitle(siteId, code),
    communityListing: (code) => room.communityListing(siteId, code),
    joined: (personId, level) => room.joined(siteId, personId, level),
    accessRequested: (requester) => room.accessRequested(siteId, requester),
    approvalGiven: (given) => room.approvalGiven(siteId, given),
    incomingHook: (ruleId, call) => room.incomingHook(siteId, ruleId, call),
    emailOptOut: (token) => room.emailOptOut(siteId, token),
    takeStanding: (standing) => room.takeStanding(siteId, standing),
    timedOwed: () => room.timedOwed(siteId),
    standingRefusal: (grant) => room.takeGrantStanding(grant),
    sourceChanged: (change) => room.sourceChanged(siteId, change),
    shownChanged: (change) => room.shownChanged(siteId, change),
    automationStep: (call) => room.automationStep(siteId, call),
    anonymise: (personId, guestIds = []) => room.anonymise(siteId, personId, guestIds),
    sharedTabCopy: (tabId) => room.sharedTabCopy(siteId, tabId),
    shareJoined: (tabId, member, seen) => room.shareJoined(siteId, tabId, member, seen),
    receiveShares: (from, messages) => room.receiveShares(siteId, from, messages),
  };
}

// The SiteRoom RPC surface, by the site id each call names (the room checks it is its own).
type SiteRoomRpc = {
  outline(siteId: string): Promise<SiteItemOutline>;
  route(siteId: string, request: Request, identity: RouteIdentity): Promise<Response>;
  exportImage(siteId: string, query: ExportQuery): Promise<ExportResult>;
  exportFile(siteId: string, query: ExportQuery): Promise<ExportResult>;
  importFile(siteId: string, file: SiteFileImport): Promise<void>;
  exportComments(siteId: string): Promise<ExportCommentsResult>;
  recordVisits(siteId: string, pages: unknown[]): Promise<void>;
  takeEnquiry(siteId: string, answer: NewAnswer): Promise<Taken | 'gone'>;
  enquiryKept(siteId: string, id: string): Promise<boolean>;
  clearPublished(siteId: string): Promise<Cleared>;
  exportTables(siteId: string): Promise<ExportTablesResult>;
  hasTab(siteId: string, tabId: string): Promise<boolean>;
  addConnectedTab(siteId: string, write: ConnectedTabWrite): Promise<ConnectedTabOutcome>;
  removeConnectedTab(siteId: string, connectionId: string): Promise<DisconnectedTabOutcome>;
  servesImage(siteId: string, imageId: string, onlyTabId: string | null): Promise<boolean>;
  retainedImages(siteId: string, ids: string[]): Promise<string[]>;
  grantOwnImages(siteId: string, ids: string[], personId: string): Promise<number>;
  exportCopy(
    siteId: string,
    onlyTabId: string | null,
    copier: Copier | null,
  ): Promise<CopySource | null>;
  importCopy(siteId: string, copy: SiteCopy): Promise<void>;
  takeTitle(siteId: string, title: string): Promise<string | null>;
  purge(siteId: string): Promise<void>;
  revokeCodes(siteId: string, codes: string[], reason?: 'revoked' | 'rescoped'): Promise<number>;
  community(siteId: string): Promise<{ code: string; open: boolean } | null>;
  communityPostTitle(siteId: string, code: string): Promise<string | null>;
  communityListing(siteId: string, code: string): Promise<CommunityListing | null>;
  joined(siteId: string, personId: string, level?: AccessLevel): Promise<void>;
  accessRequested(siteId: string, requester: AccessRequester): Promise<void>;
  approvalGiven(siteId: string, given: ApprovalGiven): Promise<void>;
  incomingHook(siteId: string, ruleId: string, call: HookCall): Promise<HookAnswer>;
  emailOptOut(siteId: string, token: string): Promise<boolean>;
  takeStanding(siteId: string, standing: ItemStanding): Promise<void>;
  timedOwed(siteId: string): Promise<void>;
  takeGrantStanding(grant: StandingGrant): Promise<PutAwayRefusal | null>;
  sourceChanged(siteId: string, change: SourceChange): Promise<void>;
  shownChanged(siteId: string, change: ShownChange): Promise<void>;
  automationStep(siteId: string, call: AutomationStepDoorCall): Promise<AutomationStepAnswer>;
  anonymise(siteId: string, personId: string, guestIds: readonly string[]): Promise<number>;
  sharedTabCopy(siteId: string, tabId: string): Promise<SharedTabCopy | null>;
  shareJoined(
    siteId: string,
    tabId: string,
    member: string,
    seenUpdatedAt: number,
  ): Promise<boolean>;
  receiveShares(siteId: string, from: string, messages: ShareMessage[]): Promise<ShareAnswer[]>;
  fetch(request: Request): Promise<Response>;
};
