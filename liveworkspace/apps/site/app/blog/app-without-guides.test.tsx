import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import sitemap from '@/app/sitemap';
import { blogCardFor } from '@/lib/blog/card';
import AppGuidesPage, { generateMetadata } from './app/[app]/page';

// An app with no guides yet (liveworkspace/docs/specs/010-site/site.md "The Blog", Filters). Every app has one today,
// so livedesign's are taken away here: the next app to join starts in this state.
vi.mock('@/lib/blog', async (original) => {
  const blog = await original<typeof import('@/lib/blog')>();
  const articlesForApp: typeof blog.articlesForApp = (app) =>
    app === 'livedesign' ? [] : blog.articlesForApp(app);
  return { ...blog, articlesForApp };
});

const params = Promise.resolve({ app: 'livedesign' });

describe('an app with no guides yet', () => {
  it('says so on its page, and is kept out of search and the sitemap', async () => {
    expect(renderToStaticMarkup(await AppGuidesPage({ params }))).toContain(
      'No livedesign Guides Yet',
    );
    expect((await generateMetadata({ params })).robots).toEqual({ index: false, follow: true });
    const paths = sitemap().map((e) => new URL(e.url).pathname);
    expect(paths).not.toContain('/blog/app/livedesign');
    expect(paths).toContain('/blog/app/livediagram');
  });

  it('has a share card that says they are on their way', () => {
    expect(blogCardFor('app-livedesign.png')?.subtitle).toBe(
      'The first livedesign guides are on their way.',
    );
  });
});
