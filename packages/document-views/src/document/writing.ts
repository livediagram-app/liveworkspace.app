// An article's writing in the views that answer about the whole tab (docs/specs/024-agents/blueprints/document-views.md
// "find", "diff"): most of a tab of article pages is in no element, so `find` and `diff` name its articles beside the
// elements. The writing itself is the `pages` view's.
import {
  articlesOf,
  articleTableText,
  articleTitleOf,
  sameArticleValue,
  type ArticleBlock,
  type ArticleFlow,
  type Tab,
} from '@liveworkspace/document-model';
import { LABEL_CUT_CHARS } from './constants';
import type { DocumentViewRules } from './rules';
import { jsonString } from '../text';

// One block's words: its text and its footnotes' notes, a code block's code, a table's cells.
function blockTexts(block: ArticleBlock): string[] {
  if (block.type === 'code') return [block.text];
  if (block.type === 'table') return [articleTableText(block)];
  if (!('runs' in block)) return [];
  return [
    block.runs.map((r) => (r.fn === undefined ? r.text : '')).join(''),
    ...block.runs.flatMap((r) => (r.fn === undefined ? [] : [r.fn])),
  ];
}

type NamedArticle = { flow: string; title: string };

const named = (flow: string, article: ArticleFlow): NamedArticle => ({
  flow,
  title: articleTitleOf(article),
});
export const articleLine = ({ flow, title }: NamedArticle): string =>
  `article ${flow} ${jsonString(title, LABEL_CUT_CHARS)}`;

/** The articles whose writing holds a match, and how many of their blocks do. */
export function articlesHolding(
  tab: Tab,
  matches: (text: string) => boolean,
): (NamedArticle & { blocks: number })[] {
  return Object.entries(articlesOf(tab)).flatMap(([flow, article]) => {
    const blocks = article.blocks.filter((b) => blockTexts(b).some(matches)).length;
    return blocks > 0 ? [{ ...named(flow, article), blocks }] : [];
  });
}

export type PageChange = {
  op: '+' | '-' | '~';
  ref: string;
  kind: 'article' | 'page';
  label: string | null;
  text: string;
  field: string;
};

/** The articles and pages put in, taken out and changed between two reads of a tab. */
export function pageChanges(
  rules: Pick<DocumentViewRules, 'pagesOf'>,
  before: Tab,
  after: Tab,
): PageChange[] {
  const out: PageChange[] = [];
  const compare = <T>(
    was: ReadonlyMap<string, T>,
    now: ReadonlyMap<string, T>,
    say: (id: string, value: T) => { text: string; label: string | null },
    kind: PageChange['kind'],
    field: string,
    how: string,
  ) => {
    for (const [ref, value] of was)
      if (!now.has(ref)) {
        const { text, label } = say(ref, value);
        out.push({ op: '-', ref, kind, label, text: `- ${text}`, field });
      }
    for (const [ref, value] of now) {
      const old = was.get(ref);
      if (old !== undefined && sameArticleValue(old, value)) continue;
      const { text, label } = say(ref, value);
      const op = old === undefined ? '+' : '~';
      out.push({
        op,
        ref,
        kind,
        label,
        text: `${op} ${text}${op === '~' ? ` ${how}` : ''}`,
        field,
      });
    }
  };
  const pages = (tab: Tab) => new Map(rules.pagesOf(tab).map((p) => [p.id, p]));
  compare(
    pages(before),
    pages(after),
    (id, p) => ({
      text: `page ${id}${p.name ? ` ${jsonString(p.name, LABEL_CUT_CHARS)}` : ''}`,
      label: p.name ?? null,
    }),
    'page',
    'page',
    'changed (view pages)',
  );
  compare(
    new Map(Object.entries(articlesOf(before))),
    new Map(Object.entries(articlesOf(after))),
    (flow, article) => {
      const at = named(flow, article);
      return { text: articleLine(at), label: at.title };
    },
    'article',
    'writing',
    'writing changed (view pages)',
  );
  return out;
}
