// The document list and the document doors that are the index's (to the Trash, a copy, a share link), for
// API clients: @liveworkspace/api-core's routes (routes/index-routes.ts), bound to this app's index, room and post.

import { createIndexRoutes } from '@liveworkspace/api-core/routes/index-routes';
import { linkLevelOffered } from '@liveworkspace/index-client';
import { DOCUMENT_CONVERSION_HEADER, readDocumentConversion } from '@livehuddle/api-schema';
import { countCommunityCopy } from '../community-service';
import { documentRoom } from '../document-client';
import { INDEX_APP } from '../index-service';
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
    filing: null,
    goesOffline: (request) =>
      readDocumentConversion(request.headers.get(DOCUMENT_CONVERSION_HEADER)) === 'offline',
    purgeOffline: (_ctx, _documentId, purge) => purge(),
    postTitle: (env, documentId, code) => documentRoom(env, documentId).communityPostTitle(code),
    countCopy: (...args) => countCommunityCopy(...args),
    capsCopyName: true,
    countsNamedCopies: false,
    // livehuddle offers no new Viewer link (docs/specs/013-workspace/share-roles.md "What a new share offers"): a client
    // asking for one is told so, never handed a Participant link that lets people speak and write.
    offersLevel: (level) => linkLevelOffered(INDEX_APP, level),
    setsSignIn: true,
  });
