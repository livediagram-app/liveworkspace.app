// A footer column's lines are links (docs/specs/030-site/section-library.md "A footer column's lines are links", and
// "Items", a footer column's links): every footer layout draws each line as its own link, a social line built from
// words gets a placeholder link, Swap Layout keeps every line's link, and a column's links are a list of their own.
import { describe, expect, it } from 'vitest';
import { renderSectionHtml, sectionRoot, type Site, type SiteNode } from '@livesites/design/site';
import { SECTION_VARIANTS, buildSection, swapLayout } from './section-library';
import { SLOTS } from './section-kit';
import { extractContent } from './section-content';
import { addSectionItem, groupItems, itemLabel, sectionItemGroups } from './section-items';
import { columnLines, isPlaceholderLink, socialPlaceholder } from './footer-links';
import { NEW_LINK } from './section-points';

const FOOTERS = SECTION_VARIANTS.filter((v) => v.kind === 'footer').map((v) => v.id);

const siteOf = (root: SiteNode, variant: string): Site =>
  ({
    v: 1,
    settings: { name: 'Fieldwork' },
    pages: [{ id: 'p1', route: '/', title: 'Home' }],
    sections: [{ id: 's1', pageId: 'p1', kind: 'footer', variant, root }],
  }) as unknown as Site;

const lines = (item: SiteNode) => groupItems(item, 'points');

describe('a footer column’s lines', () => {
  it.each(FOOTERS)('%s draws each line as its own link, a social one to its placeholder', (id) => {
    const root = buildSection(id).root;
    const follow = groupItems(root).find((n) => itemLabel(n) === 'Follow')!;
    const rows = lines(follow);
    expect(rows.map((r) => [r.type, r.name, r.props.text, r.props.variant])).toEqual([
      ['link', SLOTS.itemPoint, 'Instagram', 'ghost'],
      ['link', SLOTS.itemPoint, 'Newsletter', 'ghost'],
    ]);
    expect(rows[0]!.props.link).toEqual({ kind: 'url', url: 'https://instagram.com/' });
    expect(rows[1]!.props.link).toBeUndefined();
    const html = renderSectionHtml(siteOf(root, id), siteOf(root, id).sections[0]!);
    expect(html).toContain('href="https://instagram.com/"');
    expect(html).toContain('href="mailto:hello@fieldwork.studio"');
    expect(html).toContain('href="tel:01134960213"');
    expect(html).toMatch(/<span [^>]*>Newsletter<\/span>/);
    expect(html).not.toContain('style=');
  });

  it('keeps every line and its link through Swap Layout', () => {
    const built = buildSection('footer.columns');
    const root = built.root;
    const follow = groupItems(root).find((n) => itemLabel(n) === 'Follow')!;
    const link = { kind: 'url' as const, url: 'https://instagram.com/fieldwork' };
    const set = (n: SiteNode): SiteNode =>
      n.id === lines(follow)[0]!.id
        ? { ...n, props: { ...n.props, link } }
        : n.children
          ? { ...n, children: n.children.map(set) }
          : n;
    const swapped = swapLayout(
      { ...built, root: set(root), pageId: 'p1', id: 's1' },
      'footer.big',
    )!;
    const items = extractContent(swapped.root).items!;
    const again = items.find((i) => i.title === 'Follow')!;
    expect(again.points).toEqual(['Instagram', 'Newsletter']);
    expect(again.pointLinks).toEqual([link, null]);
    // A column with no link reads no links.
    expect(items.find((i) => i.title === 'Studio')!.pointLinks).toBeUndefined();
  });

  it('are a list of their own, a new one reading New Link and going nowhere', () => {
    const built = buildSection('footer.simple');
    const site = siteOf(built.root, 'footer.simple');
    const follow = groupItems(built.root).find((n) => itemLabel(n) === 'Follow')!;
    const groups = sectionItemGroups(site, site.sections[0]!, { within: follow.id });
    expect(groups.find((g) => g.group === 'points')).toMatchObject({
      noun: ['link', 'links'],
      labels: ['Instagram', 'Newsletter'],
      scope: follow.id,
    });
    // Added after Instagram, it copies Instagram's look, never its link.
    const { site: next, id } = addSectionItem(site, 's1', {
      group: 'points',
      scope: follow.id,
      at: 1,
    });
    const again = groupItems(sectionRoot(next, next.sections[0]!)).find((n) => n.id === follow.id)!;
    const made = lines(again).find((n) => n.id === id)!;
    expect(made.props.text).toBe(NEW_LINK);
    expect(made.props.link).toBeUndefined();
    const linked = addSectionItem(site, 's1', {
      group: 'points',
      scope: follow.id,
      content: { text: 'Bluesky', link: { kind: 'url', url: 'https://bsky.app/profile/fw' } },
    });
    const col = groupItems(sectionRoot(linked.site, linked.site.sections[0]!)).find(
      (n) => n.id === follow.id,
    )!;
    expect(lines(col).at(-1)!.props.link).toEqual({
      kind: 'url',
      url: 'https://bsky.app/profile/fw',
    });
  });

  it('gives a new column placeholder lines with no links, and words given as text as its lines', () => {
    const built = buildSection('footer.simple');
    const site = siteOf(built.root, 'footer.simple');
    const fresh = addSectionItem(site, 's1', {});
    const root = sectionRoot(fresh.site, fresh.site.sections[0]!);
    const made = groupItems(root).find((n) => n.id === fresh.id)!;
    expect(lines(made).map((n) => [n.props.text, n.props.link])).toEqual([
      ['A link', undefined],
      ['Another link', undefined],
    ]);
    const typed = addSectionItem(site, 's1', {
      content: { title: 'Social', text: 'TikTok\nYouTube\nPrint shop' },
    });
    const col = groupItems(sectionRoot(typed.site, typed.site.sections[0]!)).find(
      (n) => n.id === typed.id,
    )!;
    expect(lines(col).map((n) => [n.props.text, n.props.link])).toEqual([
      ['TikTok', { kind: 'url', url: 'https://tiktok.com/' }],
      ['YouTube', { kind: 'url', url: 'https://youtube.com/' }],
      ['Print shop', undefined],
    ]);
  });
});

describe('placeholders', () => {
  it('names each social site’s home page, and knows one left in place', () => {
    expect(socialPlaceholder(' X ')).toEqual({ kind: 'url', url: 'https://x.com/' });
    expect(socialPlaceholder('Twitter')).toEqual({ kind: 'url', url: 'https://x.com/' });
    expect(socialPlaceholder('Newsletter')).toBeUndefined();
    expect(isPlaceholderLink({ kind: 'url', url: 'https://www.Instagram.com' })).toBe(true);
    expect(isPlaceholderLink({ kind: 'url', url: 'https://bsky.app/' })).toBe(true);
    expect(isPlaceholderLink({ kind: 'url', url: 'https://instagram.com/fieldwork' })).toBe(false);
    expect(isPlaceholderLink({ kind: 'email', email: 'a@b.co' })).toBe(false);
    expect(isPlaceholderLink(undefined)).toBe(false);
  });

  it('reads a column’s lines from its points first, else its text', () => {
    expect(columnLines({ points: ['A', '', 'B'], pointLinks: [null, null] })).toEqual([
      { text: 'A' },
      { text: 'B' },
    ]);
    expect(columnLines({})).toEqual([]);
  });
});
