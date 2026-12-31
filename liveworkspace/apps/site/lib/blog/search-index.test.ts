import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { rankArticles } from '@liveworkspace/help-registry/search';
import { cpuBudgetMs, cpuLeastMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { generateStaticParams } from '@/app/blog/[slug]/page';
import { GET } from '@/app/blog/search-index.json/route';
import { BLOG_ARTICLES } from './index';
import { blogSearchIndex } from './search-index';

// The blog's search index (liveworkspace/docs/specs/010-site/site.md "Searching the Blog"). Its size is what a first
// search costs every reader and every app, so raise the caps only with a reason.
// 91.3 KB for 41 guides, 27.0 KB compressed (2026-12-31).
const MAX_BYTES = 160_000;
const MAX_GZIP_BYTES = 48_000;

const index = blogSearchIndex();
const find = (query: string) => rankArticles(index, query).map((a) => a.slug);

describe('the blog’s search index', () => {
  it('holds exactly the guides the blog has pages for, so a new one is found at once and no other ever is', async () => {
    const written = (await GET().json()) as { slug: string }[];
    expect(written.map((a) => a.slug)).toEqual(generateStaticParams().map((p) => p.slug));
    const [first, ...rest] = BLOG_ARTICLES;
    expect(blogSearchIndex(rest).some((a) => a.slug === first!.slug)).toBe(false);
  });

  it(`stays within ${MAX_BYTES} bytes, ${MAX_GZIP_BYTES} compressed`, () => {
    const json = JSON.stringify(index);
    expect(new TextEncoder().encode(json).length).toBeLessThanOrEqual(MAX_BYTES);
    expect(gzipSync(json).length).toBeLessThanOrEqual(MAX_GZIP_BYTES);
  });

  it('finds a guide by its title, summary, topic, app and words, titles first', () => {
    const retro = index.find((a) => a.slug === 'sprint-retrospective')!;
    expect(find(retro.title)[0]).toBe(retro.slug);
    expect(find(retro.description)[0]).toBe(retro.slug);
    expect(find('better meetings')).toContain(retro.slug);
    expect(find('livehuddle').length).toBeGreaterThan(0);
    for (const a of BLOG_ARTICLES) {
      const answer = a.faq.at(-1)!.question;
      expect(find(answer), answer).toContain(a.slug);
    }
    const byTitle = find('retrospective');
    expect(byTitle[0]).toBe(retro.slug);
  });

  it('holds each word once', () => {
    for (const { words } of index) {
      const list = words.split(' ');
      expect(new Set(list).size).toBe(list.length);
      expect(words).toBe(words.toLowerCase());
    }
  });

  it('is searched quickly, whatever is pasted', () => {
    for (const query of ['how to run a retro', 'a '.repeat(500_000), 'x'.repeat(1_000_000)])
      expect(cpuLeastMsOf(() => rankArticles(index, query))).toBeLessThan(cpuBudgetMs(30));
  });

  it('may be read from every app’s address', () => {
    expect(GET().headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(readFileSync(new URL('../../public/_headers', import.meta.url), 'utf8')).toContain(
      '\n/blog/search-index.json\n  Access-Control-Allow-Origin: *\n',
    );
  });
});
