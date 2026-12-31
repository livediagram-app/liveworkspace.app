// A section shown or hidden on every device (section-shown.ts), over the same Visibility switches a person sets.
import { describe, expect, it } from 'vitest';
import {
  defaultSiteTheme,
  hiddenBelow,
  resolveProps,
  sectionHidden,
  sectionTitle,
  setSectionShown,
  type Site,
  type SiteNode,
  type SiteSection,
} from './index';

const root = (over: Partial<SiteNode> = {}): SiteNode => ({
  id: 'r',
  type: 'section',
  props: {},
  children: [{ id: 't', type: 'text', props: { text: 'Winter  offer' } }],
  ...over,
});
const siteOf = (section: Partial<SiteSection> = {}, more: Partial<Site> = {}): Site =>
  ({
    theme: defaultSiteTheme(),
    settings: { name: 'S' },
    pages: [{ id: 'home', route: '/', title: 'Home' }],
    sections: [{ id: 's1', pageId: 'home', kind: 'cta', root: root(), ...section }],
    ...more,
  }) as unknown as Site;
const switches = (site: Site) =>
  (['desktop', 'tablet', 'phone'] as const).map(
    (bp) => resolveProps(site.sections[0]!.root, bp).hidden !== true,
  );

describe('setSectionShown', () => {
  it('hides on every device and shows again, leaving the tree as it was', () => {
    const site = siteOf();
    const hidden = setSectionShown(site, 's1', false);
    expect(switches(hidden)).toEqual([false, false, false]);
    expect(sectionHidden(hidden, hidden.sections[0]!)).toBe(true);
    expect(setSectionShown(hidden, 's1', true)).toEqual(site);
    expect(setSectionShown(site, 's1', true)).toBe(site);
    expect(setSectionShown(hidden, 's1', false)).toBe(hidden);
    expect(setSectionShown(site, 'gone', false)).toBe(site);
  });

  it('hides a section shown on one device by itself', () => {
    const site = siteOf({
      root: root({ props: { hidden: true }, overrides: { phone: { hidden: false } } }),
    });
    expect(switches(site)).toEqual([false, false, true]);
    expect(sectionHidden(site, site.sections[0]!)).toBe(false);
    expect(switches(setSectionShown(site, 's1', false))).toEqual([false, false, false]);
  });

  it('shows it everywhere but where its own switches left it off', () => {
    const site = siteOf({ root: root({ overrides: { phone: { hidden: true } } }) });
    const except = hiddenBelow(site, site.sections[0]!);
    expect(except).toEqual(['phone']);
    const hidden = setSectionShown(site, 's1', false);
    expect(hiddenBelow(hidden, hidden.sections[0]!)).toEqual([]);
    expect(switches(setSectionShown(hidden, 's1', true, except))).toEqual([true, true, false]);
    expect(switches(setSectionShown(hidden, 's1', true, ['tablet']))).toEqual([true, false, true]);
  });

  it('changes a component where its switch does', () => {
    const site = siteOf({ componentId: 'c1' }, {
      components: [{ id: 'c1', name: 'Offer', root: root() }],
    } as Partial<Site>);
    const next = setSectionShown(site, 's1', false);
    expect(next.components![0]!.root.props.hidden).toBe(true);
    expect(sectionHidden(next, next.sections[0]!)).toBe(true);
  });
});

describe('sectionTitle', () => {
  it('is its name, else its first words, else its kind', () => {
    const of = (section: Partial<SiteSection>) => {
      const s = siteOf(section);
      return sectionTitle(s, s.sections[0]!);
    };
    expect(of({ root: root({ name: 'Offer' }) })).toBe('Offer');
    expect(of({})).toBe('Winter offer');
    // Its heading before the small line over it.
    const text = (id: string, words: string, textStyle?: 'h2'): SiteNode => ({
      id,
      type: 'text',
      props: { text: words, ...(textStyle ? { textStyle } : {}) },
    });
    const words = [text('a', 'Bakery and cafe'), text('b', 'Bread at six', 'h2')];
    expect(of({ root: root({ children: words }) })).toBe('Bread at six');
    expect(of({ root: root({ children: [] }) })).toBe('Cta');
    expect(of({ root: root({ name: 'x'.repeat(90) }) })).toHaveLength(60);
  });
});
