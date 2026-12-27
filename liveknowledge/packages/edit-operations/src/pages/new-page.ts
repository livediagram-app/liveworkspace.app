// A new knowledgebase page from Markdown (docs/specs/024-agents/knowledgebase-for-agents.md `create_page`): one
// continuous page whose writing opens with its title, built without a store so the api (a page added to a
// knowledgebase) and the MCP server (the pages a new knowledgebase starts with) make the same tab.
import {
  buildTab,
  newKnowledgebasePageContent,
  readFrontMatter,
  withPageTitle,
  type Tab,
} from '@liveknowledge/document';
import type { PagesRefusal } from '@liveknowledge/api-schema';
import { applyArticleWrite } from './article-write';
import type { PagePictureSizes } from './picture-reader';

export type NewPage = {
  id: string;
  title: string;
  /** The page's writing; empty leaves the new page its Title (the title) and an empty first paragraph. */
  markdown?: string;
  /** The id of the page it sits under; absent at the top level. */
  parent?: string;
};

// The title as the writing's front matter, so the page opens with it; Markdown whose own front matter says a title is
// kept, and front matter that says none takes it. An opening divider is no front matter (readFrontMatter). A title
// in quotes is quoted again and a `[^` escaped, as the Markdown writer does, so it reads back as it was given.
export function withTitleFrontMatter(title: string, markdown: string): string {
  const text = markdown.replace(/\r\n?/g, '\n');
  const own = readFrontMatter(text);
  if (own?.fields.some((field) => /^\s*title\s*:\s*\S/i.test(field))) return markdown;
  const line = title.replace(/\s+/g, ' ').trim().replace(/\[\^/g, '\\[^');
  const value = /^(["']).*\1$/.test(line) ? (line[0] === '"' ? `'${line}'` : `"${line}"`) : line;
  return `---\ntitle: ${value}\n${own ? text.slice(text.indexOf('\n') + 1) : `---\n\n${markdown}`}`;
}

/** The page as a tab, each `[[Title]]` in its Markdown a link to the page `links` finds and, given `pictures`, each
 *  `![alt](<gallery id>)` a picture of that size; or why the Markdown was refused. */
export function newPageFromMarkdown(
  page: NewPage,
  links?: { pageByTitle: (title: string) => string | undefined },
  pictures?: PagePictureSizes,
): { tab: Tab } | { refusal: PagesRefusal } {
  const blank: Tab = {
    ...buildTab(page.id, page.title, [], undefined, undefined),
    templateChosen: true,
    ...newKnowledgebasePageContent(),
    ...(page.parent ? { parent: page.parent } : {}),
  };
  // The page's name is its Title (knowledgebases-and-pages.md "Name"), with or without writing.
  if (!page.markdown?.trim()) return { tab: withPageTitle(blank, blank.name) };
  const written = applyArticleWrite(
    blank,
    { markdown: withTitleFrontMatter(page.title, page.markdown), mode: 'replace' },
    {},
    links,
    pictures,
  );
  return 'refusal' in written ? { refusal: written.refusal } : { tab: written.tab };
}
