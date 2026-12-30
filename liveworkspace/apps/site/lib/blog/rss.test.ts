import { describe, expect, it } from 'vitest';
import { BLOG_ARTICLES } from './index';
import { blogFeed, rfc822 } from './rss';

// The blog's feed (site.md "The Blog", The feed).
describe('blogFeed', () => {
  const feed = blogFeed(BLOG_ARTICLES);

  it('is RSS 2.0 naming itself, with every guide newest first', () => {
    expect(feed.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"')).toBe(
      true,
    );
    expect(feed).toContain(
      '<atom:link href="https://www.liveworkspace.app/blog/rss.xml" rel="self" type="application/rss+xml" />',
    );
    const links = [...feed.matchAll(/<item>\s*<title>[^<]*<\/title>\s*<link>([^<]+)<\/link>/g)].map(
      (m) => m[1],
    );
    expect(links).toEqual(BLOG_ARTICLES.map((a) => `https://www.liveworkspace.app/blog/${a.slug}`));
    expect(feed).toContain('<category>Better Meetings</category>');
    expect(feed).toContain('<lastBuildDate>Wed, 30 Dec 2026 00:00:00 GMT</lastBuildDate>');
  });

  it('escapes what XML would read as markup', () => {
    const [first] = BLOG_ARTICLES;
    const out = blogFeed([{ ...first!, title: 'Q&A <now> "quoted" it’s', topic: 'meetings' }]);
    expect(out).toContain('<title>Q&amp;A &lt;now&gt; &quot;quoted&quot; it’s</title>');
  });
});

describe('rfc822', () => {
  it('writes a day as RFC 822 midnight GMT, whatever the time zone', () => {
    expect(rfc822('2026-12-29')).toBe('Tue, 29 Dec 2026 00:00:00 GMT');
    expect(rfc822('2027-01-04')).toBe('Mon, 04 Jan 2027 00:00:00 GMT');
  });
});
