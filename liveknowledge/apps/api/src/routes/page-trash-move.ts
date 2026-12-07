// `POST /api/documents/<id>/trash/<page>`: a live page and every page under it into the knowledgebase's page Trash,
// as the editor's Delete takes them (docs/specs/030-knowledgebase/knowledgebases-and-pages.md "The page Trash",
// "Agents"; blueprint page-tree.md "The page Trash"). The door an agent's trash_page and delete_document with a page
// use, so a folder never leaves its subpages behind. The caller's gate is page-trash-routes.ts's.
import type { TrashPagesResponse } from '@liveknowledge/api-schema';
import { isConnectedRow, pageSubtreeIds } from '@liveknowledge/document';
import { readStoredPages } from '../document-room/page-tree-store';
import { pageNamed, pageUnknownBody } from '../knowledge/page-read';
import { noteWatched } from '../knowledge/watch-notes';
import { conflict, json } from '../responses';
import { relayDocumentTree } from '../room-tree';
import type { DocumentDTO } from '../types';
import type { DocumentRouteContext } from './context';
import { removeTab, removerOf, watchedDelete } from './tab-remove';

// The pages of a subtree whose tab is locked (`$.locked`): the editor's Delete is refused for them, so this is too.
async function lockedIn(ctx: DocumentRouteContext, ids: readonly string[]): Promise<string[]> {
  const { results } = await ctx.env.DOCUMENT_DB.prepare(
    `SELECT id FROM tabs WHERE id IN (SELECT value FROM json_each(?))
        AND json_valid(data) AND json_extract(data, '$.locked') = 1`,
  )
    .bind(JSON.stringify(ids))
    .all<{ id: string }>();
  return (results ?? []).map((r) => r.id);
}

// The path's segment as written: a title may carry spaces; a malformed escape names no page.
const decoded = (segment: string) => {
  try {
    return decodeURIComponent(segment);
  } catch {
    return '';
  }
};

export async function trashPageTree(
  ctx: DocumentRouteContext,
  document: DocumentDTO,
  segment: string,
): Promise<Response> {
  const { env } = ctx;
  const ref = decoded(segment);
  const id = document.id;
  // A page by its id, or its title when one page alone has it; never a connected file's row.
  const pages = document.tabs.filter((t) => !isConnectedRow(t));
  const found = pageNamed(pages, ref);
  if (!found || found === 'ambiguous')
    return json(pageUnknownBody(pages, ref, found), { status: 409 });
  const stored = await readStoredPages(env, id);
  const subtree = pageSubtreeIds(stored, found.id);
  const connected = new Set(stored.filter((p) => p.connection).map((p) => p.id));
  const pageIds = subtree.filter((tab) => !connected.has(tab));
  // A knowledgebase always keeps a page.
  if (pageIds.length === 0 || pageIds.length >= stored.length - connected.size)
    return conflict('last_tab');
  const locked = await lockedIn(ctx, pageIds);
  if (locked.length > 0) {
    const names = locked.map((tab) => `"${pages.find((p) => p.id === tab)?.name ?? tab}"`);
    return json(
      {
        error: 'page_locked',
        message: `${names.join(', ')} ${locked.length === 1 ? 'is' : 'are'} locked: a person unlocks a page before it is deleted.`,
      },
      { status: 409 },
    );
  }
  const by = await removerOf(ctx);
  // Deepest first, as the editor sends its deletes, so a page never stands under a parent already gone. A token's
  // delete keeps the last page inside each write too, so two at once never take every page.
  const trashed: string[] = [];
  for (const tab of [...subtree].reverse()) {
    const { removed, trashed: toTrash } = await removeTab(ctx, id, tab, by, {
      keepLast: !!ctx.token,
    });
    if (removed === 'last') break;
    if (toTrash && removed) trashed.push(tab);
  }
  trashed.reverse();
  if (!trashed.includes(found.id)) return conflict('last_tab');
  await noteWatched(env, watchedDelete(trashed, by));
  // Every open editor drops the pages, as a restore tells them it brought them back.
  await relayDocumentTree(env, id, '[trash]');
  console.info('[trash] moved', {
    documentId: id,
    pages: trashed.length,
    agent: !!ctx.token,
  });
  return json({
    page: found.id,
    title: found.name,
    trashed,
    subpages: trashed.length - 1,
  } satisfies TrashPagesResponse);
}
