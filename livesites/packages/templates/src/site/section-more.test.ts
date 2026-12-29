// A section's paragraphs and buttons as groups (docs/specs/030-site/section-library.md "Items", Paragraphs and
// Buttons): added, duplicated, removed and moved within their room, a new one built like its neighbour with
// placeholder words, and every one laid out where the first goes, through every layout Swap Layout reaches.
import { describe, expect, it } from 'vitest';
import { findNode, sectionRoot, type Site, type SiteSection } from '@livesites/design/site';
import { SECTION_VARIANTS, buildSection, swapLayout, variantsOf } from './section-library';
import { SLOTS } from './section-kit';
import { extractContent } from './section-content';
import {
  NEW_BUTTON,
  NEW_PARAGRAPH,
  addSectionItem,
  duplicateSectionItem,
  groupItems,
  itemLimits,
  itemOfNode,
  moveSectionItem,
  removeSectionItem,
  sectionItemGroups,
} from './section-items';
import { KEPT_GROUP } from './section-keep';

function siteWith(variantId: string): { site: Site; section: SiteSection } {
  const section: SiteSection = { ...buildSection(variantId), pageId: 'p1' };
  const site = {
    v: 1,
    settings: { name: 'Fieldwork' },
    pages: [{ id: 'p1', route: '/', title: 'Home' }],
    sections: [section],
  } as unknown as Site;
  return { site, section };
}

const rootOf = (site: Site) => sectionRoot(site, site.sections[0]!);
const texts = (site: Site, group: 'paragraphs' | 'buttons') =>
  groupItems(rootOf(site), group).map((n) => n.props.text);

describe('paragraphs', () => {
  it('lists a hero’s Body as its paragraphs, and selecting it is the item itself', () => {
    const { site, section } = siteWith('hero.split');
    const groups = sectionItemGroups(site, section).map((g) => g.group);
    expect(groups).toEqual(['paragraphs', 'buttons']);
    const body = groupItems(rootOf(site), 'paragraphs')[0]!;
    expect(itemOfNode(rootOf(site), body.id)).toEqual({
      group: 'paragraphs',
      id: body.id,
      index: 0,
    });
    expect(itemLimits(section, 'paragraphs')).toEqual({ min: 1, max: 6 });
  });

  it('adds one after, built like it, with placeholder words', () => {
    const { site, section } = siteWith('hero.split');
    const first = groupItems(rootOf(site), 'paragraphs')[0]!;
    const out = addSectionItem(site, section.id, { group: 'paragraphs', at: 1, id: 'p2' });
    expect(out.id).toBe('p2');
    const made = findNode(rootOf(out.site), 'p2')!;
    expect(made.name).toBe(SLOTS.body);
    expect(made.props).toEqual({ ...first.props, text: NEW_PARAGRAPH });
    expect(texts(out.site, 'paragraphs')).toEqual([first.props.text, NEW_PARAGRAPH]);
  });

  it('adds before, duplicates, moves and removes, never below one', () => {
    const { site, section } = siteWith('hero.centred');
    const first = groupItems(rootOf(site), 'paragraphs')[0]!;
    let s = addSectionItem(site, section.id, { group: 'paragraphs', at: 0, id: 'a' }).site;
    expect(texts(s, 'paragraphs')).toEqual([NEW_PARAGRAPH, first.props.text]);
    s = duplicateSectionItem(s, section.id, first.id, { id: 'b' }).site;
    expect(groupItems(rootOf(s), 'paragraphs').map((n) => n.id)).toEqual(['a', first.id, 'b']);
    s = moveSectionItem(s, section.id, 'a', 2);
    expect(groupItems(rootOf(s), 'paragraphs').map((n) => n.id)).toEqual([first.id, 'b', 'a']);
    s = removeSectionItem(s, section.id, 'a');
    s = removeSectionItem(s, section.id, 'b');
    expect(groupItems(rootOf(s), 'paragraphs').map((n) => n.id)).toEqual([first.id]);
    expect(removeSectionItem(s, section.id, first.id)).toBe(s);
  });

  it('stops at six', () => {
    const { site, section } = siteWith('text.prose');
    let s = site;
    for (let i = 0; i < 8; i++) s = addSectionItem(s, section.id, { group: 'paragraphs' }).site;
    expect(groupItems(rootOf(s), 'paragraphs')).toHaveLength(6);
  });

  it('takes an agent’s words', () => {
    const { site, section } = siteWith('hero.split');
    const out = addSectionItem(site, section.id, {
      group: 'paragraphs',
      id: 'x',
      content: { text: 'Open on Saturdays too.' },
    });
    expect(findNode(rootOf(out.site), 'x')!.props.text).toBe('Open on Saturdays too.');
  });

  it('leaves an item’s own words out', () => {
    const { site } = siteWith('features.grid');
    const own = groupItems(rootOf(site), 'paragraphs');
    expect(own).toHaveLength(1);
    expect(own[0]!.props.text).toBe(extractContent(rootOf(site)).body);
  });
});

describe('buttons', () => {
  it('a hero holds three; a new one copies the one before it and links nowhere', () => {
    const { site, section } = siteWith('hero.split');
    expect(itemLimits(section, 'buttons')).toEqual({ min: 1, max: 3 });
    const [, second] = groupItems(rootOf(site), 'buttons');
    const out = addSectionItem(site, section.id, { group: 'buttons', id: 'b3' });
    const made = findNode(rootOf(out.site), 'b3')!;
    expect(made.props.variant).toBe(second!.props.variant);
    expect(made.props.text).toBe(NEW_BUTTON);
    expect(made.props.link).toBeUndefined();
    expect(addSectionItem(out.site, section.id, { group: 'buttons' }).id).toBeNull();
  });

  it('a layout that draws one button holds one', () => {
    expect(itemLimits({ kind: 'faq', variant: 'faq.list' }, 'buttons')).toEqual({ min: 1, max: 1 });
    expect(itemLimits({ kind: 'contact', variant: 'contact.form' }, 'buttons').max).toBe(1);
    expect(itemLimits({ kind: 'cta', variant: 'cta.band' }, 'buttons').max).toBe(3);
  });

  it('an agent’s button keeps its words and link', () => {
    const { site, section } = siteWith('cta.band');
    const out = addSectionItem(site, section.id, {
      group: 'buttons',
      id: 'b',
      content: { button: { text: 'Call Us', link: { url: 'tel:123' } as never } },
    });
    expect(findNode(rootOf(out.site), 'b')!.props).toMatchObject({
      text: 'Call Us',
      link: { url: 'tel:123' },
    });
  });
});

describe('Swap Layout keeps every paragraph and button', () => {
  const grown = (variantId: string) => {
    const { site, section } = siteWith(variantId);
    let s = addSectionItem(site, section.id, {
      group: 'paragraphs',
      content: { text: 'Second.' },
    }).site;
    s = addSectionItem(s, section.id, { group: 'paragraphs', content: { text: 'Third.' } }).site;
    s = addSectionItem(s, section.id, {
      group: 'buttons',
      content: { button: { text: 'Third Button' } },
    }).site;
    return s.sections[0]!;
  };

  it('reads every paragraph back, the first as body', () => {
    const c = extractContent(grown('hero.split').root);
    expect(c.moreBody).toEqual(['Second.', 'Third.']);
    expect(c.buttons?.map((b) => b.text).at(-1)).toBe('Third Button');
  });

  for (const v of variantsOf('hero')) {
    it(`lays them all out in ${v.id}`, () => {
      const section = swapLayout(grown('hero.split'), v.id)!;
      const root = section.root;
      const paragraphs = groupItems(root, 'paragraphs');
      expect(paragraphs.map((n) => n.props.text).slice(1)).toEqual(['Second.', 'Third.']);
      // Straight after the first, each built like it.
      const first = paragraphs[0]!;
      for (const p of paragraphs.slice(1)) expect(p.props.textStyle).toBe(first.props.textStyle);
      expect(groupItems(root, 'buttons').map((n) => n.props.text)).toHaveLength(3);
      expect(root.children?.some((c) => c.name === KEPT_GROUP)).toBe(false);
    });
  }

  it('keeps them through every layout of every kind and back', () => {
    for (const kind of ['hero', 'cta', 'text', 'faq', 'features'] as const) {
      const start = variantsOf(kind)[0]!.id;
      let section = grown(start);
      const before = extractContent(section.root);
      for (const v of variantsOf(kind)) section = swapLayout(section, v.id)!;
      section = swapLayout(section, start)!;
      const after = extractContent(section.root);
      expect(after.body).toBe(before.body);
      expect(after.moreBody).toEqual(before.moreBody);
      expect(after.buttons?.map((b) => b.text)).toEqual(before.buttons?.map((b) => b.text));
    }
  });

  it('leaves every layout as it was with one paragraph', () => {
    for (const v of SECTION_VARIANTS) {
      const root = buildSection(v.id).root;
      expect(groupItems(root, 'paragraphs').length).toBeLessThanOrEqual(1);
    }
  });
});
