// Swap Layout keeps animations where their nodes survive (docs/specs/030-site/animation.md "The model").
import { describe, expect, it } from 'vitest';
import { walkNodes, type SiteNode, type SiteSection } from '@livesites/design/site';
import { buildSection, swapLayout } from './section-library';
import { carryMotion } from './section-motion';
import { SLOTS } from './section-kit';

const named = (root: SiteNode, name: string) => [...walkNodes(root)].filter((n) => n.name === name);

function animatedFeatures(): SiteSection {
  const s = { ...buildSection('features.grid'), pageId: 'home' };
  const items = named(s.root, SLOTS.items)[0]!;
  const heading = named(s.root, SLOTS.heading)[0]!;
  items.props = { ...items.props, anim: { effect: 'fade-up', stagger: 90 } };
  heading.props = { ...heading.props, anim: { effect: 'rise' } };
  s.root = { ...s.root, props: { ...s.root.props, anim: { effect: 'fade' } } };
  return s;
}

describe('carryMotion', () => {
  it("keeps the section's, the heading's and the items' animations through Swap Layout", () => {
    const swapped = swapLayout(animatedFeatures(), 'features.cards')!;
    expect(swapped.variant).toBe('features.cards');
    expect(swapped.root.props.anim).toEqual({ effect: 'fade' });
    expect(named(swapped.root, SLOTS.heading)[0]!.props.anim).toEqual({ effect: 'rise' });
    expect(named(swapped.root, SLOTS.items)[0]!.props.anim).toEqual({
      effect: 'fade-up',
      stagger: 90,
    });
  });

  it('leaves a tree with nothing animated as it is, and never overwrites a node of its own', () => {
    const plain = buildSection('features.grid').root;
    const other = buildSection('features.list').root;
    expect(carryMotion(plain, other)).toBe(other);
    const own: SiteNode = { ...other, props: { ...other.props, anim: { effect: 'flip' } } };
    expect(carryMotion(animatedFeatures().root, own).props.anim).toEqual({ effect: 'flip' });
  });
});
