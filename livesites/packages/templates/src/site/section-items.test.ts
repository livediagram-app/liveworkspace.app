// A section's items as a list (docs/specs/030-site/section-library.md "Items"): every layout's items can be added,
// duplicated, removed and moved within its fewest and most, rules between items stay one between each pair, a grid
// that shows every plan in a row follows the count, and the spotlight layouts build again from their content.
import { describe, expect, it } from 'vitest';
import {
  findNode,
  sectionRoot,
  saveAsComponent,
  placeComponent,
  type Site,
  type SiteNode,
  type SiteSection,
} from '@livesites/design/site';
import { LIBRARY_KINDS, SECTION_VARIANTS, buildSection } from './section-library';
import { SLOTS } from './section-kit';
import { extractContent } from './section-content';
import {
  addSectionItem,
  duplicateSectionItem,
  groupItems,
  itemLabel,
  itemLimits,
  itemOfNode,
  moveSectionItem,
  removeSectionItem,
  sectionItemGroups,
} from './section-items';

function siteWith(variantId: string): { site: Site; section: SiteSection } {
  const built = buildSection(variantId);
  const section: SiteSection = { ...built, pageId: 'p1' };
  const site: Site = {
    v: 1,
    settings: { name: 'Fieldwork' },
    theme: {
      type: {
        heading: 'inter',
        body: 'inter',
        headingWeight: 700,
        headingTracking: 0,
        scale: 1.25,
        baseSize: 17,
      },
      palette: {
        background: '#ffffff',
        surface: '#f4f4f5',
        text: '#111111',
        muted: '#555555',
        accent: '#0e7490',
        'accent-ink': '#ffffff',
      },
      shape: 'soft',
      motion: 'calm',
    },
    pages: [{ id: 'p1', route: '/', title: 'Home' }],
    sections: [section],
  };
  return { site, section };
}

const items = (site: Site, sectionId: string, group: 'items' | 'fields' = 'items') => {
  const s = site.sections.find((x) => x.id === sectionId)!;
  return groupItems(sectionRoot(site, s), group);
};
const labels = (site: Site, sectionId: string) => items(site, sectionId).map(itemLabel);

const WITH_ITEMS = SECTION_VARIANTS.filter(
  (v) =>
    LIBRARY_KINDS.some((k) => k.kind === v.kind) && groupItems(buildSection(v.id).root).length > 0,
);

/** The pattern of an item's parent's children: I an item, - a rule, . anything else. */
function pattern(root: SiteNode): string {
  const first = groupItems(root)[0]!;
  const find = (n: SiteNode): SiteNode | null =>
    n.children?.some((c) => c.id === first.id)
      ? n
      : (n.children ?? []).reduce<SiteNode | null>((hit, c) => hit ?? find(c), null);
  const parent = find(root)!;
  return (parent.children ?? [])
    .map((c) => (c.name === SLOTS.item ? 'I' : c.type === 'divider' ? '-' : '.'))
    .join('');
}

describe('every layout with items', () => {
  it('has items in every kind that lists them', () => {
    const kinds = new Set(WITH_ITEMS.map((v) => v.kind));
    for (const k of [
      'features',
      'work',
      'gallery',
      'testimonials',
      'team',
      'pricing',
      'faq',
      'contact',
      'logos',
      'stats',
      'footer',
    ])
      expect(kinds, k).toContain(k);
  });

  for (const v of WITH_ITEMS) {
    it(`${v.id}: adds, duplicates, moves and removes`, () => {
      const { site, section } = siteWith(v.id);
      const before = labels(site, section.id);
      const limits = itemLimits(section);
      const n = before.length;

      const added = addSectionItem(site, section.id, { id: 'new-item' });
      if (n >= limits.max) {
        expect(added.id).toBeNull();
        expect(added.site).toBe(site);
      } else {
        expect(added.id).toBe('new-item');
        const after = items(added.site, section.id);
        expect(after).toHaveLength(n + 1);
        expect(after[n]!.id).toBe('new-item');
        // Its own placeholder words, never a copy of the sibling's.
        expect(itemLabel(after[n]!)).not.toBe(before[n - 1]);
        // Every node id is still unique.
        const ids = new Set<string>();
        const walk = (x: SiteNode) => {
          expect(ids.has(x.id), x.id).toBe(false);
          ids.add(x.id);
          x.children?.forEach(walk);
        };
        walk(sectionRoot(added.site, added.site.sections[0]!));
      }

      const first = items(site, section.id)[0]!;
      const dup = duplicateSectionItem(site, section.id, first.id, { id: 'copy' });
      if (n < limits.max) {
        const after = labels(dup.site, section.id);
        expect(after).toHaveLength(n + 1);
        expect(after[1]).toBe(before[0]);
        expect(items(dup.site, section.id)[1]!.id).toBe('copy');
      }

      if (n >= 2) {
        const moved = moveSectionItem(site, section.id, first.id, n - 1);
        const after = labels(moved, section.id);
        expect(after[n - 1]).toBe(before[0]);
        expect(after.slice(0, n - 1)).toEqual(before.slice(1));
        const removed = removeSectionItem(site, section.id, first.id);
        expect(labels(removed, section.id)).toEqual(before.slice(1));
      }
    });
  }
});

describe('limits', () => {
  it('keeps Pricing Cards to four plans and every layout to its fewest', () => {
    const start = siteWith('pricing.cards');
    const section = start.section;
    let site = start.site;
    expect(itemLimits(section)).toEqual({ min: 1, max: 4 });
    site = addSectionItem(site, section.id).site;
    expect(items(site, section.id)).toHaveLength(4);
    const full = addSectionItem(site, section.id);
    expect(full.id).toBeNull();
    expect(full.site).toBe(site);
    for (const it of items(site, section.id).slice(1))
      site = removeSectionItem(site, section.id, it.id);
    expect(items(site, section.id)).toHaveLength(1);
    expect(removeSectionItem(site, section.id, items(site, section.id)[0]!.id)).toBe(site);
  });

  it('shows Big Quote one quote at most', () => {
    const { site, section } = siteWith('testimonials.single');
    expect(itemLimits(section).max).toBe(1);
    expect(addSectionItem(site, section.id).id).toBeNull();
  });
});

describe('the shape of a list', () => {
  it('keeps a rule between each pair in a ruled list', () => {
    const { site, section } = siteWith('pricing.table');
    const root = () => sectionRoot(site2, site2.sections[0]!);
    let site2 = site;
    expect(pattern(root())).toBe('-I-I-I-');
    site2 = addSectionItem(site2, section.id, { at: 1 }).site;
    expect(pattern(root())).toBe('-I-I-I-I-');
    site2 = removeSectionItem(site2, section.id, items(site2, section.id)[3]!.id);
    expect(pattern(root())).toBe('-I-I-I-');
    site2 = removeSectionItem(site2, section.id, items(site2, section.id)[0]!.id);
    expect(pattern(root())).toBe('-I-I-');
  });

  it('keeps rules only between items where the layout has none at its ends', () => {
    const { site, section } = siteWith('features.list');
    const root = (s: Site) => sectionRoot(s, s.sections[0]!);
    expect(pattern(root(site))).toBe('I-I-I-I');
    const one = items(site, section.id)
      .slice(1)
      .reduce((s, it) => removeSectionItem(s, section.id, it.id), site);
    expect(pattern(root(one))).toBe('I');
    // With one left, a new one still gets its rule (the layout's own shape, not the tree's).
    const two = addSectionItem(one, section.id).site;
    expect(pattern(root(two))).toBe('I-I');
  });

  it('lets a grid of plans in one row follow the count', () => {
    const { site, section } = siteWith('pricing.cards');
    const grid = (s: Site) => {
      const first = items(s, section.id)[0]!;
      const root = sectionRoot(s, s.sections[0]!);
      const find = (n: SiteNode): SiteNode | null =>
        n.children?.some((c) => c.id === first.id)
          ? n
          : (n.children ?? []).reduce<SiteNode | null>((hit, c) => hit ?? find(c), null);
      return find(root)!;
    };
    expect(grid(site).props.columns).toBe(3);
    const four = addSectionItem(site, section.id).site;
    expect(grid(four).props.columns).toBe(4);
    const two = removeSectionItem(site, section.id, items(site, section.id)[0]!.id);
    expect(grid(two).props.columns).toBe(2);
  });

  it('gives a new plan its placeholder words, points and button, and no copy of the featured look', () => {
    const { site, section } = siteWith('pricing.cards');
    const out = addSectionItem(site, section.id, { id: 'plan' });
    const plan = findNode(sectionRoot(out.site, out.site.sections[0]!), 'plan')!;
    const content = extractContent({ ...plan, name: undefined, children: [plan] });
    expect(content.items?.[0]).toMatchObject({
      title: 'New Plan',
      meta: 'Price',
      points: ['One thing it includes', 'Another thing it includes', 'A third thing'],
      button: { text: 'Choose Plan' },
    });
    // The featured (middle) plan is drawn on the accent; the new one copies an ordinary one.
    expect(plan.props.background).toEqual({ token: 'surface' });
  });

  it('lays agent content over the placeholder', () => {
    const { site, section } = siteWith('faq.list');
    const out = addSectionItem(site, section.id, {
      at: 0,
      content: { title: 'Do you work weekends?' },
    });
    expect(labels(out.site, section.id)[0]).toBe('Do you work weekends?');
  });
});

describe('spotlight layouts', () => {
  it('builds the section again, the first place staying large', () => {
    const { site, section } = siteWith('work.feature');
    const before = labels(site, section.id);
    const last = items(site, section.id).at(-1)!;
    const moved = moveSectionItem(site, section.id, last.id, 0);
    expect(labels(moved, section.id)).toEqual([before.at(-1), ...before.slice(0, -1)]);
    // The moved item keeps its id, so the selection follows it.
    expect(items(moved, section.id)[0]!.id).toBe(last.id);
    // The section keeps its own id and look.
    expect(moved.sections[0]!.id).toBe(section.id);
    expect(moved.sections[0]!.root.id).toBe(section.root.id);
  });

  it('adds to a mosaic by building its rows again', () => {
    const { site, section } = siteWith('gallery.mosaic');
    const out = addSectionItem(site, section.id, { id: 'pic' });
    expect(items(out.site, section.id)).toHaveLength(7);
    expect(items(out.site, section.id)[6]!.id).toBe('pic');
  });
});

describe('fields', () => {
  it('adds a field to a contact form, a line of text', () => {
    const { site, section } = siteWith('contact.form');
    const groups = sectionItemGroups(site, section);
    expect(groups.map((g) => g.group)).toEqual(['items', 'fields', 'paragraphs', 'buttons']);
    const out = addSectionItem(site, section.id, { group: 'fields', id: 'f' });
    const field = findNode(sectionRoot(out.site, out.site.sections[0]!), 'f')!;
    expect(field.props).toMatchObject({ text: 'New Field', fieldKind: 'text' });
    expect(items(out.site, section.id, 'fields')).toHaveLength(4);
  });
});

describe('reading', () => {
  it('finds the item a node is inside', () => {
    const { section } = siteWith('pricing.cards');
    const plan = groupItems(section.root)[1]!;
    const title = plan.children![0]!.children![0]!;
    expect(itemOfNode(section.root, title.id)).toEqual({
      group: 'items',
      id: plan.id,
      index: 1,
    });
    expect(itemOfNode(section.root, section.root.id)).toBeNull();
  });

  it('names items by their title', () => {
    const { site, section } = siteWith('pricing.cards');
    expect(sectionItemGroups(site, section)[0]).toMatchObject({
      group: 'items',
      labels: ['Starter', 'Standard', 'Complete'],
      noun: ['plan', 'plans'],
      limits: { min: 1, max: 4 },
    });
  });

  it('edits a component, so every page showing it changes', () => {
    const { site, section } = siteWith('faq.list');
    const saved = saveAsComponent(site, section.id, 'FAQ');
    const placed = placeComponent(saved.site, saved.componentId!, 'p1');
    const second = placed.sections[1]!;
    const out = addSectionItem(placed, section.id);
    expect(items(out.site, second.id)).toHaveLength(5);
  });
});
