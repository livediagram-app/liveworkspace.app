// The document list and the document doors that are the index's (to the Trash, a copy, a share link, Archived, another folder), for
// API clients: @liveworkspace/api-core's routes (routes/index-routes.ts), bound to this app's index, room and post.

import { createIndexRoutes } from '@liveworkspace/api-core/routes/index-routes';
import { DOCUMENT_CONVERSION_HEADER, readDocumentConversion } from '@livediagram/api-schema';
import { countCommunityCopy } from '../community-service';
import { documentRoom } from '../document-client';
import { teamPeople } from '../liveworkspace/team-people';
import { getParticipants } from '../liveworkspace/profiles';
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
    purgeOffline: (_ctx, _documentId, purge) => purge(),
    postTitle: (env, documentId, code) => documentRoom(env, documentId).communityPostTitle(code),
    countCopy: (...args) => countCommunityCopy(...args),
    capsCopyName: true,
    countsNamedCopies: false,
    offersLevel: () => true,
    setsSignIn: true,
  });
