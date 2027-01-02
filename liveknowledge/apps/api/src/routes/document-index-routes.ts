// The document list and the document doors that are the index's (to the Trash, a copy, a share link, Archived, another folder), for
// API clients: @liveworkspace/api-core's routes (routes/index-routes.ts), bound to this app's index, room and post.

import { createIndexRoutes } from '@liveworkspace/api-core/routes/index-routes';
import { DOCUMENT_CONVERSION_HEADER, readDocumentConversion } from '@liveknowledge/api-schema';
import { communityService } from '../community-service';
import { documentRoom } from '../document-client';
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

export const { handleList: handleDocumentList, handleIndexRoutes: handleDocumentIndexRoutes } =
  createIndexRoutes<RouteContext>({
    collection: 'documents',
    noun: 'document',
    json,
    noContent,
    requireOwner,
    index: { clientFor, listAsked, sharedAsked, summaryOf, shareLinkOf, refusal },
    ownerNames: (env, ids) => getParticipants(env, ids),
    filing: { teamPeople: (...args) => teamPeople(...args) },
    goesOffline: (request) =>
      readDocumentConversion(request.headers.get(DOCUMENT_CONVERSION_HEADER)) === 'offline',
    // The cloud copy is gone: the 204 says no purge date.
    purgeOffline: async (_ctx, _documentId, purge) => {
      await purge();
      return undefined;
    },
    postTitle: (env, documentId, code) => documentRoom(env, documentId).communityPostTitle(code),
    countCopy: (...args) => communityService.countCopy(...args),
    capsCopyName: false,
    countsNamedCopies: false,
    offersLevel: () => true,
    // A document's sign-in rule is set at the index (the Share dialog), never by this door.
    setsSignIn: false,
  });
