// The ticked pages of a suggestion as the plan the Import write path writes (docs/specs/030-knowledgebase/
// describe-to-set-up.md "The flow", step 3; lib/knowledge-import/write-plan.ts): each page its title, its one line
// as an italic first paragraph and its headings. Everything a suggestion holds is untrusted text from a model, so
// it reaches the page as words alone: each line is escaped before it is Markdown, and the Markdown reader the
// write path uses keeps no HTML and nothing that runs.
import { nextArticleBlockId, type ArticleBlock, type Tab } from '@liveknowledge/document';
import {
  PAGE_LINK_SCHEME,
  type ImportPlan,
  type PlannedLink,
  type PlannedPage,
} from '@liveknowledge/knowledge-import';
import { titleOf, type ReviewPage } from './setup-tree';

// One line with nothing Markdown reads as a mark, a link, a picture or the start of a list, a heading or a quote.
// Angle brackets are left as they are: the article's reader knows no HTML, so a tag is the characters it was.
export const plainLine = (text: string): string =>
  text
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/([\\`*_[\](){}#~|!])/g, '\\$1')
    .replace(/^([-+>])/, '\\$1')
    // A number's dot takes the mark (its bracket has one above): a backslash before a digit is one the reader shows.
    .replace(/^(\d+)\./, '$1\\.');

/** A page's Markdown: the summary in italics, then the map when it has one (the first page of a structure), then
 *  each heading, with its starter line under it when the page has one (a structure's first page). */
export function setupPageMarkdown(
  page: Pick<ReviewPage, 'summary' | 'headings' | 'lines'>,
  map = '',
): string {
  const summary = plainLine(page.summary);
  return [
    ...(summary ? [`*${summary}*`] : []),
    ...(map ? [map] : []),
    ...page.headings.flatMap((text, at) => {
      const heading = plainLine(text);
      const line = plainLine(page.lines?.[at] ?? '');
      return heading ? [`# ${heading}`, ...(line ? [line] : [])] : [];
    }),
  ].join('\n\n');
}

/** The heading the first page's map of the knowledgebase sits under. */
export const MAP_HEADING = 'In This Knowledgebase';

/** The first page's map (describe-to-set-up.md "Picking a structure"): every other top page as a link with its one
 *  line, first under the page's own line, so the page a structure opens on is the way into the rest. None when there is nothing else at the top. */
export function setupMapMarkdown(
  pages: readonly Pick<ReviewPage, 'id' | 'title' | 'summary' | 'parent'>[],
): { markdown: string; links: PlannedLink[] } {
  const tops = pages.filter((page) => page.parent === null).slice(1);
  if (tops.length === 0) return { markdown: '', links: [] };
  const links = tops.map((page) => ({ target: page.id, text: titleOf(page) }));
  const rows = tops.map((page, at) => {
    const summary = plainLine(page.summary);
    const link = `[${plainLine(links[at]!.text)}](${PAGE_LINK_SCHEME}${page.id})`;
    return `- ${link}${summary ? `: ${summary}` : ''}`;
  });
  return { markdown: [`# ${MAP_HEADING}`, rows.join('\n')].join('\n\n'), links };
}

/** The plan for the ticked pages, in tree order. A page whose parent is not ticked cannot be here (unticking a
 *  page unticks its subpages); were one to be, it lands at the top of the structure. With `map` (a structure picked on
 *  the start) the first page opens with the map of the others, under its line. */
export function setupPlan(
  pages: readonly ReviewPage[],
  { map = false }: { map?: boolean } = {},
): ImportPlan {
  const kept = new Set(pages.map((page) => page.id));
  const atTop = pages.map((page) =>
    page.parent !== null && kept.has(page.parent) ? page : { ...page, parent: null },
  );
  const first = map ? setupMapMarkdown(atTop) : { markdown: '', links: [] };
  const planned: PlannedPage[] = pages.map((page, at) => ({
    key: page.id,
    title: titleOf(page),
    parentKey: atTop[at]!.parent,
    markdown: setupPageMarkdown(page, at === 0 ? first.markdown : ''),
    links: at === 0 ? first.links : [],
    pictures: [],
    attachments: [],
    warnings: [],
    ...(page.icon ? { icon: page.icon } : {}),
    ...(page.cover ? { cover: page.cover } : {}),
  }));
  return {
    pages: planned,
    // What the Import dialog reads of a plan; the write path reads the pages alone.
    summary: {
      source: 'markdown-folder',
      pages: planned.length,
      pictures: 0,
      attachments: 0,
      skipped: [],
      ignoredFiles: 0,
      blocked: null,
    },
  };
}

const isHeading = (block: ArticleBlock): boolean =>
  block.type === 'paragraph' && /^h[1-3]$/.test(block.style ?? '');

/** The page with an empty paragraph under each heading, to write in (Markdown has no way to say one). */
export function withRoomUnderHeadings(tab: Tab): Tab {
  if (!tab.articles) return tab;
  const articles: NonNullable<Tab['articles']> = {};
  for (const [flow, article] of Object.entries(tab.articles)) {
    const ids = new Set(article.blocks.map((block) => block.id));
    const blocks: ArticleBlock[] = [];
    article.blocks.forEach((block, at) => {
      blocks.push(block);
      const next = article.blocks[at + 1];
      // Nothing is added where writing already follows the heading.
      if (!isHeading(block) || (next && !isHeading(next))) return;
      const id = nextArticleBlockId(ids);
      ids.add(id);
      blocks.push({ id, type: 'paragraph', runs: [] });
    });
    articles[flow] = { ...article, blocks };
  }
  return { ...tab, articles };
}
