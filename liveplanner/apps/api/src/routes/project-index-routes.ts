// The project list and the project doors that are the index's (to the Trash, a copy, a share link, Archived, another folder), for
// API clients: @liveworkspace/api-core's routes (routes/index-routes.ts), bound to this app's index, room and post.

import { createIndexRoutes } from '@liveworkspace/api-core/routes/index-routes';
import { PROJECT_CONVERSION_HEADER, readProjectConversion } from '@liveplanner/api-schema';
import { communityService } from '../community-service';
import { planRoom } from '../plan-client';
import { teamPeople } from '../person/notify';
import { getParticipants } from '../person/profiles';
import { json, noContent } from '../responses';
import { requireOwner, type RouteContext } from './context';
import {
  clientFor,
  listAsked,
  refusal,
  sharedAsked,
  shareLinkOf,
  summaryOf,
} from './index-adapters';

export const { handleList: handleProjectList, handleIndexRoutes: handleProjectIndexRoutes } =
  createIndexRoutes<RouteContext>({
    collection: 'projects',
    noun: 'project',
    json,
    noContent,
    requireOwner,
    index: { clientFor, listAsked, sharedAsked, summaryOf, shareLinkOf, refusal },
    ownerNames: (env, ids) => getParticipants(env, ids),
    filing: { teamPeople: (...args) => teamPeople(...args) },
    goesOffline: (request) =>
      readProjectConversion(request.headers.get(PROJECT_CONVERSION_HEADER)) === 'offline',
    // Its cards go on in the browser, pictures included, so the purge that follows keeps their references at the media
    // service (docs/specs/026-plan/items.md "Offline plans"). Told first: the purge may run before the index answers. A
    // delete the index refuses (not the caller's to take, a lost connection) takes the note back, so a later purge of the
    // plan releases them as any other does.
    purgeOffline: async (ctx, projectId, purge) => {
      const room = planRoom(ctx.env, projectId);
      await room.keepImagesOnPurge(true);
      try {
        await purge();
      } catch (error) {
        await room.keepImagesOnPurge(false).catch(() => {});
        throw error;
      }
      return undefined;
    },
    postTitle: (env, projectId, code) => planRoom(env, projectId).communityPostTitle(code),
    countCopy: (...args) => communityService.countCopy(...args),
    capsCopyName: false,
    countsNamedCopies: true,
    offersLevel: () => true,
    setsSignIn: true,
  });
