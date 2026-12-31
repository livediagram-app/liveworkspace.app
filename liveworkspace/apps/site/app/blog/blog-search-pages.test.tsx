import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import BlogPage from './page';
import GuidePage from './[slug]/page';
import AppGuidesPage from './app/[app]/page';
import TopicGuidesPage from './topic/[topic]/page';

// Every blog page has the search box (liveworkspace/docs/specs/010-site/site.md "Searching the Blog"), in its server
// HTML and left out of its Markdown for agents.
vi.mock('@/components/Header', () => ({ Header: () => null }));
vi.mock('@/components/Footer', () => ({ Footer: () => null }));
vi.mock('next/navigation', () => ({ usePathname: () => '/blog', notFound: vi.fn() }));

const params = <T,>(value: T) => ({ params: Promise.resolve(value) });
const boxes = (html: string) =>
  html.match(/<div role="search" data-agent-skip=""[^>]*>.*?aria-label="Search the Blog"/g) ?? [];

describe('the blog’s search box', () => {
  it('is in the hero of the front page, an app’s guides and a topic’s', async () => {
    for (const page of [
      <BlogPage key="all" />,
      await AppGuidesPage(params({ app: 'livediagram' })),
      await TopicGuidesPage(params({ topic: 'meetings' })),
    ]) {
      const html = renderToStaticMarkup(page);
      expect(boxes(html)).toHaveLength(1);
      expect(html.indexOf('role="search"')).toBeLessThan(
        html.indexOf('aria-label="Guides by app"'),
      );
      expect(html).toContain('aria-label="Lead guide"');
    }
  });

  it('is on a guide, in the breadcrumb band from lg and over its apps below it', async () => {
    const html = renderToStaticMarkup(await GuidePage(params({ slug: 'sprint-retrospective' })));
    const [band, own] = boxes(html);
    expect(band).toContain('hidden w-64 shrink-0 lg:block');
    expect(own).toContain('lg:hidden');
  });
});
