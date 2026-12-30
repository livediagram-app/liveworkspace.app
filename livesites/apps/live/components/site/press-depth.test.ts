// A press on the frame goes one level in at a time (docs/specs/004-interface-design/site-editor.md "A press goes one
// level in at a time"): the section, then an item (a plan before its feature), then the part; a double press goes to
// the deepest.
import { describe, expect, it } from 'vitest';
import { defaultSiteTheme, sectionRoot, type Site, type SiteNode } from '@livesites/design/site';
import { buildSection, groupItems } from '@livesites/templates/site';
import { pressNode, pressPath, pressTarget } from './press-depth';

function siteWith(...variantIds: string[]): Site {
  return {
    v: 1,
    settings: { name: 'Fieldwork' },
    theme: defaultSiteTheme(),
    pages: [{ id: 'p1', route: '/', title: 'Home' }],
    sections: variantIds.map((v) => ({ ...buildSection(v), pageId: 'p1' })),
  };
}

const site = siteWith('pricing.cards', 'pricing.cards');
const section = site.sections[0]!;
const other = site.sections[1]!;
const plans = groupItems(sectionRoot(site, section), 'items');
const [first, second] = [plans[0]!, plans[1]!];
const partOf = (n: SiteNode) => (n.children ?? [])[0] as SiteNode;
const features = groupItems(second, 'points');
const featureWords = (features[1]!.children ?? []).find((n) => n.name === 'Item Point')!;

describe('pressPath', () => {
  it('runs from the section in, as Escape steps back out', () => {
    expect(pressPath(site, section.id, null)).toEqual([]);
    expect(pressPath(site, section.id, second.id)).toEqual([second.id]);
    expect(pressPath(site, section.id, partOf(second).id)).toEqual([second.id, partOf(second).id]);
    expect(pressPath(site, section.id, featureWords.id)).toEqual([
      second.id,
      features[1]!.id,
      featureWords.id,
    ]);
  });

  it('is the node alone outside any item', () => {
    expect(pressPath(site, section.id, section.root.id)).toEqual([section.root.id]);
  });
});

describe('pressTarget', () => {
  const words = partOf(second).id;

  it('selects a section that is not selected first', () => {
    expect(pressTarget(site, null, section.id, words)).toEqual({ sectionId: section.id });
    expect(pressTarget(site, { sectionId: other.id }, section.id, words)).toEqual({
      sectionId: section.id,
    });
  });

  it('goes one level in per press inside what is selected, and keeps the deepest', () => {
    const sel = { sectionId: section.id };
    const item = pressTarget(site, sel, section.id, words);
    expect(item).toEqual({ sectionId: section.id, nodeId: second.id });
    const part = pressTarget(site, item, section.id, words);
    expect(part).toEqual({ sectionId: section.id, nodeId: words });
    expect(pressTarget(site, part, section.id, words)).toEqual(part);
  });

  it('steps through a plan to its feature, then the feature’s words', () => {
    const plan = { sectionId: section.id, nodeId: second.id };
    const feature = pressTarget(site, plan, section.id, featureWords.id);
    expect(feature).toEqual({ sectionId: section.id, nodeId: features[1]!.id });
    expect(pressTarget(site, feature, section.id, featureWords.id).nodeId).toBe(featureWords.id);
  });

  it('selects at the same depth elsewhere in the section', () => {
    const part = { sectionId: section.id, nodeId: words };
    expect(pressTarget(site, part, section.id, partOf(first).id).nodeId).toBe(partOf(first).id);
    const item = { sectionId: section.id, nodeId: second.id };
    expect(pressTarget(site, item, section.id, partOf(first).id).nodeId).toBe(first.id);
    // The item's own space with its part selected: the item.
    expect(pressTarget(site, part, section.id, second.id).nodeId).toBe(second.id);
    // The section's own space: the section.
    expect(pressTarget(site, part, section.id, null)).toEqual({ sectionId: section.id });
  });

  it('goes straight to the deepest on a double press', () => {
    expect(pressTarget(site, null, section.id, words, 2)).toEqual({
      sectionId: section.id,
      nodeId: words,
    });
    expect(pressTarget(site, null, section.id, null, 2)).toEqual({ sectionId: section.id });
  });
});

describe('pressNode', () => {
  it('answers the node a press would select, or null for the section', () => {
    expect(pressNode(site, null, section.id, partOf(second).id)).toBeNull();
    expect(pressNode(site, { sectionId: section.id }, section.id, partOf(second).id)).toBe(
      second.id,
    );
  });
});
