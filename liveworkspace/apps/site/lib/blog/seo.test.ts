import { describe, expect, it } from 'vitest';
import { blogCardFor, blogCardParams, blogCards } from './card';
import { BLOG_APPS, BLOG_ARTICLES, articleBySlug } from './index';
import {
  articleBreadcrumbJsonLd,
  blogJsonLd,
  blogMetadata,
  blogPostingJsonLd,
  listBreadcrumbJsonLd,
} from './seo';

// The blog's head and structured data (site.md "The Blog", Search): Google's BlogPosting fields (headline, image,
// dates, author with a name and url), a BreadcrumbList whose every item has an absolute address, and each page's own
// title, canonical and card.
const retro = articleBySlug('sprint-retrospective')!;

describe('blogMetadata', () => {
  it('names the page and the site, with its canonical, feed and card', () => {
    const meta = blogMetadata({
      title: retro.title,
      description: retro.description,
      path: '/blog/sprint-retrospective',
      card: 'guide-sprint-retrospective',
      article: retro,
    });
    expect(meta.title).toBe(`${retro.title} · liveworkspace`);
    expect(meta.alternates?.canonical).toBe('/blog/sprint-retrospective');
    expect(meta.alternates?.types).toEqual({
      'application/rss+xml': [{ url: '/blog/rss.xml', title: 'liveworkspace Blog' }],
    });
    expect(meta.openGraph).toMatchObject({
      type: 'article',
      url: '/blog/sprint-retrospective',
      title: meta.title,
      siteName: 'liveworkspace',
      publishedTime: '2026-12-29T00:00:00Z',
      modifiedTime: '2026-12-29T00:00:00Z',
      section: 'Better Meetings',
      images: [{ url: '/blog/og/guide-sprint-retrospective.png', width: 1200, height: 630 }],
    });
    expect(meta.twitter).toMatchObject({
      card: 'summary_large_image',
      title: meta.title,
      images: ['/blog/og/guide-sprint-retrospective.png'],
    });
    expect(meta.robots).toBeUndefined();
  });

  it('keeps an empty filter out of search, and a list page a website', () => {
    const meta = blogMetadata({
      title: 'livedesign Guides',
      description: 'x',
      path: '/blog/app/livedesign',
      card: 'app-livedesign',
      noindex: true,
    });
    expect(meta.robots).toEqual({ index: false, follow: true });
    expect(meta.openGraph).toMatchObject({ type: 'website' });
  });
});

describe('the structured data', () => {
  it.each(BLOG_ARTICLES.map((a) => [a.slug, a] as const))('%s is a full BlogPosting', (_s, a) => {
    const post = blogPostingJsonLd(a);
    expect(post['@type']).toBe('BlogPosting');
    expect(post.headline.length).toBeLessThanOrEqual(110);
    expect(post.image[0]).toBe(`https://www.liveworkspace.app/blog/og/guide-${a.slug}.png`);
    expect(post.datePublished).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(post.dateModified).toBe(a.updated);
    expect(post.author).toMatchObject({ '@type': 'Organization', name: 'liveworkspace' });
    expect(post.author.url).toMatch(/^https:\/\//);
    expect(post.publisher.logo.url).toMatch(/^https:\/\/.+\.png$/);
    expect(post.mainEntityOfPage['@id']).toBe(`https://www.liveworkspace.app/blog/${a.slug}`);
    expect(post.timeRequired).toMatch(/^PT\d+M$/);
  });

  it('trails a guide Home, Blog, its topic, itself, every item absolute', () => {
    const trail = articleBreadcrumbJsonLd(retro);
    expect(trail['@type']).toBe('BreadcrumbList');
    expect(trail.itemListElement.map((i) => [i.position, i.name, i.item])).toEqual([
      [1, 'Home', 'https://www.liveworkspace.app/'],
      [2, 'Blog', 'https://www.liveworkspace.app/blog'],
      [3, 'Better Meetings', 'https://www.liveworkspace.app/blog/topic/meetings'],
      [4, retro.title, 'https://www.liveworkspace.app/blog/sprint-retrospective'],
    ]);
    expect(listBreadcrumbJsonLd().itemListElement).toHaveLength(2);
    expect(
      listBreadcrumbJsonLd({ name: 'livediagram Guides', path: '/blog/app/livediagram' })
        .itemListElement[2],
    ).toMatchObject({ item: 'https://www.liveworkspace.app/blog/app/livediagram' });
  });

  it('lists every guide in the front page’s Blog', () => {
    const blog = blogJsonLd(BLOG_ARTICLES);
    expect(blog['@type']).toBe('Blog');
    expect(blog.blogPost.map((p) => p.url)).toEqual(
      BLOG_ARTICLES.map((a) => `https://www.liveworkspace.app/blog/${a.slug}`),
    );
  });
});

describe('the share cards', () => {
  it('has one for the front page, each app, each topic and each guide', () => {
    expect(blogCards()).toHaveLength(1 + BLOG_APPS.length + 5 + BLOG_ARTICLES.length);
    expect(blogCardParams()[0]).toEqual({ card: 'blog.png' });
  });

  it('words each card for its page, and refuses one it has not', () => {
    expect(blogCardFor('blog.png')).toMatchObject({ kicker: 'Blog' });
    expect(blogCardFor('guide-process-map.png')).toMatchObject({
      kicker: 'Planning',
      title: 'How to Make a Process Map, Then Turn It Into a Plan',
    });
    expect(blogCardFor('topic-ai.png')).toMatchObject({ title: 'AI and Automation Guides' });
    expect(blogCardFor('app-livediagram.png')?.subtitle).toBe(
      'Practical guides for teams using livediagram.',
    );
    expect(blogCardFor('app-livedesign.png')?.subtitle).toBe(
      'The first livedesign guides are on their way.',
    );
    expect(blogCardFor('guide-nope.png')).toBeNull();
    expect(blogCardFor('blog.jpg')).toBeNull();
  });
});
