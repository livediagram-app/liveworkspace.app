// A livedocuments document as a post (connected-content.md "Articles: a blog"): its first article page's writing,
// drawn by the platform's one article writer with its pictures as figures (figures.ts), its title, its words and
// reading time, and its cover, the first picture it places. Pure: the reader hands in the stored tab it read.
import { articlesOf, articleTitleOf, type ArticleFlow } from '@liveworkspace/article';
import { articleHtml } from '@liveworkspace/article/article-html';
import { isGalleryImageId } from '@liveworkspace/media';
import { CONNECTED_LIMITS, WORDS_PER_MINUTE, type ConnectedArticle } from './types';
import { pictureSrc, writingFigures } from './figures';
import { slugOf } from './slug';

/** What the index says of the document. */
export type ArticleItem = {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  author: string | null;
};

type StoredPage = { kind?: unknown; flow?: unknown };
type StoredElement = { type?: unknown; imageId?: unknown; alt?: unknown; x?: unknown; y?: unknown };

/** A knowledgebase page's unsaved draft rides beside its writing under this key; it is never shown. */
const DRAFT_FLOW = 'draft';

/** The writing an article document or a knowledgebase page shows: its first article page's, else its first saved
 *  article's. A draft is never read. */
export function articleFlowOf(tab: object): ArticleFlow | null {
  const { [DRAFT_FLOW]: _draft, ...flows } = articlesOf(tab);
  void _draft;
  const pages = (tab as { pages?: unknown }).pages;
  if (Array.isArray(pages)) {
    for (const p of pages as StoredPage[]) {
      if (p && p.kind === 'article' && typeof p.flow === 'string' && flows[p.flow])
        return flows[p.flow]!;
    }
  }
  const first = Object.values(flows)[0];
  return first ?? null;
}

/** The first picture the tab places, top to bottom then left to right: the post's cover. */
export function coverOf(tab: object, itemId: string): { src: string; alt: string } | null {
  const elements = (tab as { elements?: unknown }).elements;
  if (!Array.isArray(elements)) return null;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  const pictures = (elements as StoredElement[])
    .filter((el) => el && el.type === 'image' && isGalleryImageId(el.imageId))
    .sort((a, b) => num(a.y) - num(b.y) || num(a.x) - num(b.x));
  const first = pictures[0];
  if (!first) return null;
  return {
    src: pictureSrc(first.imageId as string, itemId),
    alt: typeof first.alt === 'string' ? first.alt.trim().slice(0, 300) : '',
  };
}

const wordCount = (text: string) => text.split(/\s+/).filter(Boolean).length;

/** The post a document makes, or null for one with no article or no words. `taken` holds the slugs already given. */
export function articleOf(
  item: ArticleItem,
  tab: object,
  taken: Set<string>,
): ConnectedArticle | null {
  const flow = articleFlowOf(tab);
  if (!flow) return null;
  const cover = coverOf(tab, item.id);
  // The cover shows the first picture: a figure of that picture alone isn't drawn again under it.
  const figures = writingFigures(tab, flow, (imageId) => pictureSrc(imageId, item.id));
  const figure: typeof figures.figure = (zone) => {
    const html = figures.figure(zone);
    if (html && cover && figures.pictures.length === 1 && figures.pictures[0] === cover.src) {
      figures.pictures.pop();
      return null;
    }
    return html;
  };
  // A cover drawn in a row of the writing isn't drawn again above it.
  const coverInBody = () => !!cover && figures.pictures.includes(cover.src);
  // A page link names a page of the document, which the site doesn't have: its words stay, the link goes.
  const writing = articleHtml(flow.blocks, () => null, figure);
  const words = wordCount(writing.text);
  if (words === 0) return null;
  const title = articleTitleOf(flow).trim() || item.title.trim() || 'Untitled Article';
  const slug = slugOf(title, taken);
  taken.add(slug);
  return {
    id: item.id,
    slug,
    title,
    excerpt: writing.description,
    html: writing.html.slice(0, CONNECTED_LIMITS.bodyChars),
    words,
    minutes: Math.max(1, Math.round(words / WORDS_PER_MINUTE)),
    publishedAt: item.createdAt,
    updatedAt: item.updatedAt,
    author: item.author,
    cover,
    ...(figures.pictures.length ? { pictures: [...new Set(figures.pictures)] } : {}),
    ...(coverInBody() ? { coverInBody: true as const } : {}),
  };
}
