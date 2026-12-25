// One tab out of a knowledgebase, as `DELETE .../tabs/<tab>` and `POST .../trash/<page>` both take it
// (docs/specs/030-knowledgebase/knowledgebases-and-pages.md "The page Trash"): a page goes to the page Trash; a
// connected file's row and a tab shared with another item are deleted as before. Each removal is written as a Tab
// Removed by its caller (docs/specs/013-workspace/automations.md), an agent's under its token's name.
import { SOMEONE, asTabWriter, writerOf } from '@liveworkspace/automations/room';
import { deleteTabRow } from '../db';
import type { DeletedTab } from '../db/tabs';
import { COURSES_PUSH_DELAY_MS, settleCoursesOnPage } from '../knowledge/course-settle';
import { goesToTrash, trashPage } from '../document-room/page-trash';
import { authorOf } from './changesets';
import type { DocumentRouteContext } from './context';

/** Who removes the tabs of one request: their id, the author a Tab Removed rule reads, and the name the Trash keeps. */
export type Remover = {
  owner: string | null;
  author: Awaited<ReturnType<typeof authorOf>>;
  name: string;
  /** An agent's token's name when an agent removes them (its owner is `owner`), else null. */
  agent: string | null;
};

export async function removerOf(ctx: DocumentRouteContext): Promise<Remover> {
  const owner = ctx.resolveOwner();
  const author = owner !== null ? await authorOf(ctx, owner) : SOMEONE;
  const agent = ctx.token ? ctx.token.name || 'An agent' : null;
  return { owner, author, name: agent ?? author.name, agent };
}

/** Pages gone to the Trash, as their watchers hear it (watching.md "Deleted"). An agent's is credited to the agent
 *  and the person it acts for, as its saves are (watch-notes.ts writerActor), so Recent never reads it as "You". */
export const watchedDelete = (tabs: readonly string[], by: Remover) => ({
  tabs,
  kind: 'deleted' as const,
  actor: Object.assign(() => (by.owner ? { id: by.owner, name: by.name } : null), {
    ...(by.agent && by.owner ? { who: { id: by.owner, agent: by.agent } } : {}),
  }),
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
  // Its courses go on without the page (courses.md "When a page changes"), and the index hears of it.
  if (removed !== null && removed !== 'last' && (await settleCoursesOnPage(env, tabId, Date.now())))
    env.COURSES_OWED?.(Date.now() + COURSES_PUSH_DELAY_MS);
  return { removed, trashed: toTrash };
}
