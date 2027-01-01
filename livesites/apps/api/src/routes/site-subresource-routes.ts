// /api/sites/<id>/... inside the site's Durable Object: per-tab content, pages, comments, agent
// presence and changesets.

import { redactTabForCommunity } from '@liveworkspace/community/app';
import { withoutFileLinks } from '@livesites/design/site';
import { peopleForReader } from '@liveworkspace/api-kit/hidden-people';
import { redactCommentAuthorIds } from '../comments';
import { deleteTabRow, getSite, getSiteForSave, getTab } from '../db';
import { indexFor } from '../index-service';
import { conflict, forbidden, json, missingAuth, noContent, notFound } from '../responses';
import { tabEtag } from '@livesites/api-schema';
import { handleTabPut, refuseTokenTabPut } from './tab-put-route';
import { handleTabDelta } from './tab-delta-route';
import { TAB_DELTA_SEGMENT } from '@liveworkspace/api-schema/tab-delta';
import { handleTabRename } from './tab-name-route';
import { handleTabStyle } from './tab-style-route';
import { handleTabSite } from './tab-site-route';
import { authorOf, handleChangesetRoutes, refreshAfterRead } from './changesets';
import { SOMEONE, asTabWriter, writerOf } from '@liveworkspace/automations/room';
import { handleAutomationRoutes } from './automation-routes';
import { handleEnquiryRoutes } from '../enquiries/enquiry-routes';
import { handlePublishRoutes } from '../publish/publish-routes';
import { handleCommentRoutes } from './comment-routes';
import { handleComponentRoutes } from './component-routes';
import { handleNotifyAction } from './notify-action-route';
import { handleAgentPresenceRoute } from './agent-presence-routes';
import { handleTabRender } from './tab-render-route';
import { handleTabLink } from './tab-link-route';
import {
  COMMUNITY_CONTENT,
  deniedEdit,
  deniedOnTab,
  gateEdit,
  gateGrant,
  grantCallerOf,
  missingSite,
  requireOwner,
  type SiteRouteContext,
} from './context';
import { answerTabView, parseViewQuery } from './site-views-route';

// Tab-content sub-resource routes for /api/sites/<id>/...,
// split out of sites.ts. Returns a Response when it handles the path, or
// null to let the main dispatcher fall through to the remaining routes.
export async function handleSiteSubresources(ctx: SiteRouteContext): Promise<Response | null> {
  const { request, env, segments } = ctx;
  // Publishing the site's site (docs/specs/040-publishing/blueprints/publish-api.md "Doors").
  const publish = await handlePublishRoutes(ctx);
  if (publish) return publish;
  // The site's Automations (docs/specs/013-workspace/automations.md).
  const automations = await handleAutomationRoutes(ctx);
  if (automations) return automations;
  // What visitors sent through its Contact forms (docs/specs/040-publishing/enquiries.md).
  const enquiries = await handleEnquiryRoutes(ctx);
  if (enquiries) return enquiries;
  // Agent changesets (docs/specs/024-agents/agent-changesets.md).
  const changesets = await handleChangesetRoutes(ctx);
  if (changesets) return changesets;
  // The component library (docs/specs/009-elements/components.md).
  const components = await handleComponentRoutes(ctx);
  if (components) return components;
  // /api/sites/<id>/tabs/<tabId>
  //   GET:     full tab payload. READ access: owner or ANY valid
  //            share code (view OR edit) for this site, so
  //            view-only visitors can load tab content (docs/specs/014-identity/auth-and-guest-access.md +
  //            docs/specs/006-site/per-tab-storage.md). This is a viewer's only path to content:
  //            the share resolve returns summaries, and the
  //            realtime room relays ops, not snapshots.
  //   PUT:     upsert one tab. Body is a Tab. orderIndex falls
  //            through the existing row, or appends when new.
  //   DELETE:  remove one tab.
  //   PUT / DELETE are writes: owner or edit-role only.
  // /api/sites/<id>/tabs/<tabId>/pages: a tab's restyle by an agent (docs/specs/015-api/mcp-server.md §4.9g).
  if (
    segments.length === 6 &&
    segments[3] === 'tabs' &&
    segments[5] === 'pages' &&
    ctx.request.method === 'POST'
  ) {
    return handleTabStyle(ctx, segments[2]!, segments[4]!);
  }
  // /api/sites/<id>/tabs/<tabId>/site: an agent's site changes (docs/specs/024-agents/site-for-agents.md).
  if (
    segments.length === 6 &&
    segments[3] === 'tabs' &&
    segments[5] === 'site' &&
    ctx.request.method === 'POST'
  ) {
    return handleTabSite(ctx, segments[2]!, segments[4]!);
  }
  // /api/sites/<id>/tabs/<tabId>/name: a tab rename (docs/specs/024-agents/agent-changesets.md).
  if (
    segments.length === 6 &&
    segments[3] === 'tabs' &&
    segments[5] === 'name' &&
    request.method === 'PUT'
  ) {
    return handleTabRename(ctx, segments[2]!, segments[4]!);
  }
  if (
    segments.length === 6 &&
    segments[3] === 'tabs' &&
    segments[5] === TAB_DELTA_SEGMENT &&
    request.method === 'POST'
  ) {
    const id = segments[2]!;
    const tabId = segments[4]!;
    // The tab PUT's doors, in its order (docs/specs/006-site/delta-saves.md "How the api applies it").
    const refused = refuseTokenTabPut(ctx, id, tabId);
    if (refused) return refused;
    const owner = requireOwner(ctx);
    if (owner instanceof Response) return owner;
    const saving = await getSiteForSave(env, id);
    if (!saving) return missingSite(ctx, id);
    const allowed = await gateEdit(ctx, id, saving.ownerId, saving.teamId, tabId);
    if (!allowed) return deniedEdit(ctx, id, tabId);
    return handleTabDelta(ctx, saving, tabId, owner);
  }
  if (segments.length === 5 && segments[3] === 'tabs') {
    const id = segments[2]!;
    const tabId = segments[4]!;
    if (request.method === 'PUT') {
      const refused = refuseTokenTabPut(ctx, id, tabId);
      if (refused) return refused;
    }
    // A read needs only a grant: a link visitor with no identity (docs/specs/015-api/api.md) reads with its share code
    // alone, as a page in a frame (which never hands off for a guest token) and anyone whose guest handoff failed do.
    // Every write needs a caller.
    const caller = ctx.resolveOwner();
    if (caller === null && request.method !== 'GET') return missingAuth();
    // A save reads only what it needs of the site, in one query (getSiteForSave): it runs on
    // every autosave.
    if (request.method === 'PUT' && caller !== null) {
      const saving = await getSiteForSave(env, id);
      if (!saving) return missingSite(ctx, id);
      // Owner or edit-role share visitor only, and a tab-scoped visitor on their own tab only.
      const allowed = await gateEdit(ctx, id, saving.ownerId, saving.teamId, tabId);
      if (!allowed) return deniedEdit(ctx, id, tabId);
      return handleTabPut(ctx, saving, tabId, caller);
    }
    const existing = await getSite(env, id);
    if (!existing) return missingSite(ctx, id);

    if (request.method === 'GET') {
      // A site view (docs/specs/024-agents/site-views.md): checked before any read, rendered
      // after the same gate and redaction as the plain tab.
      const view = parseViewQuery(new URL(request.url), 'tab');
      if (view instanceof Response) return view;
      // Naming the tab confines a tab-scoped link to its own tab
      // (docs/specs/013-workspace/tab-scoped-share-links.md). Every other tab reads as missing: 404, no
      // existence leak.
      // The grant itself, not a yes/no: it already says whether the visitor came through a Community link.
      const grant = await gateGrant(ctx, id, existing.ownerId, existing.teamId, COMMUNITY_CONTENT);
      if (!grant || (grant.tabScope !== null && grant.tabScope !== tabId)) {
        return deniedOnTab(ctx, existing);
      }
      const tab = await getTab(env, id, tabId);
      if (!tab) return notFound();
      // An agent's read shows it on this tab (docs/specs/024-agents/agent-presence.md "Presence").
      if (caller !== null) refreshAfterRead(ctx, existing, tabId, caller);
      // Blank other people's comment author ids before handing the tab
      // to a non-owner: a visitor should only ever see their OWN author
      // id (so they can delete-own), never another participant's owner
      // id. The site owner sees everything (viewerId === ownerId is a
      // no-op). Same anti-claim posture as redactOwner on the site.
      //
      // A Community visitor gets the tab without its conversation or its people
      // (docs/specs/025-community/community.md "Viewing a post's design").
      const safe =
        caller === existing.ownerId
          ? tab
          : grant.community
            ? // Nor which other item a connected tab stands for (connected-tabs.md), nor an embedded file's link.
              { ...withoutFileLinks(redactTabForCommunity(tab)), connection: undefined }
            : // A Viewer reads names, not other people's ids (share-roles.md "Ids a Viewer sees").
              peopleForReader(
                { ...tab, elements: redactCommentAuthorIds(tab.elements, caller) },
                grant.role,
                caller,
              );
      // Views are the agents' reads, so each needs a caller.
      if (view) {
        return caller === null ? missingAuth() : answerTabView(ctx, view, existing, safe);
      }
      // The revision as a weak ETag too (docs/specs/024-agents/agent-changesets.md "The tab
      // revision", CS5).
      return json({ tab: safe }, { headers: { ETag: tabEtag(tab.rev) } });
    }

    // Writes below: owner or edit-role share visitor only, and a tab-scoped
    // visitor on their own tab only.
    const allowed = await gateEdit(ctx, id, existing.ownerId, existing.teamId, tabId);
    if (!allowed) return deniedEdit(ctx, id, tabId);
    if (request.method === 'DELETE') {
      // A tab-scoped link can't delete the tab it is scoped to: that would
      // end its own link, and the site's structure isn't the visitor's.
      const grant = await gateGrant(ctx, id, existing.ownerId, existing.teamId);
      if (grant?.tabScope !== null) return forbidden();
      // A tab this site does not have deletes nothing: said, not answered as done.
      if (!existing.tabs.some((t) => t.id === tabId)) return notFound();
      // An agent or the CLI (a token) may not delete the last tab (docs/specs/015-api/mcp-server.md
      // §4.17). The editor is let through: its saves and deletes race, so adding a tab and deleting
      // the other in one save can reach here first.
      if (ctx.token && existing.tabs.length <= 1) return conflict('last_tab');
      // Read before the gates' awaits, the count is checked again in the delete itself, so two token deletes at
      // once can't take the last two tabs.
      // Whoever removes it, for a Tab Removed rule (docs/specs/013-workspace/automations.md).
      const removed = await asTabWriter(
        env,
        'tab_removed',
        async () => {
          const owner = ctx.resolveOwner();
          const author = owner !== null ? await authorOf(ctx, owner) : SOMEONE;
          return writerOf(author, ctx.token ? { name: ctx.token.name ?? null } : null);
        },
        () => deleteTabRow(env, id, tabId, { keepLast: !!ctx.token }),
      );
      if (removed === 'last') return conflict('last_tab');
      // The links scoped to it go with it (docs/specs/013-workspace/tab-scoped-share-links.md "The tab must still
      // belong to the site"): the index revokes them and their holders leave the editor as on a revoke. Asked as
      // the caller, off the response path; a link the index keeps opens nothing here meanwhile, since the tab reads
      // as missing.
      const client = indexFor(env, grantCallerOf(ctx));
      if (client)
        ctx.waitUntil?.(
          client
            .listShareLinks(id)
            .then(({ links }) =>
              Promise.all(
                links.filter((l) => l.tabId === tabId).map((l) => client.revokeShareLink(l.code)),
              ),
            )
            .catch((err: unknown) =>
              console.warn('[sites] tab links not revoked', { error: String(err) }),
            ),
        );
      return noContent();
    }
  }

  // The comment endpoints (docs/specs/024-agents/agent-presence.md "Comments").
  // /api/sites/<id>/notify-action: the email for an action just assigned (assigned-actions.md).
  if (segments.length === 4 && segments[3] === 'notify-action') {
    return handleNotifyAction(ctx, segments[2]!);
  }
  const comments = await handleCommentRoutes(ctx);
  if (comments) return comments;
  // Agent presence (docs/specs/024-agents/agent-presence.md "Presence").
  const presence = await handleAgentPresenceRoute(ctx);
  if (presence) return presence;
  // One tab drawn by the shared renderer (docs/specs/015-api/api.md).
  const rendered = await handleTabRender(ctx);
  if (rendered) return rendered;

  // /api/sites/<id>/tabs/<tabId>/link: share a tab from another of the caller's sites into this one.
  const linked = await handleTabLink(ctx);
  if (linked) return linked;

  return null;
}

// A refused per-tab request. A caller holding SOME grant on the site was
// refused this tab because their link is scoped to another one
// (docs/specs/013-workspace/tab-scoped-share-links.md): the tab reads as missing, 404, so its existence
// doesn't leak. Anyone else gets the usual 403.
