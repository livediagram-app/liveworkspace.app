// A knowledgebase's page Trash (docs/specs/030-knowledgebase/knowledgebases-and-pages.md "The page Trash"):
//   GET    /api/documents/<id>/trash                    the Trash, newest first        a Writer
//   POST   /api/documents/<id>/trash/<page>             a page and its subpages in     a Writer (page-trash-move.ts)
//   POST   /api/documents/<id>/trash/<page>/restore     a page and its subpages back   a Writer
//   DELETE /api/documents/<id>/trash/<page>             one deleted forever             an Editor, in person
//   DELETE /api/documents/<id>/trash                    Empty Trash                     an Editor, in person
// Each is on the whole knowledgebase: a link confined to one page, a Viewer and a Community visitor are refused. An
// Editor's token (an agent: trash_page, list_page_trash, restore_page) moves pages in, lists and restores, so it can
// undo its own move; removing a page for good is a person's alone, in the editor (owner 2026-12-07, Work Tracker
// 1626). The tab DELETE (document-subresource-routes.ts) still moves one page in, whoever sends it.
import { NOT_IN_TRASH, TRASH_IS_A_PERSONS } from '@liveknowledge/api-schema';
import { getDocument } from '../db';
import { deleteForever, emptyTrash, listTrash, restorePages } from '../document-room/page-trash';
import { settleCoursesOnPages } from '../knowledge/course-settle';
import { conflict, forbidden, json, methodNotAllowed, noContent } from '../responses';
import { relayDocumentTree } from '../room-tree';
import { gateGrant, missingDocument, writesPages, type DocumentRouteContext } from './context';
import { trashPageTree } from './page-trash-move';

const notInTrash = () =>
  json({ error: NOT_IN_TRASH, message: 'That page is not in the Trash.' }, { status: 404 });

/** Whether the path is one of this file's routes, read by its literal segments and length (the route probe's
 *  parity test sees each one). */
function isTrashPath(segments: readonly string[]): boolean {
  if (segments[1] !== 'documents' || segments[3] !== 'trash') return false;
  if (segments.length === 4) return true;
  if (segments.length === 5) return !!segments[4];
  return segments.length === 6 && !!segments[4] && segments[5] === 'restore';
}

/** Null when the path is not a Trash route. */
export async function handlePageTrashRoutes(ctx: DocumentRouteContext): Promise<Response | null> {
  const { segments, request, env } = ctx;
  if (!isTrashPath(segments)) return null;
  const id = segments[2]!;
  const document = await getDocument(env, id);
  if (!document) return missingDocument(ctx, id);
  const grant = await gateGrant(ctx, id, document.ownerId, document.teamId);
  if (!grant) return forbidden();
  if (grant.tabScope !== null || grant.community || !writesPages(grant)) return forbidden();
  const editor = grant.role === 'edit';
  const method = request.method;
  const page = segments[4];
  // An agent never removes a page for good: Delete Forever and Empty Trash are a person's, who decides.
  const forever = method === 'DELETE';
  if (ctx.token && forever) return forbidden(TRASH_IS_A_PERSONS);
  if (segments.length === 4) {
    if (method === 'GET') return json({ pages: await listTrash(env, id) });
    if (method !== 'DELETE') return methodNotAllowed();
    if (!editor) return forbidden();
    await emptyTrash(env, id);
    console.info('[trash] emptied', { documentId: id });
    return noContent();
  }
  if (segments.length === 6) {
    if (method !== 'POST') return methodNotAllowed();
    const outcome = await restorePages(env, id, page!);
    if (outcome === 'not_in_trash') return notInTrash();
    if (outcome === 'page_limit') return conflict('page_limit');
    console.info('[trash] restored', {
      documentId: id,
      pages: outcome.restored.length,
      topLevel: outcome.topLevel,
    });
    // Their courses count them again, and the index hears of it (courses.md "When a page changes").
    await settleCoursesOnPages(env, outcome.restored, Date.now());
    // Every open editor gets the pages back as placeholders its lazy load fills, the one that asked included.
    await relayDocumentTree(env, id, '[trash]');
    return json(outcome);
  }
  // A live page into the Trash, with every page under it (page-trash-move.ts).
  if (method === 'POST') return trashPageTree(ctx, document, page!);
  if (method !== 'DELETE') return methodNotAllowed();
  if (!editor) return forbidden();
  if (!(await deleteForever(env, id, page!))) return notInTrash();
  console.info('[trash] deleted forever', { documentId: id });
  return noContent();
}
