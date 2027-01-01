// The index as the Explorer and the editors call it (liveworkspace/docs/specs/004-index/one-explorer-contracts.md): one
// typed method per call. A browser calls its own origin's `/api/index`, which its app's router forwards
// to liveworkspace.app, so there is no CORS and no liveworkspace.app cookie. A refusal throws an
// IndexError carrying the status and the `error` code, so a caller can branch on `password_required`
// and the like.

import { purgeAtFromHeader, TRASH_PURGE_AT_HEADER } from '@liveworkspace/api-schema/trash';
import {
  DELEGATED_TEAMS_MAX,
  INDEX_API_PATH,
  INDEX_APP_HEADER,
  INDEX_FILES_HEADER,
  INDEX_PERSON_HEADER,
  INDEX_TEAMS_HEADER,
  ITEM_GRANT_HEADER,
  SHARE_CODE_HEADER,
  SHARE_PASSWORD_HEADER,
  TEAM_AUDIT_NEXT_CURSOR_HEADER,
  type App,
  type CommunityStanding,
} from './constants';
import type { SpaceCourses } from './courses';
import type { AutomationTargetDescription } from './automation-steps';
import type {
  CreateFolderInput,
  CreateItemInput,
  CreateShareLinkInput,
  Folder,
  FolderMoved,
  FolderMovePlan,
  FolderPreview,
  GrantResponse,
  InboxReadChange,
  InboxResponse,
  CalendarCard,
  CalendarFeedRead,
  CalendarFeedRow,
  Item,
  ItemListQuery,
  MineCount,
  ListCounts,
  SharedListQuery,
  Page,
  PlacementDefault,
  ShareAccess,
  ShareLink,
  ShareLinksAnswer,
  ShareResolution,
  ShareSignInInput,
  ShareSignInRule,
  ItemRead,
  SharedWithItem,
  TeamAuditCsv,
  TeamAuditPage,
  TeamAuditQuery,
  HistoryPage,
  HistoryQuery,
  UpdateFolderInput,
  UpdateItemInput,
  UpdateShareLinkInput,
} from './types';
import type { CreateWebhookInput, UpdateWebhookInput, Webhook, WebhookDelivery } from './webhooks';
import { type ConnectionInput, type ConnectionMade, type ConnectionOpen } from './connections';
import type {
  LinkedTabsInput,
  LinkedTabsMade,
  LinkedTabsRead,
  LinkedTabsSourceRead,
} from './linked-tabs';
import type { BesideInput } from './beside';
import type { KitRemoveInput, KitRun, KitStartInput } from './kits';
import type { SheetList, SheetRangeAsk, SheetRangeRead } from './sheet-sources';
import type { PlanSendAnswer, PlanSendAsk, PlanSendsRead } from './plan-sends';
import type { DiagramSendAnswer, DiagramSendAsk, DiagramSendsRead } from './diagram-sends';
import type { DocumentSendAsk } from './document-sends';
import type {
  KnowledgeOutlineRead,
  KnowledgeReceivedRead,
  KnowledgeSendAnswer,
  KnowledgeSendAsk,
  KnowledgeSendsRead,
} from './knowledge-sends';
import type {
  PlanEdit,
  PlanEditsAnswer,
  PlanMakeAnswer,
  PlanMakeAsk,
  PlanViewAnswer,
  PlanViewAsk,
} from './plan-diagrams';
import type { CallRoom } from './call-rooms';
import {
  itemCallAskFor,
  type CallInviteAsk,
  type CallPlace,
  type CallSummaryAsk,
  type ItemCallStart,
  type ItemCallsRead,
  type SpaceCall,
} from './item-calls';
import type { WriteUpAnswer, WriteUpAsk, WriteUpTarget } from './write-up';
import { homeLayoutToSave, type HomeDash, type HomeLayout } from './home-dash';
import type { ListedOfflinePointer, OfflinePointerLists } from './offline-pointers';
import type { SpaceDash } from './space-dash';
import type { PlanDataAsk, PlanDataListing, PlanDataRead } from './live-data';
import type { PlanRecordsAsk, PlanRecordsRead } from './plan-records';
import type {
  Approval,
  ApprovalCandidate,
  ApprovalDecisionInput,
  ApprovalRequestInput,
} from './approvals';
import type { AccessGrantInput, AccessRequestInput } from './access-requests';
import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';
import { enc, IndexError, queryString, refusal } from './index-error';
import {
  boundedSignal,
  INDEX_READ_TIMEOUT_MS,
  listQuery,
  type CallOptions,
  type IndexClientOptions,
  type RequestOptions,
} from './client-request';

export { IndexError, isIndexRefusal, queryString, retryAfterMsOf } from './index-error';
export {
  createIndexAppClient,
  type EmbedScope,
  type IndexAppClient,
  type IndexAppClientOptions,
} from './app-client';

export {
  boundedSignal,
  indexSearchText,
  INDEX_READ_TIMEOUT_MS,
  type IndexClientOptions,
  type RequestOptions,
} from './client-request';

/** The index's refusal of a file that names no place, from a page that can ask (`pickSpace`): its person is out of their
 *  default space. */
export const PICK_DEFAULT_SPACE = 'pick_default_space';

export function createIndexClient({
  baseUrl = INDEX_API_PATH,
  getToken,
  headers: fixedHeaders,
  fetch: doFetch,
  pickSpace,
  readTimeoutMs = INDEX_READ_TIMEOUT_MS,
}: IndexClientOptions) {
  const base = withoutTrailingSlashes(baseUrl);

  async function call<T>(path: string, options: CallOptions = {}): Promise<T> {
    const res = await send(path, { ...options, bounded: (options.method ?? 'GET') === 'GET' });
    if (res.status === 204) return undefined as T;
    if (!res.ok) throw refusal(res, await res.json().catch(() => null));
    // A 2xx is its body: one that can't be read (the caller cancelled after the headers came, or the connection cut
    // mid-body) rejects with why, never resolves as null for the caller to read `.items` of.
    return (await res.json()) as T;
  }

  // A create with no place named, where the page can ask for a default space: asked once, then made as it was asked for.
  async function make<T>(path: string, body: object, share?: ShareAccess | null): Promise<T> {
    const post = (sent: object) => call<T>(path, { method: 'POST', body: sent, share });
    if (!pickSpace) return post(body);
    try {
      return await post({ ...body, ask: true });
    } catch (error) {
      if (!(error instanceof IndexError) || error.code !== PICK_DEFAULT_SPACE) throw error;
      if (!(await pickSpace())) throw error;
      return post(body);
    }
  }

  // A read answered as text (a CSV file), with its response for the headers.
  async function callText(
    path: string,
    options: CallOptions = {},
  ): Promise<{ text: string; res: Response }> {
    const res = await send(path, options);
    if (!res.ok) throw refusal(res, await res.json().catch(() => null));
    return { text: await res.text(), res };
  }

  async function send(path: string, options: CallOptions): Promise<Response> {
    const headers = new Headers(fixedHeaders);
    headers.set(INDEX_FILES_HEADER, '1');
    const token = await getToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);
    if (options.share) {
      headers.set(SHARE_CODE_HEADER, options.share.code);
      if (options.share.password) headers.set(SHARE_PASSWORD_HEADER, options.share.password);
    }
    if (options.grant) headers.set(ITEM_GRANT_HEADER, options.grant);
    let body: string | undefined;
    if (options.body !== undefined) {
      headers.set('Content-Type', 'application/json');
      body = JSON.stringify(options.body);
    }
    // Looked up per call so a test or a polyfill installed later is used.
    return (doFetch ?? fetch)(`${base}${path}${queryString(options.query)}`, {
      method: options.method ?? 'GET',
      headers,
      body,
      signal: options.bounded ? boundedSignal(options.signal, readTimeoutMs) : options.signal,
    });
  }

  return {
    // Items
    listItems: (query: ItemListQuery = {}, options: RequestOptions = {}) =>
      call<
        Page<Item, 'items'> & {
          mostUsed?: Item[];
          mine?: MineCount;
          counts?: ListCounts;
          any?: boolean;
          newest?: Item[];
          dash?: HomeDash;
        }
      >('/items', {
        query: listQuery(query),
        signal: options.signal,
      }),
    createItem: (input: CreateItemInput) =>
      input.folderId === undefined && input.teamId === undefined
        ? make<{ item: Item; grant: GrantResponse }>('/items', input)
        : call<{ item: Item; grant: GrantResponse }>('/items', { method: 'POST', body: input }),
    getItem: (id: string, share?: ShareAccess | null) =>
      call<ItemRead>(`/items/${enc(id)}`, { share }),
    // Up to ITEM_LOOKUP_IDS_MAX items in one request, each as getItem would answer it without a share password, in
    // the order asked; those it would refuse are left out.
    lookupItems: (ids: readonly string[]) =>
      call<{ items: Item[] }>('/items/lookup', { method: 'POST', body: { ids } }),
    // What an item offers a rule's step in another app (its boards, pages, templates or tabs), read through its own
    // app as the caller: an Editor's alone (automation-steps.ts).
    automationTarget: (id: string, options: RequestOptions = {}) =>
      call<AutomationTargetDescription>(`/items/${enc(id)}/automation-target`, {
        signal: options.signal,
      }),
    // `fromArchived` (an app's unarchive door): an item that is not archived is refused, 409 `not_archived`.
    updateItem: (id: string, input: UpdateItemInput, options: { fromArchived?: boolean } = {}) =>
      call<{ item: Item }>(`/items/${enc(id)}`, {
        method: 'PATCH',
        body: input,
        query: { from: options.fromArchived ? 'archived' : undefined },
      }),
    // To the Trash, or with `permanent` gone for good.
    // `reason: 'offline'` (with `permanent`): taken offline into one browser.
    // `fromTrash` (an app's Trash door): an item not in the Trash is refused, 409 `not_trashed`.
    // `fromLive` (an app's delete door, to the Trash): an item already there is refused, 410 `trashed`.
    deleteItem: async (
      id: string,
      options: {
        permanent?: boolean;
        reason?: 'deleted' | 'empty' | 'offline';
        fromTrash?: boolean;
        fromLive?: boolean;
      } = {},
    ): Promise<{ purgeAt: number } | undefined> => {
      const res = await send(`/items/${enc(id)}`, {
        method: 'DELETE',
        query: {
          permanent: options.permanent ? 'true' : undefined,
          reason: options.reason,
          from: options.fromTrash ? 'trash' : options.fromLive ? 'live' : undefined,
        },
      });
      if (!res.ok) throw refusal(res, await res.json().catch(() => null));
      // A move into the Trash answers its purge date beside its 204 (by its space's tier, Work Tracker 1582); a
      // purge, or an older index, answers none.
      const purgeAt = purgeAtFromHeader(res.headers.get(TRASH_PURGE_AT_HEADER));
      return purgeAt === null ? undefined : { purgeAt };
    },
    // Idempotent by default; `fromTrash` (an app's Trash door) refuses an item not in the Trash, 409 `not_trashed`.
    restoreItem: (id: string, options: { fromTrash?: boolean } = {}) =>
      call<{ item: Item }>(`/items/${enc(id)}/restore`, {
        method: 'POST',
        query: { from: options.fromTrash ? 'trash' : undefined },
      }),
    // To its space's Archive; `updateItem` naming a folder (null: the space's top) or another space brings it back.
    archiveItem: (id: string) =>
      call<{ item: Item }>(`/items/${enc(id)}/archive`, { method: 'POST' }),
    copyItem: (id: string, input: { title?: string } = {}, share?: ShareAccess | null) =>
      make<{ item: Item }>(`/items/${enc(id)}/copy`, input, share),
    recordOpen: (id: string, share?: ShareAccess | null) =>
      call<void>(`/items/${enc(id)}/open`, { method: 'POST', share }),
    grant: (id: string, share?: ShareAccess | null) =>
      call<GrantResponse>(`/items/${enc(id)}/grant`, { method: 'POST', share }),

    // Trash
    listTrash: (
      query: { app?: App; team?: string; limit?: number; cursor?: string } = {},
      options: RequestOptions = {},
    ) => call<Page<Item, 'items'>>('/trash', { query, signal: options.signal }),
    // `app` empties that app's items only; without it, every app's.
    emptyTrash: (query: { team?: string; app?: App } = {}) =>
      call<{ purged: number }>('/trash', { method: 'DELETE', query }),

    // Folders
    // Paged like every list (≤ 200 a page, oldest first); without `team`, every scope the person has.
    listFolders: (
      query: { team?: string; limit?: number; cursor?: string } = {},
      options: RequestOptions = {},
    ) => call<Page<Folder, 'folders'>>('/folders', { query, signal: options.signal }),
    // What each folder card shows of its insides: up to FOLDER_PREVIEW_IDS_MAX folders in one request; folders the
    // person cannot reach are left out.
    folderPreviews: (
      ids: readonly string[],
      query: { app?: App } = {},
      options: RequestOptions = {},
    ) =>
      call<{ previews: FolderPreview[] }>('/folders/previews', {
        query: { ids: ids.join(','), app: query.app },
        signal: options.signal,
      }),
    createFolder: (input: CreateFolderInput) =>
      call<{ folder: Folder }>('/folders', { method: 'POST', body: input }),
    updateFolder: (id: string, input: UpdateFolderInput) =>
      call<{ folder: Folder; moved?: FolderMoved }>(`/folders/${enc(id)}`, {
        method: 'PATCH',
        body: input,
      }),
    // What moving a folder to another space would do (null: the person's own My Work), read before it is confirmed.
    planFolderMove: (id: string, teamId: string | null, options: RequestOptions = {}) =>
      call<{ plan: FolderMovePlan }>(`/folders/${enc(id)}/move`, {
        query: { team: teamId ?? 'personal' },
        signal: options.signal,
      }),
    deleteFolder: (id: string) => call<void>(`/folders/${enc(id)}`, { method: 'DELETE' }),

    // Hide from Recent / Show in Recent: the person's own Recent and Home's Most Used only.
    hideFromRecent: (itemId: string) =>
      call<void>(`/recent-hidden/${enc(itemId)}`, { method: 'PUT' }),
    showInRecent: (itemId: string) =>
      call<void>(`/recent-hidden/${enc(itemId)}`, { method: 'DELETE' }),

    // Home's pins (home-dash.ts): the person's own, at most PINS_MAX. Pinning a seventh answers 409 `pins_full`
    // unless `replace` names a pin to take the place of.
    listPins: (options: RequestOptions = {}) =>
      call<{ pins: Item[]; onHome?: boolean }>('/pins', { signal: options.signal }),
    pinItem: (itemId: string, replace?: string) =>
      call<void>(`/pins/${enc(itemId)}`, { method: 'PUT', body: replace ? { replace } : {} }),
    unpinItem: (itemId: string) => call<void>(`/pins/${enc(itemId)}`, { method: 'DELETE' }),
    orderPins: (order: readonly string[]) =>
      call<void>('/pins', { method: 'PUT', body: { order } }),
    // Home's layout (home-dash.ts): where each widget sits and which of Continue and Pinned are off, kept for the
    // person; Reset deletes it. `top=1` says this client knows those two, so they go back to the default too.
    saveHomeLayout: (layout: HomeLayout) =>
      call<void>('/home-layout', { method: 'PUT', body: homeLayoutToSave(layout) }),
    resetHomeLayout: () => call<void>('/home-layout?top=1', { method: 'DELETE' }),

    // Offline pointers (offline-pointers.ts): this browser's Offline list for one app, sent whole (an empty list deletes
    // it), and every entry the person has, this browser's marked `here`. The person and the browser are the token's.
    putOfflinePointers: (app: App, lists: OfflinePointerLists) =>
      call<void>(`/offline-pointers/${enc(app)}`, { method: 'PUT', body: lists }),
    listOfflinePointers: (options: RequestOptions = {}) =>
      // `archived` is absent from an index from before it was sent.
      call<OfflinePointerLists<ListedOfflinePointer>>('/offline-pointers', options),

    // A space's Dashboard (space-dash.ts): My Work's without `team`, a team's with it. One bounded read; a team the
    // person is not in answers 404.
    // `all`: every space the person is in, for Home's widgets (one-explorer.md "One set of widgets").
    spaceDash: (
      query: { team?: string | null; all?: boolean; app?: App | null } = {},
      options: RequestOptions = {},
    ) =>
      call<SpaceDash>('/space-dash', {
        query: {
          ...(query.all ? { all: 1 } : { team: query.team ?? undefined }),
          // One app's items only, as the Explorer's Which apps narrows to it.
          ...(query.app ? { app: query.app } : {}),
        },
        signal: options.signal,
      }),

    // A team's or an organisation's Courses tab (one-explorer-contracts.md "Courses in a space").
    spaceCourses: (
      space: { team: string } | { organisation: string },
      options: RequestOptions = {},
    ) => call<SpaceCourses>('/space-courses', { query: space, signal: options.signal }),

    // Where New files an item
    listPlacementDefaults: () => call<{ defaults: PlacementDefault[] }>('/placement-defaults'),
    setPlacementDefault: (key: string, folderId: string) =>
      call<void>(`/placement-defaults/${enc(key)}`, { method: 'PUT', body: { folderId } }),
    clearPlacementDefault: (key: string) =>
      call<void>(`/placement-defaults/${enc(key)}`, { method: 'DELETE' }),

    // Sharing
    listShareLinks: (itemId: string) => call<ShareLinksAnswer>(`/items/${enc(itemId)}/share`),
    createShareLink: (itemId: string, input: CreateShareLinkInput = {}) =>
      call<{ link: ShareLink }>(`/items/${enc(itemId)}/share`, { method: 'POST', body: input }),
    revokeAllShareLinks: (itemId: string) =>
      call<void>(`/items/${enc(itemId)}/share`, { method: 'DELETE' }),
    updateShareLink: (code: string, input: UpdateShareLinkInput) =>
      call<{ link: ShareLink }>(`/share/${enc(code)}`, { method: 'PATCH', body: input }),
    // `byApp`: the app removes it by itself (a Community post's link, once its post has gone), so the audit log names
    // nobody. Honoured from an app's own key alone.
    revokeShareLink: (code: string, options: { byApp?: boolean } = {}) =>
      call<void>(`/share/${enc(code)}${options.byApp ? '?by=app' : ''}`, { method: 'DELETE' }),
    // Where the item and the caller stand for the Community (liveworkspace/docs/specs/007-community/community.md).
    communityStanding: (itemId: string) =>
      call<CommunityStanding>(`/items/${enc(itemId)}/community`),
    extendShareLink: (code: string) =>
      call<{ link: ShareLink }>(`/share/${enc(code)}/extend`, { method: 'POST' }),
    setSharePassword: (itemId: string, password: string | null) =>
      call<{ passwordSet: boolean }>(`/items/${enc(itemId)}/share-password`, {
        method: 'PUT',
        body: { password },
      }),
    setShareSignIn: (itemId: string, input: ShareSignInInput) =>
      call<{ signIn: ShareSignInRule }>(`/items/${enc(itemId)}/share-sign-in`, {
        method: 'PUT',
        body: input,
      }),
    // What a link opens; records it under Shared for a signed-in person or guest.
    resolveShare: (code: string, password?: string | null) =>
      call<ShareResolution>(`/share/${enc(code)}`, { share: { code, password } }),
    listShared: (query: SharedListQuery = {}, options: RequestOptions = {}) =>
      call<Page<SharedWithItem, 'shared'>>('/shared', {
        query: listQuery(query),
        signal: options.signal,
      }),
    removeShared: (itemId: string) => call<void>(`/shared/${enc(itemId)}`, { method: 'DELETE' }),

    // Connected tabs (connected-tabs.md), each with the host's grant. Make one on `hostId`'s tab; where one leads
    // (410 `connection_target_gone` or `connection_link_removed` when nowhere); take one back when the tab never
    // made it into the host.
    makeConnection: (hostId: string, input: ConnectionInput, grant: string) =>
      call<ConnectionMade>(`/items/${enc(hostId)}/connections`, {
        method: 'POST',
        body: input,
        grant,
      }),
    // A file made beside `hostId` from a template's offer, then connected in its tab (connected-tabs.md "A file made
    // beside it"): answered as makeConnection answers.
    makeBeside: (hostId: string, input: BesideInput, grant: string) =>
      call<ConnectionMade>(`/items/${enc(hostId)}/beside`, {
        method: 'POST',
        body: input,
        grant,
      }),
    openConnection: (id: string, grant: string, options: RequestOptions = {}) =>
      call<ConnectionOpen>(`/connections/${enc(id)}`, { grant, signal: options.signal }),
    takeBackConnection: (id: string, grant: string) =>
      call<void>(`/connections/${enc(id)}`, { method: 'DELETE', grant }),
    // Connect as tabs (connected-tabs.md "Linked from a Send to"): how `sourceId` and `targetId` stand, and each given a
    // connected tab that opens the other, as the person may.
    linkedTabs: (sourceId: string, targetId: string, options: RequestOptions = {}) =>
      call<LinkedTabsRead>(`/items/${enc(sourceId)}/linked-tabs`, {
        query: { with: targetId },
        signal: options.signal,
      }),
    // The source alone, for a destination still to be made.
    linkedTabsSource: (sourceId: string, options: RequestOptions = {}) =>
      call<LinkedTabsSourceRead>(`/items/${enc(sourceId)}/linked-tabs`, {
        signal: options.signal,
      }),
    // `oneWay`: only the source gets its tab.
    linkTabs: (sourceId: string, targetId: string, options: { oneWay?: boolean } = {}) =>
      call<LinkedTabsMade>(`/items/${enc(sourceId)}/linked-tabs`, {
        method: 'POST',
        body: (options.oneWay
          ? { targetId, oneWay: true }
          : { targetId }) satisfies LinkedTabsInput,
      }),

    // Project kits (kits.md), signed in only: start one (or, with `folderId` and `made`, finish one that was partly
    // made), and remove what a run made.
    startKit: (input: KitStartInput) => make<KitRun>('/kits', input),

    // How many files the person made in a space, and others did, for the page that asks what becomes of them as it ends
    // (liveworkspace/docs/specs/003-accounts/ending-a-space.md "Where the files go"). `unknown`: of `mine`, maybe others'.
    spaceEnding: (spaceId: string, options: RequestOptions = {}) =>
      call<{ mine: number; others: number; unknown?: number }>(`/spaces/${enc(spaceId)}/ending`, {
        signal: options.signal,
      }),
    removeKit: (input: KitRemoveInput) =>
      call<void>('/kits/remove', { method: 'POST', body: input }),

    // Sheet sources (sheet-sources.md), on the person's own access: a plan's Sheets, and what one range holds now.
    // `watch` names the reader item (with its grant) the plan should tell when the sheet changes.
    listSheets: (itemId: string, options: RequestOptions = {}) =>
      call<SheetList>(`/items/${enc(itemId)}/sheets`, { signal: options.signal }),
    readSheetRange: (
      itemId: string,
      ask: SheetRangeAsk,
      options: RequestOptions & { grant?: string | null; watch?: string | null } = {},
    ) =>
      call<SheetRangeRead>(`/items/${enc(itemId)}/sheet-range`, {
        method: 'POST',
        body: options.watch ? { ...ask, watch: { itemId: options.watch } } : ask,
        ...(options.grant ? { grant: options.grant } : {}),
        signal: options.signal,
      }),

    // Send to Plan (send-to-plan.md): cards made in a plan from places in other items, as the person; a source's sends
    // (only those whose plan the reader can open); and New Plan, an empty Kanban plan of the person's own.
    sendToPlan: (planId: string, ask: PlanSendAsk) =>
      call<PlanSendAnswer>(`/items/${enc(planId)}/plan-sends`, { method: 'POST', body: ask }),
    planSends: (sourceId: string, options: RequestOptions & { share?: ShareAccess | null } = {}) =>
      call<PlanSendsRead>(`/items/${enc(sourceId)}/plan-sends`, {
        share: options.share ?? null,
        signal: options.signal,
        bounded: true,
      }),
    newPlanForSend: (name: string, attempt?: string) =>
      call<{ item: Item }>('/plan-sends/plans', {
        method: 'POST',
        body: { name, ...(attempt ? { attempt } : {}) },
      }),
    // Diagrams and Plans (diagrams-and-plans.md): a diagram's shapes made cards in a plan (Make Plan Cards), a board
    // drawn as a live diagram (View As Diagram), and the changes a drawn diagram offers, applied as the person.
    makePlanCards: (planId: string, ask: PlanMakeAsk) =>
      call<PlanMakeAnswer>(`/items/${enc(planId)}/plan-makes`, { method: 'POST', body: ask }),
    viewPlanAsDiagram: (planId: string, ask: PlanViewAsk) =>
      call<PlanViewAnswer>(`/items/${enc(planId)}/plan-views`, { method: 'POST', body: ask }),
    applyPlanEdits: (planId: string, edits: readonly PlanEdit[]) =>
      call<PlanEditsAnswer>(`/items/${enc(planId)}/plan-edits`, {
        method: 'POST',
        body: { edits },
      }),

    // Send to Diagram (send-to-diagram.md): a livediagram diagram drawn from a graph (a new one of the person's own, a new
    // tab in one they may edit, or a tab redrawn), and a source's sends (only those whose diagram the reader can open).
    // Send to Slide Deck and Infographic (send-to.md): a new livedocuments document of the person's own, empty, for
    // Describe a Document to draft in; `link` opens it.
    newDocumentForSend: (ask: DocumentSendAsk) =>
      call<{ item: Item; link: string }>('/document-sends/documents', {
        method: 'POST',
        body: ask,
      }),
    sendToDiagram: (ask: DiagramSendAsk) =>
      call<DiagramSendAnswer>('/diagram-sends/diagrams', { method: 'POST', body: ask }),
    diagramSends: (
      sourceId: string,
      options: RequestOptions & { share?: ShareAccess | null } = {},
    ) =>
      call<DiagramSendsRead>(`/items/${enc(sourceId)}/diagram-sends`, {
        share: options.share ?? null,
        signal: options.signal,
        bounded: true,
      }),

    // Send to Knowledge Base (send-to-knowledge.md): a section written on a knowledgebase page from a selection, as the
    // person; a source's sends (only those whose knowledgebase the reader can open); a knowledgebase's received sends
    // (only those whose source the reader can open), for its Sent From chips; a page's headings, for an Editor.
    sendToKnowledge: (ask: KnowledgeSendAsk) =>
      call<KnowledgeSendAnswer>('/knowledge-sends/sections', { method: 'POST', body: ask }),
    knowledgeSends: (
      sourceId: string,
      options: RequestOptions & { share?: ShareAccess | null } = {},
    ) =>
      call<KnowledgeSendsRead>(`/items/${enc(sourceId)}/knowledge-sends`, {
        share: options.share ?? null,
        signal: options.signal,
        bounded: true,
      }),
    knowledgeReceived: (
      kbId: string,
      options: RequestOptions & { share?: ShareAccess | null } = {},
    ) =>
      call<KnowledgeReceivedRead>(`/items/${enc(kbId)}/knowledge-sends?received=1`, {
        share: options.share ?? null,
        signal: options.signal,
        bounded: true,
      }),
    knowledgeOutline: (kbId: string, pageId: string, options: RequestOptions = {}) =>
      call<KnowledgeOutlineRead>(
        `/items/${enc(kbId)}/knowledge-sends/outline?page=${enc(pageId)}`,
        { signal: options.signal },
      ),

    // Start a Call Here (item-calls.md): start the item's call (or join the live one), the item's calls for its pill and
    // Meetings, a Space's call for livehuddle's editor, and the call's summary and invites.
    // `space`: the person's Calls Space (item-calls.md "Your Calls Space"), sent only when they chose one.
    // `place`: A New Meeting (CALL_SPACE_MEETING), a Calls Space's id, or null for A New Space.
    // `room`: the room behind a new Meeting, the starter's setting (call-rooms.ts); no other place reads it.
    startItemCall: (
      itemId: string,
      share?: ShareAccess | null,
      place?: CallPlace,
      attempt?: string,
      room?: CallRoom,
    ) =>
      call<ItemCallStart>(`/items/${enc(itemId)}/calls`, {
        method: 'POST',
        body: { ...itemCallAskFor(place ?? null, room), ...(attempt ? { attempt } : {}) },
        share,
      }),
    itemCalls: (itemId: string, options: RequestOptions & { share?: ShareAccess | null } = {}) =>
      call<ItemCallsRead>(`/items/${enc(itemId)}/calls`, {
        share: options.share ?? null,
        signal: options.signal,
      }),
    // Delete Meeting (item-calls.md "Deleting a meeting"): one that is over, by an Editor of the item, for everyone.
    deleteMeeting: (itemId: string, meetingId: string, share?: ShareAccess | null) =>
      call<void>(`/items/${enc(itemId)}/calls/${enc(meetingId)}`, { method: 'DELETE', share }),
    spaceCall: (spaceId: string, options: RequestOptions & { share?: ShareAccess | null } = {}) =>
      call<{ call: SpaceCall | null }>(`/items/${enc(spaceId)}/call`, {
        share: options.share ?? null,
        signal: options.signal,
      }),
    // Write It Up (write-up.md): where a write-up from the item goes by default, and the page written as the person.
    writeUpTarget: (itemId: string, options: RequestOptions = {}) =>
      call<WriteUpTarget>(`/items/${enc(itemId)}/write-up`, { signal: options.signal }),
    writeUp: (itemId: string, ask: WriteUpAsk) =>
      call<WriteUpAnswer>(`/items/${enc(itemId)}/write-up`, { method: 'POST', body: ask }),
    sendCallSummary: (spaceId: string, ask: CallSummaryAsk) =>
      call<{ summary: { title: string; link: string } }>(`/items/${enc(spaceId)}/call/summary`, {
        method: 'POST',
        body: ask,
      }),
    // Settings › Calls chose the Space as the person's Calls Space: a Space made by Call stays (item-calls.md "When a
    // call ends").
    keepCallSpace: (spaceId: string) =>
      call<void>(`/items/${enc(spaceId)}/call/keep`, { method: 'POST' }),
    // End Call (item-calls.md "Your Calls Space"): the host's or a Space Editor's, in a Calls Space.
    endSpaceCall: (spaceId: string, share?: ShareAccess | null) =>
      call<void>(`/items/${enc(spaceId)}/call/end`, { method: 'POST', share }),
    callInvitePeople: (spaceId: string, share?: ShareAccess | null) =>
      call<{ teamId: string | null; people: ApprovalCandidate[] }>(
        `/items/${enc(spaceId)}/call/people`,
        { share },
      ),
    inviteToCall: (spaceId: string, ask: CallInviteAsk, share?: ShareAccess | null) =>
      call<{ invited: number }>(`/items/${enc(spaceId)}/call/invite`, {
        method: 'POST',
        body: ask,
        share,
      }),

    // Live data (live-data.md), on the person's own access: a plan's boards, metrics and filter values, and one board's
    // counts or one metric's rows now. `watch` as readSheetRange's.
    listPlanData: (itemId: string, options: RequestOptions = {}) =>
      call<PlanDataListing>(`/items/${enc(itemId)}/plan-data`, { signal: options.signal }),
    readPlanData: (
      itemId: string,
      ask: PlanDataAsk,
      options: RequestOptions & { grant?: string | null; watch?: string | null } = {},
    ) =>
      call<PlanDataRead>(`/items/${enc(itemId)}/plan-data`, {
        method: 'POST',
        body: options.watch ? { ...ask, watch: { itemId: options.watch } } : ask,
        ...(options.grant ? { grant: options.grant } : {}),
        signal: options.signal,
      }),

    // Plan records (plan-records.md), on the person's own access: one Sheet's rows or one Board's cards, value by value.
    // `watch` as readSheetRange's.
    readPlanRecords: (
      itemId: string,
      ask: PlanRecordsAsk,
      options: RequestOptions & { grant?: string | null; watch?: string | null } = {},
    ) =>
      call<PlanRecordsRead>(`/items/${enc(itemId)}/plan-records`, {
        method: 'POST',
        body: options.watch ? { ...ask, watch: { itemId: options.watch } } : ask,
        ...(options.grant ? { grant: options.grant } : {}),
        signal: options.signal,
      }),

    // One item's History: its events of the last EVENT_RETENTION_MS, newest first, a page at a time (HISTORY_PAGE
    // by default, at most HISTORY_LIMIT_MAX). Its owner's and its team's only; anyone else is 404.
    itemHistory: (itemId: string, query: HistoryQuery = {}, options: RequestOptions = {}) =>
      call<HistoryPage>(`/items/${enc(itemId)}/history`, { query, signal: options.signal }),

    // Request Access (request-access.md): ask for an item you can't open (the answer is the same for every id), and,
    // for a manager of the item, share it with the requester or decline.
    requestAccess: (itemId: string, input: AccessRequestInput = {}) =>
      call<{ requested: true }>(`/items/${enc(itemId)}/access-requests`, {
        method: 'POST',
        body: input,
      }),
    grantAccessRequest: (itemId: string, requestId: string, input: AccessGrantInput = {}) =>
      call<{ link: ShareLink }>(`/items/${enc(itemId)}/access-requests/${enc(requestId)}/grant`, {
        method: 'POST',
        body: input,
      }),
    declineAccessRequest: (itemId: string, requestId: string) =>
      call<void>(`/items/${enc(itemId)}/access-requests/${enc(requestId)}/decline`, {
        method: 'POST',
      }),

    // Approvals (approvals.md): the item's approval for anyone who reaches it; asking, cancelling and the candidates
    // for an Editor of the whole item; deciding for a named approver. `share`: the link the person reaches it through,
    // when it is not one they opened before.
    getApproval: (itemId: string, share?: ShareAccess | null, options: RequestOptions = {}) =>
      call<{ approval: Approval | null }>(`/items/${enc(itemId)}/approval`, {
        share,
        signal: options.signal,
      }),
    requestApproval: (itemId: string, input: ApprovalRequestInput, share?: ShareAccess | null) =>
      call<{ approval: Approval }>(`/items/${enc(itemId)}/approval`, {
        method: 'POST',
        body: input,
        share,
      }),
    decideApproval: (itemId: string, input: ApprovalDecisionInput, share?: ShareAccess | null) =>
      call<{ approval: Approval }>(`/items/${enc(itemId)}/approval/decision`, {
        method: 'POST',
        body: input,
        share,
      }),
    cancelApproval: (itemId: string, share?: ShareAccess | null) =>
      call<void>(`/items/${enc(itemId)}/approval`, { method: 'DELETE', share }),
    approvalPeople: (itemId: string, share?: ShareAccess | null) =>
      call<{ people: ApprovalCandidate[] }>(`/items/${enc(itemId)}/approval/people`, { share }),

    // Connections, once webhooks (webhooks.md): one document's, for someone who can edit all of it. `share`: the link the person
    // reaches it through, when it is not one they opened before (the index also finds those under Shared).
    listWebhooks: (itemId: string, share?: ShareAccess | null) =>
      call<{ webhooks: Webhook[] }>(`/items/${enc(itemId)}/webhooks`, { share }),
    // `secret` only for a `json` webhook, and only now.
    createWebhook: (itemId: string, input: CreateWebhookInput, share?: ShareAccess | null) =>
      call<{ webhook: Webhook; secret: string | null }>(`/items/${enc(itemId)}/webhooks`, {
        method: 'POST',
        body: input,
        share,
      }),
    updateWebhook: (id: string, input: UpdateWebhookInput, share?: ShareAccess | null) =>
      call<{ webhook: Webhook }>(`/webhooks/${enc(id)}`, { method: 'PATCH', body: input, share }),
    deleteWebhook: (id: string, share?: ShareAccess | null) =>
      call<void>(`/webhooks/${enc(id)}`, { method: 'DELETE', share }),
    testWebhook: (id: string, share?: ShareAccess | null) =>
      call<{ queued: true }>(`/webhooks/${enc(id)}/test`, { method: 'POST', share }),
    webhookDeliveries: (id: string, share?: ShareAccess | null) =>
      call<{ deliveries: WebhookDelivery[] }>(`/webhooks/${enc(id)}/deliveries`, { share }),

    // The team audit log (team-audit-log.md "Who reads it"): a team admin's alone, newest first, a page at a time,
    // or as a CSV file of up to TEAM_AUDIT_CSV_MAX rows.
    teamAudit: (query: TeamAuditQuery, options: RequestOptions = {}) =>
      call<TeamAuditPage>('/team-audit', { query, signal: options.signal }),
    teamAuditCsv: async (query: Omit<TeamAuditQuery, 'limit'>): Promise<TeamAuditCsv> => {
      const { text, res } = await callText('/team-audit', { query: { ...query, format: 'csv' } });
      return { csv: text, nextCursor: res.headers.get(TEAM_AUDIT_NEXT_CURSOR_HEADER) };
    },

    // Inbox
    inbox: (query: { app?: App; limit?: number } = {}, options: RequestOptions = {}) =>
      call<InboxResponse>('/inbox', { query, signal: options.signal }),
    // The reader's read state, Done and Snooze (inbox-reading.md "Read and unread"): an account's alone.
    markInbox: (change: InboxReadChange) =>
      call<void>('/inbox/read', { method: 'PUT', body: change }),

    // The person's calendar feed of their open, dated cards (one-explorer-contracts.md "Calendar feeds"): only an app
    // acting for an account may ask. `putCalendarFeed` makes it, or resets it over an existing one.
    calendarFeed: () => call<CalendarFeedRead>('/calendar-feed'),
    putCalendarFeed: (tokenHash: string) =>
      call<{ feed: CalendarFeedRow }>('/calendar-feed', { method: 'PUT', body: { tokenHash } }),
    deleteCalendarFeed: () => call<void>('/calendar-feed', { method: 'DELETE' }),
    calendarCards: async (options: RequestOptions = {}) =>
      (await call<{ cards: CalendarCard[] }>('/calendar-feed/cards', { signal: options.signal }))
        .cards,
  };
}

export type IndexClient = ReturnType<typeof createIndexClient>;

export type IndexDelegateOptions = {
  app: App;
  // The app's INDEX_KEY.
  key: string;
  // The account the app acts for, which the app has already checked (an API token's account, say).
  personId: string;
  // The teams that account has joined, as the app knows them (its token's answer).
  teams?: readonly string[];
  // The index API, when not production's.
  baseUrl?: string | null;
  // Sent beside those: the visitor the app is answering (@liveworkspace/api-kit/client-ip `namedVisitorHeaders`).
  headers?: Record<string, string>;
  fetch?: typeof fetch;
};

// The index as an app's server calls it for an account it has checked itself, when the account's own access
// token is not in hand (an API token from the CLI or an AI tool). The index treats the call as that account's,
// but only for this app's items: it lists only them, makes only them, and answers any other as missing
// (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Reaching the index").
export function createIndexDelegateClient({
  app,
  key,
  personId,
  teams = [],
  baseUrl,
  headers,
  fetch: doFetch,
}: IndexDelegateOptions): IndexClient {
  return createIndexClient({
    baseUrl: withoutTrailingSlashes(baseUrl || `https://www.liveworkspace.app${INDEX_API_PATH}`),
    getToken: () => key,
    headers: {
      ...headers,
      [INDEX_APP_HEADER]: app,
      [INDEX_PERSON_HEADER]: personId,
      [INDEX_TEAMS_HEADER]: teams.slice(0, DELEGATED_TEAMS_MAX).join(','),
    },
    ...(doFetch ? { fetch: doFetch } : {}),
  });
}
