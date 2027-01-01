// The site list and the site doors that are the index's (to the Trash, a copy, a share link, Archived, another folder), for
// API clients: @liveworkspace/api-core's routes (routes/index-routes.ts), bound to this app's index, room and post.

import { createIndexRoutes } from '@liveworkspace/api-core/routes/index-routes';
import { SITE_CONVERSION_HEADER, readSiteConversion } from '@livesites/api-schema';
import { communityService } from '../community-service';
import { siteRoom } from '../site-client';
import { teamPeople } from '../accounts/notify';
import { json, noContent } from '../responses';
import { requireOwner, type RouteContext } from './context';
import { clientFor, listAsked, refusal, shareLinkOf, summaryOf } from './index-adapters';

export const { handleList: handleSiteList, handleIndexRoutes: handleSiteIndexRoutes } =
  createIndexRoutes<RouteContext>({
    collection: 'sites',
    noun: 'site',
    json,
    noContent,
    requireOwner,
    index: { clientFor, listAsked, summaryOf, shareLinkOf, refusal },
    filing: { teamPeople: (...args) => teamPeople(...args) },
    goesOffline: (request) =>
      readSiteConversion(request.headers.get(SITE_CONVERSION_HEADER)) === 'offline',
    // The cloud copy is gone: the 204 says no purge date.
    purgeOffline: async (_ctx, _siteId, purge) => {
      await purge();
      return undefined;
    },
    postTitle: (env, siteId, code) => siteRoom(env, siteId).communityPostTitle(code),
    countCopy: (...args) => communityService.countCopy(...args),
    capsCopyName: false,
    countsNamedCopies: false,
    offersLevel: () => true,
    setsSignIn: true,
  });
