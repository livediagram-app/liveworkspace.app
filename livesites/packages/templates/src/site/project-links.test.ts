// A Work project's link through the Section Library (docs/specs/030-site/section-library.md "A project's link"): every
// layout draws it, every swap and item edit keeps it, and each site template's go to another page that exists.
import { describe, expect, it } from 'vitest';
import {
  renderSectionHtml,
  sectionRoot,
  walkNodes,
  type Site,
  type SiteLink,
} from '@livesites/design/site';
import {
  SITE_TEMPLATES,
  SLOTS,
  addSectionItem,
  blankSite,
  buildSection,
  buildSiteFromTemplate,
  duplicateSectionItem,
  extractContent,
  groupItems,
  moveSectionItem,
  swapLayout,
  variantsOf,
} from './index';

const WORK = variantsOf('work').map((v) => v.id);
const to = (i: number): SiteLink => ({ kind: 'url', url: `https://example.com/${i}` });
const items = Array.from({ length: 5 }, (_, i) => ({
  title: `Project ${i}`,
  meta: '2026',
  text: 'A line.',
  image: { src: `https://example.com/${i}.jpg`, alt: `Picture ${i}` },
  ...(i === 3 ? {} : { link: to(i) }),
}));
const wanted = items.map((i) => ('link' in i ? i.link : undefined));

function siteWith(variant: string): { site: Site; id: string } {
  const base = blankSite('Shop');
  const section = { ...buildSection(variant, { items }), pageId: base.pages[0]!.id };
  return { site: { ...base, sections: [...base.sections, section] }, id: section.id };
}
const rootOf = (site: Site, id: string) =>
  sectionRoot(
    site,
    site.sections.find((s) => s.id === id)!,
  );
const linksOf = (site: Site, id: string) =>
  extractContent(rootOf(site, id)).items!.map((i) => i.link);

describe('a project’s link', () => {
  it('has six Work layouts to be drawn in', () => expect(WORK).toHaveLength(6));

  it.each(WORK)('is drawn once for each linked project in %s', (variant) => {
    const { site, id } = siteWith(variant);
    const html = renderSectionHtml(
      site,
      site.sections.find((s) => s.id === id)!,
    );
    const hrefs = [...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map((m) => m[1]);
    expect(hrefs).toEqual([0, 1, 2, 4].map((i) => `https://example.com/${i}`));
  });

  it('goes with its project through every swap', () => {
    for (const from of WORK)
      for (const next of WORK) {
        const { site, id } = siteWith(from);
        const out = swapLayout(
          site.sections.find((s) => s.id === id)!,
          next,
        )!;
        expect(
          extractContent(out.root).items!.map((i) => i.link),
          `${from} to ${next}`,
        ).toEqual(wanted);
      }
  });

  it.each(WORK)(
    'goes with its project as it moves and is copied in %s, never to a new one',
    (v) => {
      const { site, id } = siteWith(v);
      const at = (s: Site, i: number) => groupItems(rootOf(s, id))[i]!.id;
      expect(linksOf(moveSectionItem(site, id, at(site, 0), 2), id)[2]).toEqual(to(0));
      expect(linksOf(duplicateSectionItem(site, id, at(site, 1)).site, id)[2]).toEqual(to(1));
      expect(linksOf(addSectionItem(site, id, { at: 1 }).site, id)[1]).toBeUndefined();
    },
  );

  it('is kept by a layout of another kind that draws none', () => {
    const cards = { ...buildSection('features.cards', { items: [items[0]!] }), pageId: 'p' };
    const linked = {
      ...cards,
      root: {
        ...cards.root,
        children: cards.root.children!.map((c) => mapItem(c, to(0))),
      },
    };
    const out = swapLayout(linked, 'features.grid')!;
    expect(extractContent(out.root).items![0]!.link).toEqual(to(0));
  });

  it('goes from every site template to another page that exists', () => {
    let found = 0;
    for (const t of SITE_TEMPLATES) {
      const site = buildSiteFromTemplate(t);
      for (const s of site.sections)
        for (const n of walkNodes(s.root)) {
          if (n.name !== SLOTS.item || n.type !== 'stack' || !n.props.link) continue;
          found++;
          expect(s.kind, t.id).toBe('work');
          const link = n.props.link;
          if (link.kind !== 'page') continue;
          expect(
            site.pages.some((p) => p.id === link.pageId),
            t.id,
          ).toBe(true);
          expect(link.pageId, `${t.id}: a project links to its own page`).not.toBe(s.pageId);
        }
    }
    expect(found).toBeGreaterThanOrEqual(24);
  });
});

type N = ReturnType<typeof buildSection>['root'];
const mapItem = (n: N, link: SiteLink): N =>
  n.name === SLOTS.item
    ? { ...n, props: { ...n.props, link } }
    : { ...n, ...(n.children ? { children: n.children.map((c) => mapItem(c, link)) } : {}) };
