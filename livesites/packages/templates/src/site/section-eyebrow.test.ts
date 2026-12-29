// An eyebrow is optional (docs/specs/030-site/section-library.md "Content", Eyebrow): a section without one never
// takes its sample's, and Add Eyebrow gives one back, drawn as the layout draws its own.
import { describe, expect, it } from 'vitest';
import { sectionRoot, type Site, type SiteNode } from '@livesites/design/site';
import {
  NEW_EYEBROW,
  addSectionEyebrow,
  buildSection,
  canAddEyebrow,
  extractContent,
  swapLayout,
} from './index';
import { blankSite } from './site-template';

const all = (n: SiteNode): SiteNode[] => [n, ...(n.children ?? []).flatMap(all)];

function siteWith(variant: string, content: Parameters<typeof buildSection>[1]): Site {
  const site = blankSite();
  const home = site.pages[0]!.id;
  return {
    ...site,
    sections: [...site.sections, { ...buildSection(variant, content), pageId: home }],
  };
}
const added = (site: Site) => site.sections.at(-1)!;

describe('an optional eyebrow', () => {
  it('is never taken from the sample, on a new section or a swap', () => {
    const s = { ...buildSection('features.grid', { heading: 'What we fix' }), pageId: 'p' };
    expect(extractContent(s.root).eyebrow).toBeUndefined();
    expect(extractContent(swapLayout(s, 'features.cards')!.root).eyebrow).toBeUndefined();
  });

  it('keeps one a section has', () => {
    const s = buildSection('features.grid', { eyebrow: 'Since 1994', heading: 'What we fix' });
    expect(extractContent(s.root).eyebrow).toBe('Since 1994');
  });
});

describe('Add Eyebrow', () => {
  it('sets a new eyebrow just before the heading, as the layout draws one', () => {
    const site = siteWith('features.grid', { heading: 'What we fix' });
    const section = added(site);
    expect(canAddEyebrow(site, section.id)).toBe(true);
    const { site: next, id } = addSectionEyebrow(site, section.id, { id: 'eb' });
    expect(id).toBe('eb');
    const root = sectionRoot(next, added(next));
    const parent = all(root).find((n) => n.children?.some((c) => c.id === 'eb'))!;
    const at = parent.children!.findIndex((c) => c.id === 'eb');
    expect(parent.children![at + 1]!.name).toBe('Heading');
    const made = parent.children![at]!;
    expect(made).toMatchObject({ type: 'text', name: 'Eyebrow' });
    expect(made.props).toMatchObject({ text: NEW_EYEBROW, textStyle: 'eyebrow' });
    expect(extractContent(root).eyebrow).toBe(NEW_EYEBROW);
    // One is enough: a section with an eyebrow offers no second.
    expect(canAddEyebrow(next, section.id)).toBe(false);
    expect(addSectionEyebrow(next, section.id).id).toBeNull();
  });

  it('draws the eyebrow in the ink of an accent band, as that layout would', () => {
    const site = siteWith('cta.band', { heading: 'Book a table', buttons: [{ text: 'Book' }] });
    const { site: next, id } = addSectionEyebrow(site, added(site).id);
    const made = all(sectionRoot(next, added(next))).find((n) => n.id === id)!;
    const own = all(
      buildSection('cta.band', { eyebrow: 'X', heading: 'Book a table' }, { sample: false }).root,
    ).find((n) => n.name === 'Eyebrow')!;
    expect(made.props.color).toEqual(own.props.color);
    // The band's eyebrow takes the band's ink, never the plain eyebrow's accent, which would melt into it.
    expect(made.props.color).toBeUndefined();
  });

  it('offers nothing where there is no heading, no section, or a connected one', () => {
    const site = siteWith('features.grid', { heading: 'What we fix' });
    expect(canAddEyebrow(site, 'gone')).toBe(false);
    expect(addSectionEyebrow(site, 'gone')).toEqual({ site, id: null });
    const header = site.sections.find((s) => s.kind === 'header')!;
    expect(canAddEyebrow(site, header.id)).toBe(false);
    const connected = siteWith('articles.list', {});
    expect(canAddEyebrow(connected, added(connected).id)).toBe(false);
  });
});
