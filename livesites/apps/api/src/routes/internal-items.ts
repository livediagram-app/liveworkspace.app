// /api/internal/items/**: the One Explorer index's doors into a site's content (docs/specs/015-api/api.md
// "Internal"), served by @liveworkspace/index-app's handleInternalItems with the app's key (INDEX_KEY). See it for
// the doors: a purge (one site, or up to a hundred for a closed account), revoked links, notices for the emails,
// a copy into a new site, and a workbench pairing's sessions closed in a site's room
// (liveworkspace/docs/specs/011-workbench/workbench.md "Ending access").
//
// Each is a call to the site's Durable Object (site-client.ts). Where the site is filed, its sharing and its
// Trash are the index's; a purge also drops the site's previews in liveworkspace's media service
// (liveworkspace/docs/specs/006-media/previews.md "Purging"). A notice is worked out off the index's path: a share link made (the
// first-share milestone), or someone's first time in through a link (the owner's "someone joined" email). The export
// door draws the site for liveworkspace's previews, which call it with MEDIA_KEY, and answers its whole file for
// liveworkspace's Drive mirror, which calls it and the import door with DRIVE_KEY (liveworkspace/docs/specs/005-drive/drive.md
// "Contracts > The apps", routes/internal-file.ts), and its comment threads for liveworkspace's data export, which calls
// with DATA_EXPORT_KEY (liveworkspace/docs/specs/003-accounts/data-export.md).
import { serviceKeys } from '@liveworkspace/api-kit/service-keys';
import {
  askIndexCommunityStates,
  JOINED_TELEMETRY_TYPE,
  handleInternalItems as handle,
  canvasKnowledgeChunks,
  knowledgeTextFromExport,
} from '@liveworkspace/index-app';
import { communityService } from '../community-service';
import {
  notifyAccessGranted,
  notifyAccessRequested,
  notifyApprovalRequested,
  notifyFirstShare,
} from '../email/notifications';
import { deleteAccount } from '../db/account';
import { mergeMediaOwner } from '../media';
import { purgeSitePreviews, getSite } from '../db/sites';
import { siteRoom } from '../site-client';
import {
  closeArchivedSessions,
  closeTokenSessions,
  closeWorkbenchSessions,
  tellTrashed,
} from '../room-access-client';
import { reportServerEvent } from '../server-telemetry';
import { importSiteFileFor } from './internal-file';
import { siteFromTemplate } from './internal-template';
import { indexAppClient, indexService } from '../index-service';
import { capStoredName } from '@liveworkspace/api-kit/stored-name';
import type { Env } from '../types';
import { relaySiteRename } from '../room-client';
import { forgetPublishedSite } from '../publish/forget-site';
import { publishStanding } from '../publish/trash-site';
import { siteTargetOf } from '../publish/target-address';

export function handleInternalItems(
  request: Request,
  env: Env,
  waitUntil: (promise: Promise<unknown>) => void = (p) => void p,
): Promise<Response> {
  return handle(request, {
    key: serviceKeys(env, 'INDEX_KEY'),
    exportKey: serviceKeys(env, 'MEDIA_KEY'),
    driveKey: serviceKeys(env, 'DRIVE_KEY'),
    dataExportKey: serviceKeys(env, 'DATA_EXPORT_KEY'),
    // The Community's sweep calls its door with the same key this api publishes with (liveworkspace community.md).
    communityKey: serviceKeys(env, 'COMMUNITY_KEY'),
    waitUntil,
    // A step from another app's rule carries its author's grant, checked here before the room is asked.
    verifyGrant: (grant, id) => indexService.verifyGrant(env, grant, id),
    handlers: {
      // Where Community posts' items stand, as the index reads them, for the Community's sweep.
      communityStates: (posts) => askIndexCommunityStates(indexAppClient(env), posts),
      purge: async (id) => {
        // Nothing of a site deleted for good stays published (publish/forget-site.ts).
        await forgetPublishedSite(env, id);
        await siteRoom(env, id).purge();
        await purgeSitePreviews(env, id);
      },
      // A rescoped link (another level or tab) reloads its visitors into what it now opens; a revoked one sends
      // them away.
      revoke: (id, codes, reason) => siteRoom(env, id).revokeCodes(codes, reason),
      // An approval request (liveworkspace approvals.md): the approvers' email.
      approvalRequested: (id, notice) => notifyApprovalRequested(env, id, notice),
      // And one approved by everyone asked: Approval Given, for the rules that hear it.
      approvalGiven: (id, notice) => siteRoom(env, id).approvalGiven(notice),
      // Request Access (liveworkspace request-access.md "The emails"): a manager's email when someone asks, and the
      // requester's when a manager shares it.
      // And Access Requested, for the site's rules that hear it (docs/specs/013-workspace/automations.md).
      accessRequested: async (id, notice) => {
        await Promise.all([
          notifyAccessRequested(env, id, notice),
          siteRoom(env, id)
            .accessRequested({
              id: notice.requesterId,
              name: notice.requesterName,
              requestId: notice.requestId,
            })
            .catch((err: unknown) =>
              console.warn('[automations] access request not heard', { error: String(err) }),
            ),
        ]);
      },
      accessGranted: (id, notice) => notifyAccessGranted(env, id, notice),
      notice: (id, notice) =>
        notice.type === 'shared'
          ? notifyFirstShare(env, notice.actorId)
          : // Someone's first time in through a link: the owner's email, and Document·Joined by the link's level.
            Promise.all([
              siteRoom(env, id).joined(notice.personId, notice.level),
              reportServerEvent(env, 'Document', 'Joined', JOINED_TELEMETRY_TYPE[notice.level]),
            ]),
      // A Sheet a chart in the site reads changed (liveworkspace/docs/specs/004-index/sheet-sources.md): the
      // room tells every open session, which reads it again with its own access.
      sourceChanged: (id, change) => siteRoom(env, id).sourceChanged(change),
      // Something the site shows from another app changed (liveworkspace/docs/specs/004-index/site-sources.md): its
      // rules at Connected Content Changed hear it. Ids alone, and nothing is answered.
      shownChanged: (id, change) => siteRoom(env, id).shownChanged(change),
      // Publish a Site from another app's rule, and nothing to pick of a site but itself, which its address tells
      // from another of its name.
      automationStep: (id, call) => siteRoom(env, id).automationStep(call),
      automationTarget: (id) => siteTargetOf(env, id),
      // A closed account, wherever it was closed: what livesites keeps for them beside their sites (their images),
      // and their name off each site of someone else's that names them.
      personClosed: (personId) => deleteAccount(env, personId),
      // A guest who became an account (accounts merged them; the index tells each app): their images in
      // liveworkspace's media service and their Community copies become the account's. A guest has no workbench (it
      // needs a token), and their sites are the index's to move.
      personMerged: async (guestId, userId) => {
        await mergeMediaOwner(env, guestId, userId);
        await communityService.mergeCopier(env, guestId, userId);
      },
      anonymise: (id, personId, guestIds) => siteRoom(env, id).anonymise(personId, guestIds),
      // A workbench pairing's access ended at liveworkspace: its sockets in this site's room close.
      // The reverse of a connection made both ways (liveworkspace/docs/specs/004-index/connected-tabs.md): one
      // connected tab at the end of the site's tab bar.
      connectedTab: (id, write) => siteRoom(env, id).addConnectedTab(write),
      // Connect as tabs: the linked tab whose pair was removed in the other file.
      disconnectedTab: (id, connectionId) => siteRoom(env, id).removeConnectedTab(connectionId),
      workbenchClose: (id, pairingId) => closeWorkbenchSessions(env, id, pairingId),
      // A revoked API token: the sockets its room tickets opened (public-api-and-tokens.md "Revoking a token").
      tokenClose: (id, tokenId) => closeTokenSessions(env, id, tokenId),
      // Where the site stands after an archive, move, trash or restore (docs/specs/013-workspace/trash.md "Open
      // editors"): trashed anywhere (the api, MCP, the Explorer), its room tells every editor and
      // closes. Nothing is kept, so a restore reopens as before; its published site is offline meanwhile.
      // The room keeps where it stands first (@liveworkspace/automations/room standing.ts): put away, its rules run
      // nothing.
      standing: async (id, standing) => {
        await siteRoom(env, id).takeStanding(standing);
        // Its published site goes offline in the Trash and comes back on restore (publish/trash-site.ts). A registry
        // that can't be reached is logged rather than failing the door, so the editors still hear of it.
        await publishStanding(env, id, standing.trashed).catch((err: unknown) =>
          console.warn('[publish] trash standing failed', { siteId: id, error: String(err) }),
        );
        if (!standing.trashed) await siteRoom(env, id).timedOwed();
        if (standing.trashed) await tellTrashed(env, id, 'site-trashed');
        // Archived from anywhere (one-explorer.md "Archived from elsewhere while open"): every session ends with 4010,
        // and each editor leaves for the Explorer. A move or a restore (neither flag) closes nothing.
        else if (standing.archived) await closeArchivedSessions(env, id);
      },
      // Renamed at the index (one-explorer-contracts.md "An item's name", Work Tracker 1567): the site takes the
      // name, and the editors open on it hear it as an agent's rename, so their name and browser tab follow it.
      renamed: async (id, title) => {
        if ((await siteRoom(env, id).takeTitle(title)) === null) return;
        const named = await getSite(env, id);
        if (named) await relaySiteRename(env, id, named.name, named.tabs);
      },
      copy: async (from, to, tabId, copier, title) => {
        // The source as the copier may take it: anyone but the owner takes the comments as the tab read serves them;
        // through the site's Community post's link, without its comments or the people on its actions.
        const source = await siteRoom(env, from).exportCopy(tabId, copier);
        // No such site, or no such tab in it.
        if (!source || (tabId && source.copy.tabs.length === 0)) return 'not_found';
        const { copy } = source;
        // The target is a new site: a copy into one that already holds this content fails its keys, and nothing
        // is written (importCopy is one transaction); the kit answers that as a conflict.
        // Named as the index titled the copy (an older index sends none), so its first open starts it with the
        // name the Explorer lists, never as Untitled.
        const name = title ? capStoredName(title, null, 'site') : '';
        await siteRoom(env, to).importCopy(name ? { ...copy, name } : copy);
        // A copy through a Community post's link counts toward the post (docs/specs/025-community/community.md
        // "Likes, reports and moderation"), once per copier and at most a few from one network: the copier's address
        // as the index saw it (an Explorer's copy). The api's own copy door counted it first
        // (routes/site-index-routes.ts), so this adds nothing then. An index that names no address counts the
        // copier as their own network.
        if (source.community && copier.by)
          waitUntil(
            communityService.countCopy(env, from, copier.by, copier.ip ?? `copier:${copier.by}`),
          );
        return { tabs: copy.tabs.length, items: 0 };
      },
      // The site drawn, for liveworkspace's previews (site-room.ts `exportImage`), or its whole file, for the
      // Drive mirror (`exportFile`).
      export: (id, query) =>
        query.format === 'file'
          ? siteRoom(env, id).exportFile(query)
          : siteRoom(env, id).exportImage(query),
      // The site's indexable text for a knowledgebase reading it (liveworkspace/docs/specs/004-index/
      // knowledge-sources.md): its whole file, read as the export door reads it, walked by the shared canvasKnowledgeChunks.
      knowledgeText: knowledgeTextFromExport(
        (id, query) => siteRoom(env, id).exportFile(query),
        canvasKnowledgeChunks,
      ),
      // Every comment thread in the site with its real authors, for the data export (site-room.ts
      // `exportComments`), and the published site's visits as its tables (`exportTables`).
      exportComments: (id) => siteRoom(env, id).exportComments(),
      exportTables: (id) => siteRoom(env, id).exportTables(),
      // A new site from a Drive file, as its owner's (routes/internal-file.ts).
      import: (input) => importSiteFileFor(env, input),
      // A new item from one of this app's templates, a project kit's part (internal-template.ts).
      fromTemplate: (input) => siteFromTemplate(env, input),
    },
  });
}
