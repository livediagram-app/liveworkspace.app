// The design list and the design doors that are the index's (to the Trash, a copy, a share link, Archived, another folder), for
// API clients: @liveworkspace/api-core's routes (routes/index-routes.ts), bound to this app's index, room and post.

import { createIndexRoutes } from '@liveworkspace/api-core/routes/index-routes';
import { DESIGN_CONVERSION_HEADER, readDesignConversion } from '@livedesign/api-schema';
import { communityService } from '../community-service';
import { designRoom } from '../design-client';
import { teamPeople } from '../accounts/notify';
import { readParticipants } from '../accounts/profiles';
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

export const { handleList: handleDesignList, handleIndexRoutes: handleDesignIndexRoutes } =
  createIndexRoutes<RouteContext>({
    collection: 'designs',
    noun: 'design',
    json,
    noContent,
    requireOwner,
    index: { clientFor, listAsked, sharedAsked, summaryOf, shareLinkOf, refusal },
    ownerNames: (env, ids) => readParticipants(env, ids),
    filing: { teamPeople: (...args) => teamPeople(...args) },
    goesOffline: (request) =>
      readDesignConversion(request.headers.get(DESIGN_CONVERSION_HEADER)) === 'offline',
    // The cloud copy is gone: the 204 says no purge date.
    purgeOffline: async (_ctx, _designId, purge) => {
      await purge();
      return undefined;
    },
    postTitle: (env, designId, code) => designRoom(env, designId).communityPostTitle(code),
    countCopy: (...args) => communityService.countCopy(...args),
    capsCopyName: false,
    countsNamedCopies: false,
    offersLevel: () => true,
    setsSignIn: true,
  });
