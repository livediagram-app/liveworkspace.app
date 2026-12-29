import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  BLOG_APPS,
  BLOG_TOPICS,
  BLOG_ARTICLES,
  articleBySlug,
  appPath,
  topicPath,
} from '@/lib/blog';
import { articleCrumbs, listCrumbs } from '@/lib/blog/crumbs';
import { BlogBreadcrumb } from './BlogBreadcrumb';

// The blog's breadcrumb is the help centre's bar (Work Tracker 2044; site.md "The Blog", The breadcrumb): rooted at
// Home, each level a link to its page, the page open last as text, and the page's BreadcrumbList built from the same
// trail with every linked level absolute.

type Crumb = { position: number; name: string; item?: string };
const listOf = (html: string) => {
  const m = /<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/s.exec(html);
  return (JSON.parse(m![1]!) as { itemListElement: Crumb[] }).itemListElement;
};
const links = (html: string) => [...html.matchAll(/<a href="([^"]*)"/g)].map((m) => m[1]);

const retro = articleBySlug('sprint-retrospective')!;

describe('BlogBreadcrumb', () => {
  it("is the help centre's bar under the site's 64px header, left out for agents", () => {
    const html = renderToStaticMarkup(<BlogBreadcrumb items={articleCrumbs(retro)} />);
    expect(html).toContain('aria-label="Breadcrumb"');
    expect(html).toMatch(/data-agent-skip=""[^>]*class="sticky top-16 /);
    expect(html).toContain('sm:px-6');
  });

  it('links Home, Blog and the topic on a guide, and names the guide as text', () => {
    const html = renderToStaticMarkup(<BlogBreadcrumb items={articleCrumbs(retro)} />);
    expect(links(html)).toEqual(['/', '/blog', '/blog/topic/meetings']);
    expect(html).toContain(
      `<span class="truncate text-slate-700 dark:text-slate-200">${retro.title}</span>`,
    );
    expect(listOf(html).map((c) => [c.position, c.name, c.item])).toEqual([
      [1, 'Home', 'https://www.liveworkspace.app/'],
      [2, 'Blog', 'https://www.liveworkspace.app/blog'],
      [3, 'Better Meetings', 'https://www.liveworkspace.app/blog/topic/meetings'],
      [4, retro.title, undefined],
    ]);
  });

  it('shows Home then Blog, as text, on the front page', () => {
    const html = renderToStaticMarkup(<BlogBreadcrumb items={listCrumbs()} />);
    expect(links(html)).toEqual(['/']);
    expect(listOf(html).map((c) => c.name)).toEqual(['Home', 'Blog']);
  });

  it('shows Home, Blog and the filter, as text, on a filter', () => {
    const html = renderToStaticMarkup(<BlogBreadcrumb items={listCrumbs('livediagram Guides')} />);
    expect(links(html)).toEqual(['/', '/blog']);
    expect(listOf(html).map((c) => c.name)).toEqual(['Home', 'Blog', 'livediagram Guides']);
  });
});

describe('blog crumbs', () => {
  // Every level a guide's trail links is a page the export builds: the front page or a topic's page.
  const pages = new Set([
    '/blog',
    ...BLOG_TOPICS.map((t) => topicPath(t.id)),
    ...BLOG_APPS.map(appPath),
  ]);

  it.each(BLOG_ARTICLES.map((a) => [a.slug, a] as const))(
    '%s links only real pages, itself last as text',
    (_, a) => {
      const crumbs = articleCrumbs(a);
      expect(crumbs.at(-1)).toEqual({ label: a.title });
      for (const c of crumbs.slice(0, -1)) expect(pages.has(c.href!)).toBe(true);
    },
  );

  it("goes straight from Blog to the guide when its topic is not one of the blog's", () => {
    const stray = { ...retro, topic: 'gone' } as unknown as typeof retro;
    expect(articleCrumbs(stray)).toEqual([
      { label: 'Blog', href: '/blog' },
      { label: retro.title },
    ]);
  });
});
