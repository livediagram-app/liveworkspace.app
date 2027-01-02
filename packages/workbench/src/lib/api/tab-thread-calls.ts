// A tab's comment endpoints and its link into another item (each product's docs/specs/006-*/per-tab-storage.md): the part
// of every editor's tab calls that is no save of the tab (./tab-calls.ts, which hands these on with its own).
import type { TabCallsConfig } from './tab-calls';

export type AddedComment = {
  id: string;
  text: string;
  createdAt: number;
  authorName: string;
  authorColor: string;
};

type Core<NoGrant> = TabCallsConfig<{ id: string; elements: { type: string }[] }, NoGrant>['core'];

export function createTabThreadCalls<Summary, NoGrant>(config: {
  core: Pick<Core<NoGrant>, 'API_BASE' | 'apiFetch' | 'apiHeaders' | 'expectOk' | 'expectOkVoid'>;
  itemPath: string;
}) {
  const { core, itemPath } = config;
  const enc = encodeURIComponent;
  const commentsUrl = (itemId: string, tabId: string) =>
    `${core.API_BASE}/${itemPath}/${enc(itemId)}/tabs/${enc(tabId)}/comments`;

  // Append a comment to one element's thread on a tab: the write path of a view-role visitor, whose contribution
  // has no autosave to ride. Answers the created comment so the caller merges it without a refetch. `mentions` are
  // the teammates it @-tags (cleaned server-side); `cell` the table cell it is on, where the product has them. `name`
  // is the caller's display name, the one on their cursor, for a server that has no profile name to stamp.
  async function addComment(
    ownerId: string,
    itemId: string,
    tabId: string,
    elementId: string,
    text: string,
    shareCode: string | null = null,
    mentions?: unknown[],
    cell?: string,
    name?: string,
  ): Promise<AddedComment> {
    const res = await core.apiFetch(commentsUrl(itemId, tabId), {
      method: 'POST',
      headers: await core.apiHeaders(ownerId, { share: shareCode, body: true }),
      body: JSON.stringify({
        elementId,
        text,
        ...(mentions?.length ? { mentions } : {}),
        ...(cell !== undefined ? { cell } : {}),
        ...(name ? { name } : {}),
      }),
    });
    return core.expectOk<{ comment: AddedComment }>(res, 'add comment').then((b) => b.comment);
  }

  // Delete a comment you authored: the server authorises it on the comment's stamped author, so a view-role visitor
  // can remove their OWN comment without edit rights.
  async function deleteComment(
    ownerId: string,
    itemId: string,
    tabId: string,
    commentId: string,
    shareCode: string | null = null,
  ): Promise<void> {
    const res = await core.apiFetch(`${commentsUrl(itemId, tabId)}/${enc(commentId)}`, {
      method: 'DELETE',
      headers: await core.apiHeaders(ownerId, { share: shareCode }),
    });
    await core.expectOkVoid(res, 'delete comment');
  }

  // Resolve or reopen a thread through the comment endpoints: the path of a session that may comment but not edit.
  // The thread is named by any of its comments.
  async function setThreadResolved(
    ownerId: string,
    itemId: string,
    tabId: string,
    commentId: string,
    resolved: boolean,
    shareCode: string | null = null,
  ): Promise<void> {
    const verb = resolved ? 'resolve' : 'reopen';
    const res = await core.apiFetch(`${commentsUrl(itemId, tabId)}/${enc(commentId)}/${verb}`, {
      method: 'POST',
      headers: await core.apiHeaders(ownerId, { share: shareCode }),
    });
    await core.expectOkVoid(res, `${verb} thread`);
  }

  // Share a tab of `fromItemId` into another of the caller's items: after this both hold the tab, and an edit in
  // either reaches the other. Answers the tab as the target now holds it.
  async function linkTab(
    ownerId: string,
    itemId: string,
    tabId: string,
    fromItemId: string,
  ): Promise<Summary> {
    const res = await core.apiFetch(
      `${core.API_BASE}/${itemPath}/${enc(itemId)}/tabs/${enc(tabId)}/link`,
      {
        method: 'POST',
        headers: {
          ...((await core.apiHeaders(ownerId)) as Record<string, string>),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ from: fromItemId }),
      },
    );
    return core.expectOk<{ tab: Summary }>(res, 'link tab').then((b) => b.tab);
  }

  return { addComment, deleteComment, setThreadResolved, linkTab };
}
