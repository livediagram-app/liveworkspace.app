// The comment endpoints (docs/specs/024-agents/agent-presence.md "Comments", blueprint "REST"). livehuddle has no
// comments any more (docs/specs/002-project-scope/not-in-livehuddle.md "Comments, actions, links and notes"): the
// thread listing across a document still answers what is stored, and every write (add, delete-own, reply, resolve,
// reopen on a tab) answers 410 `comments_gone`, so stored threads stay exactly as they are.

import {
  createCommentList,
  loggedCommentRoutes,
} from '@liveworkspace/api-core/routes/comment-list';
import { threadsOfTab } from '../comments';
import { getDocument, getTab, tabIdsWithComments } from '../db';
import { json, methodNotAllowed } from '../responses';
import type { DocumentEnv, TabDTO } from '../types';
import {
  deniedOnTab,
  gateRead,
  grantOn,
  missingDocument,
  type DocumentRouteContext,
} from './context';

type Doc = NonNullable<Awaited<ReturnType<typeof getDocument>>>;

// The thread verbs a tab's comment path once took (its last segment).
const THREAD_VERBS: ReadonlySet<string> = new Set(['reply', 'resolve', 'reopen']);

// A comment write: livehuddle takes none.
const commentsGone = () =>
  json(
    {
      error: 'comments_gone',
      message: 'livehuddle has no comments; existing threads stay readable',
    },
    { status: 410 },
  );

const idKey = 'documentId';

const listThreads = createCommentList<DocumentEnv, DocumentRouteContext, Doc, TabDTO>({
  idKey,
  json,
  getItem: (...args) => getDocument(...args),
  missingItem: missingDocument,
  gateRead: (ctx, document, tabId) =>
    gateRead(ctx, document.id, document.ownerId, document.teamId, tabId),
  deniedOnTab,
  grantOn,
  tabIdsWithComments: (...args) => tabIdsWithComments(...args),
  getTab: (...args) => getTab(...args),
  threadsOf: (_env, _documentId, tab, status, viewer) => threadsOfTab(tab, status, viewer),
});

export const handleCommentRoutes = loggedCommentRoutes({ idKey, ownVerb: 'delete' }, commentRoute);

function commentRoute(ctx: DocumentRouteContext): Promise<Response> | Response | null {
  const { segments, request } = ctx;
  const id = segments[2]!;
  if (segments.length === 4 && segments[3] === 'comments')
    return request.method === 'GET' ? listThreads(ctx, id) : methodNotAllowed();
  if (segments[3] !== 'tabs' || segments[5] !== 'comments') return null;
  if (segments.length === 6 && request.method === 'POST') return commentsGone();
  if (segments.length === 7 && request.method === 'DELETE') return commentsGone();
  if (segments.length === 8 && THREAD_VERBS.has(segments[7]!))
    return request.method === 'POST' ? commentsGone() : methodNotAllowed();
  return null;
}
