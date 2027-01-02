import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import sitemap from '@/app/sitemap';
import { ArticleBody, tocRows } from '@/components/blog/ArticleBody';
import { GuideCard, LeadGuide } from '@/components/blog/BlogParts';
import { BLOG_ARTICLES, articleBySlug } from '@/lib/blog';
import {
  generateMetadata as appMetadata,
  generateStaticParams as appParams,
} from './app/[app]/page';
import { GET as feed } from './rss.xml/route';
import {
  generateMetadata as guideMetadata,
  generateStaticParams as guideParams,
} from './[slug]/page';
import {
  generateMetadata as topicMetadata,
  generateStaticParams as topicParams,
} from './topic/[topic]/page';
import { generateStaticParams as cardParams } from './og/[card]/route';

// The blog's pages (liveworkspace/docs/specs/010-site/site.md "The Blog"): one static page per guide, app and topic,
// the sitemap listing the ones with guides at their true dates, and a guide's whole words in its server HTML.

const params = <T,>(value: T) => ({ params: Promise.resolve(value) });

describe('the blog’s static pages', () => {
  it('builds a page for every guide, every app and every topic', () => {
    expect(guideParams()).toEqual(BLOG_ARTICLES.map((a) => ({ slug: a.slug })));
    expect(appParams().map((p) => p.app)).toEqual([
      'livediagram',
      'liveplanner',
      'livedocuments',
      'livedesign',
      'livehuddle',
      'liveknowledge',
      'livesites', // a local stack's: held until launch in staging and production (lib/blog/blog.test.ts)
      'livemanage',
    ]);
    expect(topicParams().map((p) => p.topic)).toEqual([
      'meetings',
      'ai',
      'planning',
      'remote-work',
      'knowledge',
    ]);
    expect(cardParams()).toContainEqual({ card: 'guide-sprint-retrospective.png' });
  });

  it('gives each page its own head', async () => {
    expect((await guideMetadata(params({ slug: 'process-map' }))).alternates?.canonical).toBe(
      '/blog/process-map',
    );
    expect(await guideMetadata(params({ slug: 'nope' }))).toEqual({});
    const diagram = await appMetadata(params({ app: 'livediagram' }));
    expect(diagram.title).toBe('livediagram Guides · liveworkspace');
    expect(diagram.robots).toBeUndefined();
    expect(await appMetadata(params({ app: 'nope' }))).toEqual({});
    expect((await topicMetadata(params({ topic: 'meetings' }))).title).toBe(
      'Better Meetings Guides · liveworkspace',
    );
    expect(await topicMetadata(params({ topic: 'nope' }))).toEqual({});
  });

  it('lists the blog, every guide and each filter with guides in the sitemap, dated', () => {
    const blog = sitemap().filter((e) => new URL(e.url).pathname.startsWith('/blog'));
    const paths = blog.map((e) => new URL(e.url).pathname);
    expect(paths).toContain('/blog');
    for (const a of BLOG_ARTICLES) expect(paths).toContain(`/blog/${a.slug}`);
    expect(paths).toContain('/blog/app/livediagram');
    expect(paths).toContain('/blog/topic/meetings');
    expect(paths).toContain('/blog/app/livedesign');
    // A guide is dated by its own last change, the blog and each filter by the newest of theirs.
    const dated = Object.fromEntries(
      blog.map((e) => [new URL(e.url).pathname, e.lastModified as string]),
    );
    for (const a of BLOG_ARTICLES) expect(dated[`/blog/${a.slug}`]).toBe(a.updated);
    expect(dated['/blog']).toBe('2027-01-02');
    expect(dated['/blog/topic/ai']).toBe('2027-01-02');
    expect(dated['/blog/topic/remote-work']).toBe('2026-12-30');
  });

  it('serves the feed as RSS', async () => {
    const response = feed();
    expect(response.headers.get('Content-Type')).toBe('application/rss+xml; charset=utf-8');
    expect(await response.text()).toContain('<rss version="2.0"');
  });
});

describe('a guide’s server HTML', () => {
  it.each(BLOG_ARTICLES.map((a) => [a.slug, a] as const))('holds all of %s', (_slug, a) => {
    const html = renderToStaticMarkup(<ArticleBody article={a} />);
    expect(html).toContain('The Short Answer');
    for (const section of a.sections)
      if (section.blocks.some((b) => b.kind !== 'try'))
        expect(html).toContain(`id="${section.id}"`);
    for (const { question } of a.faq) expect(html).toContain(question);
    expect(html).toContain(`href="${a.try.href.replaceAll('&', '&amp;')}"`);
    // Common Questions open in place, the first already open.
    expect(html.match(/<details/g)).toHaveLength(a.faq.length);
    expect(html).toContain('<details open=""');
  });

  it('lists every section with a heading in On This Page', () => {
    const retro = articleBySlug('sprint-retrospective')!;
    expect(tocRows(retro).map((r) => r.title)).toEqual([
      'The Short Answer',
      'What You Need',
      'Run It in 45 Minutes',
      'Three Formats to Try',
      'Make the Actions Stick',
      'Common Questions',
    ]);
  });

  it('numbers steps for a screen reader and marks code', () => {
    const html = renderToStaticMarkup(
      <ArticleBody article={articleBySlug('connect-claude-to-project-board')!} />,
    );
    expect(html).toContain('<span class="sr-only">Step 1: </span>');
    expect(html).toMatch(/<code[^>]*>claude mcp add --transport http liveworkspace/);
  });

  it('shows a guide’s code as written, and its before and after pictures sized, lazy and described', () => {
    const html = renderToStaticMarkup(
      <ArticleBody article={articleBySlug('diagram-version-control')!} />,
    );
    const text = html.replace(/<[^>]+>/g, '');
    expect(text).toContain('livediagram sync\ngit add diagrams\ngit commit -m');
    expect(text).toContain('pull-requests: write\njobs:\n  diagrams:');
    for (const [label, file] of [
      ['Before', 'diagram-review-before.webp'],
      ['After', 'diagram-review-after.webp'],
    ])
      expect(html).toMatch(
        new RegExp(
          `${label}</p><img src="/blog/${file}" alt="${label}: [^"]+" width="1000" height="724" loading="lazy"`,
        ),
      );
  });
});

describe('a guide’s cards', () => {
  it('loads only the lead picture at once, every other lazily, each sized', () => {
    const lead = renderToStaticMarkup(<LeadGuide article={articleBySlug('process-map')!} />);
    expect(lead).toContain('loading="eager"');
    const card = renderToStaticMarkup(<GuideCard article={articleBySlug('process-map')!} />);
    expect(card).toContain('loading="lazy"');
    expect(card).toContain('width="730" height="384"');
    expect(card).toContain('role="img" aria-label="A process drawn in livediagram');
  });

  it('draws the retrospective’s board in the page, as one described picture', () => {
    const html = renderToStaticMarkup(
      <GuideCard article={articleBySlug('sprint-retrospective')!} />,
    );
    expect(html).toContain('role="img" aria-label="A retrospective board');
    expect(html).not.toContain('<img');
    expect(html).toContain('Draft release notes as each change merges');
  });
});
