// `document create --pages` (docs/specs/015-api/cli.md "Commands"): a new knowledgebase with the pages it starts
// with, as create_document's `pages` makes them. The file is checked by the MCP's own page schema and its parents
// before anything is written; then the knowledgebase is made empty and each page added from its Markdown by the
// route create_page uses, with every page's id known first so a [[Title]] link to a later page is written once, as
// `import` does, and its labels put on it by name once it is there. A page the api refuses takes the new knowledgebase to the Trash, so a refused create leaves none
// half made in the lists.
import { z } from 'zod';
import { CREATION_INTENT, type CreatePageResponse } from '@liveknowledge/api-schema';
import { ApiError } from '@liveworkspace/api-client';
import { VerbRefusal, type VerbContext } from '../define';
import { jsonBody, knowledgePath, labelPage } from '../knowledge';
import { CREATE_PAGES_MAX, createDocumentPage } from '../mcp/schema';

const pagesFile = z.array(createDocumentPage).min(1).max(CREATE_PAGES_MAX);
type GivenPage = z.infer<typeof createDocumentPage>;

const HINT = 'liveknowledge document create Handbook --pages pages.json';
const titleKey = (title: string) => title.toLowerCase().replace(/\s+/g, ' ').trim();

function refuse(message: string): never {
  throw new VerbRefusal({ status: 400, code: 'usage', message, hint: HINT });
}

/** The pages a `--pages` file holds, checked as create_document checks them, each parent an earlier page. */
export function pagesOf(text: string, named: string): GivenPage[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    refuse(
      `${named} is not JSON: --pages takes [{"title", "markdown"?, "parent"?, "labels"?}, ...], at most ${CREATE_PAGES_MAX}`,
    );
  }
  const checked = pagesFile.safeParse(parsed);
  if (!checked.success) {
    const issue = checked.error.issues[0]!;
    refuse(`${named}${issue.path.map((p) => `[${String(p)}]`).join('')}: ${issue.message}`);
  }
  const seen = new Set<string>();
  for (const page of checked.data) {
    if (page.parent !== undefined && !seen.has(titleKey(page.parent)))
      refuse(
        `page "${page.title}": no earlier page is titled "${page.parent}"; put a parent before the pages under it`,
      );
    seen.add(titleKey(page.title));
  }
  return checked.data;
}

export async function createWithPages(
  ctx: VerbContext,
  input: { name: string; markUsed?: boolean; knowledgeSettings?: object },
  pages: readonly GivenPage[],
): Promise<{ id: string; name: string; pages: number }> {
  const id = ctx.newId();
  const ids = pages.map(() => ctx.newId());
  // The first page of a title is the one a link or a parent of that title names.
  const byTitle = new Map<string, string>();
  pages.forEach((p, i) => {
    if (!byTitle.has(titleKey(p.title))) byTitle.set(titleKey(p.title), ids[i]!);
  });
  const pageIds = Object.fromEntries(pages.map((p) => [p.title, byTitle.get(titleKey(p.title))!]));
  const { document } = await ctx.api.json<{ document: { name: string } }>('/documents', {
    method: 'POST',
    body: JSON.stringify({
      id,
      name: input.name,
      source: 'cli',
      intent: CREATION_INTENT,
      tabs: [],
      ...(input.markUsed !== undefined ? { markUsed: input.markUsed } : {}),
      ...(input.knowledgeSettings ? { knowledgeSettings: input.knowledgeSettings } : {}),
    }),
  });
  for (const [i, page] of pages.entries()) {
    try {
      await ctx.api.json<CreatePageResponse>(
        knowledgePath(id, 'pages'),
        jsonBody('POST', {
          id: ids[i],
          title: page.title,
          ...(page.markdown ? { markdown: page.markdown } : {}),
          ...(page.parent !== undefined ? { parent: byTitle.get(titleKey(page.parent)) } : {}),
          pageIds,
        }),
      );
      if (page.labels) await labelPage(ctx.api, id, ids[i]!, { add: page.labels });
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      await ctx.api.fetch(`/documents/${encodeURIComponent(id)}`, { method: 'DELETE' });
      throw new VerbRefusal({
        status: error.status,
        code: error.code ?? `http_${error.status}`,
        message: `page "${page.title}" was refused (${refusalWords(error)}); the new knowledgebase went to the Trash`,
        hint: HINT,
      });
    }
  }
  return { id, name: document.name, pages: pages.length };
}

const refusalWords = (error: ApiError): string => {
  try {
    const { message } = JSON.parse(error.body) as { message?: unknown };
    if (typeof message === 'string') return message;
  } catch {
    // Not the api's JSON: its code says it.
  }
  return error.code ?? `HTTP ${error.status}`;
};
