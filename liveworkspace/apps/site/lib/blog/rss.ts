import {
  BLOG_FEED_PATH,
  BLOG_PATH,
  SITE_ORIGIN,
  articlePath,
  lastChanged,
  topicById,
} from './index';
import { BLOG_NAME } from './seo';
import type { BlogArticle } from './types';

// The blog's RSS 2.0 feed (liveworkspace/docs/specs/010-site/site.md "The Blog", The feed), at /blog/rss.xml: every
// guide, newest first with its line and its topic. Built once at build time.

const escapeXml = (text: string) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** `2026-12-29` as RFC 822 midnight GMT, "Tue, 29 Dec 2026 00:00:00 GMT". */
export function rfc822(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number) as [number, number, number];
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return `${DAYS[weekday]}, ${String(day).padStart(2, '0')} ${MONTHS[month - 1]} ${year} 00:00:00 GMT`;
}

export function blogFeed(articles: readonly BlogArticle[]): string {
  const items = articles.map((a) => {
    const url = `${SITE_ORIGIN}${articlePath(a.slug)}`;
    return [
      '    <item>',
      `      <title>${escapeXml(a.title)}</title>`,
      `      <link>${url}</link>`,
      `      <guid isPermaLink="true">${url}</guid>`,
      `      <description>${escapeXml(a.description)}</description>`,
      `      <category>${escapeXml(topicById(a.topic)?.name ?? a.topic)}</category>`,
      `      <pubDate>${rfc822(a.published)}</pubDate>`,
      '    </item>',
    ].join('\n');
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${BLOG_NAME}</title>`,
    `    <link>${SITE_ORIGIN}${BLOG_PATH}</link>`,
    `    <atom:link href="${SITE_ORIGIN}${BLOG_FEED_PATH}" rel="self" type="application/rss+xml" />`,
    '    <description>Practical guides for teams, each with a board, plan or page you can open and make your own.</description>',
    '    <language>en-gb</language>',
    `    <lastBuildDate>${rfc822(lastChanged(articles))}</lastBuildDate>`,
    ...items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}
