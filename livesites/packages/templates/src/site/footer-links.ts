// A footer column's lines (docs/specs/030-site/section-library.md "A footer column's lines are links"): each its words
// and where it goes. Read from the column's content: its `points` and `pointLinks`, else its `text` split at each new
// line, where a line naming a social site gets that site's home page as a placeholder for the person to replace.
import type { SiteLink } from '@livesites/design/site';
import type { ItemContent } from './section-content';

export type ColumnLine = { text: string; link?: SiteLink };

/** The social sites a line may name, each by its words (lower case) and its home page: the placeholder link a built
 *  footer gives it. */
export const SOCIAL_SITES: readonly { names: readonly string[]; url: string }[] = [
  { names: ['instagram'], url: 'https://instagram.com/' },
  { names: ['facebook'], url: 'https://facebook.com/' },
  { names: ['x', 'twitter', 'x (twitter)'], url: 'https://x.com/' },
  { names: ['linkedin'], url: 'https://linkedin.com/' },
  { names: ['tiktok'], url: 'https://tiktok.com/' },
  { names: ['youtube'], url: 'https://youtube.com/' },
  { names: ['threads'], url: 'https://threads.net/' },
  { names: ['bluesky'], url: 'https://bsky.app/' },
  { names: ['pinterest'], url: 'https://pinterest.com/' },
];

const PLACEHOLDERS = new Set(SOCIAL_SITES.map((s) => s.url));

/** Whether a link is a social site's bare home page: a placeholder still waiting for the person's own page. */
export function isPlaceholderLink(link: SiteLink | undefined): boolean {
  if (link?.kind !== 'url') return false;
  const url = link.url.trim().toLowerCase().replace('://www.', '://');
  return PLACEHOLDERS.has(url.endsWith('/') ? url : `${url}/`);
}

/** The placeholder link for a line that names a social site, else none. */
export function socialPlaceholder(words: string): SiteLink | undefined {
  const w = words.trim().toLowerCase();
  const site = SOCIAL_SITES.find((s) => s.names.includes(w));
  return site ? { kind: 'url', url: site.url } : undefined;
}

/** A column's lines: its points with their links, else its text's lines (a social one with its placeholder). */
export function columnLines(item: ItemContent): ColumnLine[] {
  if (item.points?.length)
    return item.points
      .map((text, i) => {
        const link = item.pointLinks?.[i] ?? undefined;
        return { text, ...(link ? { link } : {}) };
      })
      .filter((l) => l.text);
  return (item.text ?? '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((text) => {
      const link = socialPlaceholder(text);
      return { text, ...(link ? { link } : {}) };
    });
}
