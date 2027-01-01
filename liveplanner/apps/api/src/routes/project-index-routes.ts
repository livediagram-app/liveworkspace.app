// The plan list and the plan doors that are the index's (to the Trash, a copy, a share link), for API clients
// (index-adapters.ts).

import { PROJECT_CONVERSION_HEADER, readProjectConversion } from '@liveplanner/api-schema';
import { clientRateKey } from '@liveworkspace/api-kit/client-ip';
import {
  archiveDoorOf,
  listAskedOf,
  moveDoorOf,
  throughArchiveDoor,
  throughMoveDoor,
  applyShareSignIn,
  shareLinkAskedOf,
  shareSignInAskedOf,
} from '@liveworkspace/index-app';
import { communityService } from '../community-service';
import { capStoredName } from '@liveworkspace/api-kit/stored-name';
import { planRoom } from '../plan-client';
import { json, noContent } from '../responses';
import { teamPeople } from '../person/notify';
import { purgeAtHeaders } from '@liveplanner/api-schema';
import { readOptionalBody, requireOwner, shareAccessOf, type RouteContext } from './context';
import { clientFor, listAsked, refusal, shareLinkOf, summaryOf } from './index-adapters';

// GET /api/projects.
export async function handleProjectList(ctx: RouteContext): Promise<Response> {
  const owner = requireOwner(ctx);
  if (owner instanceof Response) return owner;
  // `?team=all&q=...&limit=...`: mine and every joined team, searched and capped at the index, in one page (the MCP's
  // find); without them, the personal library, every page. `&archived=1`: the caller's Archived instead.
  const asked = listAskedOf(ctx.url.searchParams);
  if ('error' in asked) return json(asked, { status: 400 });
  const client = clientFor(ctx);
  if (client instanceof Response) return client;
  try {
    const items = await listAsked(client, asked);
    return json({ projects: items.map(summaryOf) });
  } catch (err) {
    return refusal(err);
  }
}

// DELETE /api/projects/:id, POST /api/projects/:id/copy, /share, /archive, /unarchive and /move (GET too). Null for anything else.
export async function handleProjectIndexRoutes(ctx: RouteContext): Promise<Response | null> {
  const { request, segments, url } = ctx;
  const id = segments[2];
  if (!id) return null;
  const isDelete = segments.length === 3 && request.method === 'DELETE';
  const isCopy = segments.length === 4 && segments[3] === 'copy' && request.method === 'POST';
  const isShare = segments.length === 4 && segments[3] === 'share' && request.method === 'POST';
  // To the owner's Archived and back out (@liveworkspace/index-app archive-doors.ts).
  const archiveDoor = archiveDoorOf(segments, request.method);
  // To another folder or space, and what that would do (@liveworkspace/index-app move-doors.ts).
  const moveDoor = moveDoorOf(segments, request.method);
  if (!isDelete && !isCopy && !isShare && !archiveDoor && !moveDoor) return null;
  const client = clientFor(ctx);
  if (client instanceof Response) return client;
  if (moveDoor) {
    const personId = requireOwner(ctx);
    if (personId instanceof Response) return personId;
    const done = await throughMoveDoor({
      client,
      door: moveDoor,
      itemId: id,
      team: url.searchParams.get('team'),
      body: moveDoor === 'move' ? await readOptionalBody(request) : {},
      personId,
      teams: ctx.teams,
      peopleOf: (spaceId) => teamPeople(ctx.env, spaceId),
    });
    if ('error' in done) {
      const { status, ...refused } = done;
      return json(refused, { status });
    }
    return json('move' in done ? done : { project: summaryOf(done.item) });
  }
  try {
    if (isDelete) {
      // Taken offline (Offline Mode): the cloud copy goes for good, not to the Trash.
      if (readProjectConversion(request.headers.get(PROJECT_CONVERSION_HEADER)) === 'offline') {
        // Its cards go on in the browser, pictures included, so the purge that follows keeps their references at
        // the media service (docs/specs/026-plan/items.md "Offline plans"). Told first: the purge may run before
        // the index answers. A delete the index refuses (not the caller's to take, a lost connection) takes the note
        // back, so a later purge of the plan releases them as any other does.
        const room = planRoom(ctx.env, id);
        await room.keepImagesOnPurge(true);
        try {
          await client.deleteItem(id, { permanent: true, reason: 'offline' });
        } catch (error) {
          await room.keepImagesOnPurge(false).catch(() => {});
          throw error;
        }
        return noContent();
      }
      const permanent = ['1', 'true'].includes(url.searchParams.get('permanent') ?? '');
      // To the Trash, an API client hears 410 for one already there (its purge clock is not restarted).
      // A move into the Trash says its purge date beside the 204 (X-Trash-Purge-At, by the space's tier).
      const moved = await client.deleteItem(id, { permanent, fromLive: !permanent });
      return noContent(purgeAtHeaders(moved));
    }
    const body = await readOptionalBody(request);
    if (archiveDoor) {
      const item = await throughArchiveDoor(client, archiveDoor, id, body);
      if ('error' in item) return json(item, { status: 400 });
      return json({ project: summaryOf(item) });
    }
    if (isCopy) {
      // A copy through a Community post's link is named after the post (docs/specs/025-community/community.md
      // "Viewing a post's plan"): the author's own plan name was never published.
      const share = shareAccessOf(request);
      const named = typeof body.name === 'string' ? body.name : '';
      const post = share ? await planRoom(ctx.env, id).communityPostTitle(share.code) : null;
      const title = named || (post ? capStoredName(post, null, 'project') : '');
      // A copy through the post's open link counts toward it: once per copier, and at most a few from one network,
      // so it is counted here, where the copier's network is known, before the index copies (whose own count,
      // routes/internal-items.ts, then adds nothing).
      const copier = ctx.verifiedUserId ?? ctx.resolveOwner();
      if (post !== null && copier)
        await communityService.countCopy(ctx.env, id, copier, clientRateKey(request));
      const { item } = await client.copyItem(id, title ? { title } : {}, share);
      return json({ project: { ...summaryOf(item), tabs: [] } }, { status: 201 });
    }
    // The link's role, expiry and tab, refused when unreadable, never dropped to the default (shareLinkAskedOf).
    const ask = shareLinkAskedOf(body);
    if ('error' in ask) return json(ask, { status: 400 });
    // Require Sign In and email domains (one-explorer-contracts.md "Sharing and access"): the item's one rule, set before
    // the link so it opens behind it; left as it is when the body names neither.
    const asked = shareSignInAskedOf(body);
    if ('error' in asked) return json(asked, { status: 400 });
    const signIn = await applyShareSignIn(client, id, asked.rule);
    const { link } = await client.createShareLink(id, ask.link);
    return json({ link: shareLinkOf(link), ...(signIn ? { signIn } : {}) }, { status: 201 });
  } catch (err) {
    return refusal(err);
  }
}
