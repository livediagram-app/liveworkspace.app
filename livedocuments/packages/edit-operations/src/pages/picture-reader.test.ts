// Pictures in an article's Markdown (docs/specs/024-agents/pages-for-agents.md "Pictures in an article's Markdown"):
// a gallery id the api found in the caller's gallery becomes a picture zone, parked for the editor's first layout;
// read back as `![alt](<id>)`, and written back, it keeps its zone.
import { describe, expect, it } from 'vitest';
import {
  articleMarkdownWithPictures,
  articlesOf,
  newFlashcardPage,
  type ArticleFlow,
  type Page,
  type Tab,
} from '@livedocuments/document';
import { applyArticleWrite } from './article-write';
import { pictureReader, withPictureAlts } from './picture-reader';

const A = '3f9c2a71-0b1d-4e5f-8a9b-0c1d2e3f4a5b';
const B = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
const SIZES = new Map([
  [A, { width: 640, height: 480 }],
  [B, { width: 200, height: 100 }],
]);

const page = (id: string, extra: Partial<Page> = {}): Page => ({
  id,
  orientation: 'portrait',
  ...extra,
});
const article = (doc: ArticleFlow = { blocks: [] }): Tab => ({
  id: 't',
  name: 'T',
  elements: [],
  pages: [page('a1', { kind: 'article', flow: 'art' })],
  articles: { art: doc },
});
const para = (id: string, text: string) => ({ id, type: 'paragraph' as const, runs: [{ text }] });

const written = (tab: Tab, markdown: string, mode?: 'append', sizes = SIZES) => {
  const out = applyArticleWrite(tab, { markdown, ...(mode ? { mode } : {}) }, {}, sizes);
  if ('refusal' in out) throw new Error(`${out.refusal.code}: ${out.refusal.message}`);
  return out;
};
const images = (tab: Tab) => tab.elements.filter((e) => e.type === 'image');
const markdownOf = (tab: Tab) => articleMarkdownWithPictures(tab, articlesOf(tab).art!);

describe('pictures in an article write', () => {
  it('places a gallery picture as a zone holding it, with its alt, and says so', () => {
    const out = written(article(), `# Welcome\n\nThe email:\n\n![The welcome email](${A})`);
    const doc = articlesOf(out.tab).art!;
    expect(doc.blocks.map((b) => b.type)).toEqual(['paragraph', 'paragraph', 'zone']);
    expect(images(out.tab)).toEqual([
      expect.objectContaining({
        imageId: A,
        alt: 'The welcome email',
        naturalWidth: 640,
        naturalHeight: 480,
      }),
    ]);
    expect(out.lines.join('\n')).toContain('Placed a picture from the gallery');
    expect(markdownOf(out.tab)).toContain(`![The welcome email](${A})`);
  });

  it('places a picture inside a sentence after its paragraph, several in slots of their own', () => {
    const out = written(article(), `See ![one](${A}) and ![two](${B}) here.`);
    const kinds = articlesOf(out.tab).art!.blocks.map((b) => b.type);
    expect(kinds).toEqual(['paragraph', 'zone', 'zone']);
    const [one, two] = images(out.tab);
    expect(two!.y).toBeGreaterThan(one!.y + one!.height);
    expect(out.lines.join('\n')).toContain('Placed 2 pictures');
  });

  it('refuses an id with no size, naming it, and writes nothing', () => {
    const out = applyArticleWrite(article(), { markdown: `![x](${A})` }, {}, new Map());
    expect(out).toMatchObject({ refusal: { code: 'picture_not_in_gallery' } });
    expect('refusal' in out && out.refusal.message).toContain(A);
  });

  it('keeps a picture through a read and write, its zone and element, its description from the alt', () => {
    const first = written(article(), `Intro\n\n![Old words](${A})`);
    const md = markdownOf(first.tab).replace('Old words', 'New words');
    const again = written(first.tab, md, undefined, new Map());
    expect(articlesOf(again.tab).art!.blocks.filter((b) => b.type === 'zone')).toEqual(
      articlesOf(first.tab).art!.blocks.filter((b) => b.type === 'zone'),
    );
    expect(images(again.tab)).toHaveLength(1);
    expect(images(again.tab)[0]).toMatchObject({ id: images(first.tab)[0]!.id, alt: 'New words' });
    // Left out, it goes with its zone.
    const gone = written(again.tab, 'Intro', undefined, new Map());
    expect(images(gone.tab)).toHaveLength(0);
  });

  it('appends a new picture even of one the article shows', () => {
    const first = written(article(), `![a](${A})`);
    const more = written(first.tab, `![a again](${A})`, 'append', new Map());
    expect(images(more.tab)).toHaveLength(2);
  });

  it('reads a picture as its words without sizes, as before', () => {
    const out = applyArticleWrite(article({ blocks: [para('p', 'x')] }), {
      markdown: `![x](${A})`,
    });
    expect('tab' in out && images(out.tab)).toEqual([]);
  });

  it('leaves a flashcard’s pictures as words: a card holds text only', () => {
    const stack: Tab = {
      id: 't',
      name: 'T',
      elements: [],
      pages: [newFlashcardPage('c1', 'art')],
      articles: { art: { blocks: [para('p', 'Front')] } },
    };
    const out = written(stack, `![x](${A})`);
    expect(images(out.tab)).toEqual([]);
  });
});

describe('withPictureAlts', () => {
  it('leaves the tab as it was when nothing changes', () => {
    const tab = article();
    expect(withPictureAlts(tab, new Map())).toBe(tab);
  });

  it('parks a picture beside the first page when no page shows the article', () => {
    const reading = pictureReader(article(), 'elsewhere', { blocks: [] }, SIZES, { keep: false });
    const zone = reading.reader.block({ alt: '', src: A }, () => 'z1');
    expect(zone).toMatchObject({ id: 'z1', at: { page: 'a1' } });
  });

  it('reads no picture of a tab with no zones', () => {
    const reading = pictureReader(article(), 'art', { blocks: [] }, SIZES, { keep: true });
    expect(reading.made).toEqual([]);
  });
});
