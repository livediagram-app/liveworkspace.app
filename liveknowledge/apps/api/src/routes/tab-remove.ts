// One tab out of a knowledgebase, as `DELETE .../tabs/<tab>` and `POST .../trash/<page>` both take it
// (docs/specs/030-knowledgebase/knowledgebases-and-pages.md "The page Trash"): a page goes to the page Trash; a
// connected file's row and a tab shared with another item are deleted as before. Each removal is written as a Tab
// Removed by its caller (docs/specs/013-workspace/automations.md), an agent's under its token's name.
import { SOMEONE, asTabWriter, writerOf } from '@liveworkspace/automations/room';
import { deleteTabRow } from '../db';
import type { DeletedTab } from '../db/tabs';
import { goesToTrash, trashPage } from '../document-room/page-trash';
import { authorOf } from './changesets';
import type { DocumentRouteContext } from './context';

/** Who removes the tabs of one request: their id, the author a Tab Removed rule reads, and the name the Trash keeps. */
export type Remover = {
  owner: string | null;
  author: Awaited<ReturnType<typeof authorOf>>;
  name: string;
};

export async function removerOf(ctx: DocumentRouteContext): Promise<Remover> {
  const owner = ctx.resolveOwner();
  const author = owner !== null ? await authorOf(ctx, owner) : SOMEONE;
  return { owner, author, name: ctx.token ? ctx.token.name || 'An agent' : author.name };
}

/** Pages gone to the Trash, as their watchers hear it (watching.md "Deleted"). */
export const watchedDelete = (tabs: readonly string[], by: Remover) => ({
  tabs,
  kind: 'deleted' as const,
  actor: () => (by.owner ? { id: by.owner, name: by.name } : null),
});

/** The tab out of the knowledgebase. `keepLast` refuses its last tab (`last`); null when the tab is not here.
 *  `trashed` says whether it went to the page Trash. */
export async function removeTab(
  ctx: DocumentRouteContext,
  documentId: string,
  tabId: string,
  by: Remover,
  opts: { keepLast: boolean },
): Promise<{ removed: DeletedTab | null | 'last'; trashed: boolean }> {
  const { env } = ctx;
  const toTrash = (await goesToTrash(env, tabId)) === true;
  const removed = await asTabWriter(
    env,
    'tab_removed',
    async () => writerOf(by.author, ctx.token ? { name: ctx.token.name ?? null } : null),
    () =>
      toTrash
        ? trashPage(env, documentId, tabId, { id: by.owner ?? '', name: by.name }, opts)
        : deleteTabRow(env, documentId, tabId, opts),
  );
  return { removed, trashed: toTrash };
}
