// The page tree of a knowledgebase shared by a link to one page (liveworkspace/docs/specs/021-mcp/mcp.md "A link to one
// tab"): the api lists pages to whoever holds the whole knowledgebase alone, so the one row is made from what the editor
// draws it from, the document's tabs (the others dropped, @liveworkspace/mcp-kit/one-tab) and the page itself.
import type {
  DocumentResponse,
  KnowledgePageReadResponse,
  KnowledgePagesResponse,
} from '@liveknowledge/api-schema';
import { knowledgePath } from '@liveknowledge/agent-verbs';
import { ApiError, type ApiClient } from '@liveworkspace/api-client';

const key = (label: string) => label.trim().toLowerCase();

/** `read`'s page tree, or the one page a link opens when the api refuses the tree to it. `labels` scope it alike. */
export async function treeOrOnePage(
  api: ApiClient,
  documentId: string,
  labels: readonly string[] | undefined,
  read: () => Promise<KnowledgePagesResponse>,
): Promise<KnowledgePagesResponse> {
  try {
    return await read();
  } catch (refused) {
    if (!(refused instanceof ApiError) || refused.status !== 403) throw refused;
    const { document } = await api.json<DocumentResponse>(
      `/documents/${encodeURIComponent(documentId)}`,
    );
    const [only, ...others] = document.tabs;
    if (!only || others.length > 0) throw refused;
    const { page } = await api.json<KnowledgePageReadResponse>(
      `${knowledgePath(documentId, 'pages', only.id)}?maxChars=1`,
    );
    const asked = labels?.map(key) ?? [];
    const carried = [...(page.labels ?? []), ...(only.labels ?? [])].map(key);
    const row = {
      tab: page.tab,
      title: page.title,
      depth: 1,
      subpages: 0,
      trust: page.trust,
      ...(page.labels ? { labels: page.labels } : {}),
    };
    return {
      reviewEvery: document.knowledgeSettings.reviewEvery,
      pages: asked.length === 0 || asked.some((l) => carried.includes(l)) ? [row] : [],
    };
  }
}

/** `read` of the page named. A link to one page is refused its page by title (the api reads it by id alone), so a
 *  title that is that one page's is read again by its id. */
export async function pageOrOnlyPage<T>(
  api: ApiClient,
  documentId: string,
  ref: string,
  read: (page: string) => Promise<T>,
): Promise<T> {
  try {
    return await read(ref);
  } catch (refused) {
    if (!(refused instanceof ApiError) || refused.status !== 404 || refused.code !== 'not_found')
      throw refused;
    const tree = await treeOrOnePage(api, documentId, undefined, () =>
      api.json<KnowledgePagesResponse>(knowledgePath(documentId, 'pages')),
    ).catch(() => null);
    const [only, ...others] = tree?.pages ?? [];
    if (!only || others.length > 0 || only.tab === ref || key(only.title) !== key(ref))
      throw refused;
    return read(only.tab);
  }
}
