// The list inside an item (docs/specs/030-site/section-library.md "Items", a plan's features): in every pricing layout
// a plan's features are a group of their own, scoped to the plan, added to, duplicated, removed and moved like any
// other items, leaving the other plans as they were.
import { describe, expect, it } from 'vitest';
import {
  findNode,
  sectionRoot,
  type Site,
  type SiteNode,
  type SiteSection,
} from '@livesites/design/site';
import { SECTION_VARIANTS, buildSection } from './section-library';
import { SLOTS } from './section-kit';
import { extractContent } from './section-content';
import {
  addSectionItem,
  duplicateSectionItem,
  groupItems,
  groupOfItem,
  itemLabel,
  itemOfNode,
  moveSectionItem,
  removeSectionItem,
  sectionItemGroups,
} from './section-items';
import { NEW_POINT, POINT_LIMITS } from './section-points';

function siteWith(variantId: string): { site: Site; section: SiteSection } {
  const built = buildSection(variantId);
  const section: SiteSection = { ...built, pageId: 'p1' };
  const site = {
    v: 1,
    settings: { name: 'Shiftwell' },
    pages: [{ id: 'p1', route: '/', title: 'Home' }],
    sections: [section],
  } as unknown as Site;
  return { site, section };
}

const plans = (site: Site, id: string) =>
  groupItems(
    sectionRoot(
      site,
      site.sections.find((s) => s.id === id)!,
    ),
  );
const pointsOf = (plan: SiteNode) => groupItems(plan, 'points').map(itemLabel);
const pointText = (row: SiteNode): SiteNode => {
  const walk = (n: SiteNode): SiteNode | null =>
    n.name === SLOTS.itemPoint ? n : ((n.children ?? []).map(walk).find(Boolean) ?? null);
  return walk(row)!;
};

const PRICING = SECTION_VARIANTS.filter(
  (v) =>
    v.kind === 'pricing' &&
    extractContent(buildSection(v.id).root).items?.some((i) => i.points?.length),
).map((v) => v.id);

describe('a plan’s features', () => {
  it('every pricing layout with features has them', () => {
    expect(PRICING.length).toBeGreaterThanOrEqual(5);
  });

  for (const id of PRICING) {
    describe(id, () => {
      it('reads a feature, or its words, as a point of its plan', () => {
        const { site, section } = siteWith(id);
        const plan = plans(site, section.id).find((p) => groupItems(p, 'points').length)!;
        const row = groupItems(plan, 'points')[1] ?? groupItems(plan, 'points')[0]!;
        const words = pointText(row);
        const hit = itemOfNode(section.root, words.id, { nested: true })!;
        expect(hit).toMatchObject({ group: 'points', id: row.id, scope: plan.id });
        // Without `nested` (agents' refs), the words are a part of their plan, as before.
        expect(itemOfNode(section.root, words.id)!.group).toBe('items');
        expect(groupOfItem(site, section.id, row.id)).toBe('points');
      });

      it('lists the selected plan’s features after its plans', () => {
        const { site, section } = siteWith(id);
        const plan = plans(site, section.id).find((p) => groupItems(p, 'points').length)!;
        const groups = sectionItemGroups(site, section, { within: plan.id });
        const g = groups.find((x) => x.group === 'points')!;
        expect(g).toMatchObject({
          scope: plan.id,
          noun: ['feature', 'features'],
          limits: POINT_LIMITS,
        });
        expect(g.labels).toEqual(pointsOf(plan));
        expect(sectionItemGroups(site, section).some((x) => x.group === 'points')).toBe(false);
      });

      it('adds, duplicates, moves and removes a feature in its plan alone', () => {
        const { site, section } = siteWith(id);
        const all = plans(site, section.id);
        const k = all.findIndex((p) => groupItems(p, 'points').length);
        const plan = all[k]!;
        const before = pointsOf(plan);
        const others = all.map((p) => pointsOf(p));

        const added = addSectionItem(site, section.id, {
          group: 'points',
          scope: plan.id,
          at: 1,
          id: 'np',
        });
        expect(added.id).toBe('np');
        const afterAdd = plans(added.site, section.id);
        expect(pointsOf(afterAdd[k]!)).toEqual([before[0], NEW_POINT, ...before.slice(1)]);
        afterAdd.forEach((p, i) => i !== k && expect(pointsOf(p)).toEqual(others[i]));
        // The new row is built like its sibling: the same parts, new ids.
        const made = findNode(sectionRoot(added.site, added.site.sections[0]!), 'np')!;
        expect(made.type).toBe(groupItems(plan, 'points')[0]!.type);

        const dup = duplicateSectionItem(added.site, section.id, 'np', { id: 'dp' });
        expect(pointsOf(plans(dup.site, section.id)[k]!)).toEqual([
          before[0],
          NEW_POINT,
          NEW_POINT,
          ...before.slice(1),
        ]);

        const moved = moveSectionItem(dup.site, section.id, 'np', 0);
        expect(pointsOf(plans(moved, section.id)[k]!)[0]).toBe(NEW_POINT);
        expect(pointsOf(plans(moved, section.id)[k]!)[1]).toBe(before[0]);

        const gone = removeSectionItem(
          removeSectionItem(moved, section.id, 'np'),
          section.id,
          'dp',
        );
        expect(pointsOf(plans(gone, section.id)[k]!)).toEqual(before);
        // The plan's words read back the same (Swap Layout keeps them).
        expect(extractContent(sectionRoot(gone, gone.sections[0]!)).items).toEqual(
          extractContent(section.root).items,
        );
      });
    });
  }

  it('keeps one feature at least and twelve at most', () => {
    const { site, section } = siteWith('pricing.cards');
    const plan = plans(site, section.id)[0]!;
    let s = site;
    for (const row of groupItems(plan, 'points')) s = removeSectionItem(s, section.id, row.id);
    expect(groupItems(plans(s, section.id)[0]!, 'points')).toHaveLength(1);
    for (let i = 0; i < 20; i++)
      s = addSectionItem(s, section.id, { group: 'points', scope: plan.id }).site;
    expect(groupItems(plans(s, section.id)[0]!, 'points')).toHaveLength(POINT_LIMITS.max);
    expect(addSectionItem(s, section.id, { group: 'points', scope: plan.id }).id).toBeNull();
  });

  it('adds none to a plan with no features, or without a plan named', () => {
    const { site, section } = siteWith('pricing.cards');
    expect(addSectionItem(site, section.id, { group: 'points' }).id).toBeNull();
  });
});
