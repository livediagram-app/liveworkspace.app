// A liveknowledge knowledgebase as docs pages (connected-content.md "Docs: a knowledgebase"): its page tree in order,
// connected files left out, each page's saved writing drawn by the platform's one article writer. Pure: the reader
// hands in the tree and the tabs it read.
import { articleHtml } from '@liveworkspace/article/article-html';
import { articleFlowOf } from './articles';
import { pictureSrc, writingFigures } from './figures';
import { slugOf } from './slug';
import { CONNECTED_LIMITS, type ConnectedDocsPage } from './types';

/** A link between docs pages is written under this stand-in path; the renderer, which knows where the docs go on the
 *  site, puts their base in its place (`/docs/`). */
export const DOCS_LINK_BASE = '/__docs__/';

/** One row of liveknowledge's `GET /api/documents/:id/pages`. */
export type TreeRow = {
  tab: string;
  title: string;
  depth: number;
  parent?: string;
  kind?: string;
  updatedAt?: number;
};

/** The tree's pages, in order: connected files and rows under one left out, at most CONNECTED_LIMITS.docsPages. */
export function docsTree(rows: readonly TreeRow[]): TreeRow[] {
  const out: TreeRow[] = [];
  const kept = new Set<string>();
  for (const row of rows) {
    if (!row || typeof row.tab !== 'string' || row.kind === 'connected') continue;
    if (row.parent && !kept.has(row.parent)) continue;
    out.push(row);
    kept.add(row.tab);
    if (out.length >= CONNECTED_LIMITS.docsPages) break;
  }
  return out;
}

/** Each page with its writing and its pictures (read as the knowledgebase `itemId`'s). A page whose tab couldn't be
 *  read draws with no words. */
export function docsPagesOf(
  rows: readonly TreeRow[],
  tabs: ReadonlyMap<string, object>,
  itemId: string,
): ConnectedDocsPage[] {
  const taken = new Set<string>();
  const slugs = new Map<string, string>();
  for (const row of rows) {
    const slug = slugOf(row.title || 'Untitled Page', taken);
    taken.add(slug);
    slugs.set(row.tab, slug);
  }
  return rows.map((row) => {
    const tab = tabs.get(row.tab);
    const flow = tab ? articleFlowOf(tab) : null;
    const figures =
      tab && flow ? writingFigures(tab, flow, (id) => pictureSrc(id, itemId, row.tab)) : null;
    // A page link goes to that page's docs page when it is one of the site's, else its words stay.
    const writing = flow
      ? articleHtml(
          flow.blocks,
          (tabId) => {
            const slug = slugs.get(tabId);
            return slug ? `${DOCS_LINK_BASE}${slug}` : null;
          },
          figures?.figure,
        )
      : { html: '', text: '', description: '' };
    return {
      id: row.tab,
      slug: slugs.get(row.tab)!,
      title: row.title.trim() || 'Untitled Page',
      depth: Math.max(1, Math.min(6, Math.floor(row.depth || 1))),
      parent: row.parent ?? null,
      html: writing.html.slice(0, CONNECTED_LIMITS.bodyChars),
      text: writing.text,
      description: writing.description,
      updatedAt: typeof row.updatedAt === 'number' ? row.updatedAt : 0,
      ...(figures?.pictures.length ? { pictures: [...new Set(figures.pictures)] } : {}),
    };
  });
}
