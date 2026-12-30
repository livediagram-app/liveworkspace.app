// A footer column's lines, published (docs/specs/030-site/section-library.md "A footer column's lines are links"): a
// line with a link of its own goes there, a Contact line's email and phone link by themselves, a line with no link is
// words, and an older site's one-text column publishes as the same lines. No style attribute (the host's CSP).
import {
  defaultSiteTheme,
  parseSite,
  renderSitePage,
  sectionRoot,
  SITE_FOOTER,
  type Site,
  type SiteNode,
} from '@livesites/design/site';
import { groupItems, itemLabel, makeStartSite, swapSectionLayout } from '@livesites/templates/site';
import { describe, expect, it } from 'vitest';
import { buildSite } from './build';
import { bakeryInput } from './testing/build-input';

async function homeOf(site: Site): Promise<string> {
  const { files } = await buildSite(
    bakeryInput({ render: (s, pageId) => renderSitePage(s, pageId) }, site),
  );
  return files.find((f) => f.path === 'index.html')!.body;
}

function withColumns(): Site {
  const start = makeStartSite('blank', null, 'Fieldwork');
  const footer = start.sections.find((s) => s.pageId === SITE_FOOTER)!;
  return swapSectionLayout(start, footer.id, 'footer.columns');
}

describe('a footer column’s lines, published', () => {
  it('links each line where it goes, a Contact line by its words, and draws an unlinked one as words', async () => {
    let site = withColumns();
    const footer = site.sections.find((s) => s.pageId === SITE_FOOTER)!;
    const follow = groupItems(sectionRoot(site, footer)).find((n) => itemLabel(n) === 'Follow')!;
    const instagram = groupItems(follow, 'points')[0]!;
    const link = { kind: 'url' as const, url: 'https://instagram.com/fieldworkstudio' };
    const set = (n: SiteNode): SiteNode =>
      n.id === instagram.id
        ? { ...n, props: { ...n.props, link } }
        : n.children
          ? { ...n, children: n.children.map(set) }
          : n;
    site = {
      ...site,
      sections: site.sections.map((s) => (s.id === footer.id ? { ...s, root: set(s.root) } : s)),
    };
    const html = await homeOf(site);
    expect(html).toMatch(
      /<a [^>]*href="https:\/\/instagram\.com\/fieldworkstudio"[^>]*>Instagram<\/a>/,
    );
    expect(html).toContain('href="mailto:hello@fieldwork.studio"');
    expect(html).toContain('href="tel:01134960213"');
    expect(html).toMatch(/<span class="ls-link ls-plain[^"]*"[^>]*>Newsletter<\/span>/);
    expect(html).not.toMatch(/\sstyle="/);
  });

  it('publishes an older site’s one-text column as the same lines', async () => {
    const site = withColumns();
    // The column as it was stored before its lines were links: one Item Text.
    const older = JSON.parse(
      JSON.stringify(site, (_k, v: unknown) => {
        const n = v as SiteNode;
        if (n && typeof n === 'object' && n.name === 'Item' && n.children) {
          const title = n.children.find((c) => c.name === 'Item Title');
          const words = n.children
            .filter((c) => c.name === 'Item Point')
            .map((c) => c.props.text)
            .join('\n');
          return {
            ...n,
            children: [
              title,
              { id: `${n.id}t`, type: 'text', name: 'Item Text', props: { text: words } },
            ],
          };
        }
        return v;
      }),
    ) as unknown;
    const read = parseSite(older, defaultSiteTheme())!;
    const html = await homeOf(read);
    expect(html).toMatch(/<span [^>]*>14 Mill Lane<\/span>/);
    expect(html).toMatch(/<span [^>]*>Leeds LS6 2EB<\/span>/);
    expect(html).toContain('href="tel:01134960213"');
    expect(html).toMatch(/<span [^>]*>Instagram<\/span>/);
  });
});
