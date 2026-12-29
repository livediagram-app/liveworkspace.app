// An agent's animations (docs/specs/030-site/animation.md "The model"): change_site's set_node takes `anim` and
// `hover` like any prop, always on Desktop's base, and refuses what the model would drop.
import { describe, expect, it } from 'vitest';
import type { Tab } from '@livesites/design';
import { findNode, sectionsOf, type Site } from '@livesites/design/site';
import type { SiteChange } from '@livesites/api-schema';
import { applySiteChanges } from './index';

const links = { formHref: (code: string) => `https://liveplanner.app/form/${code}` };
const blankTab = (): Tab => ({ id: 't1', name: 'Harbour', elements: [] });
const withSite = (site: Site): Tab => ({ ...blankTab(), site });

function run(changes: SiteChange[], tab: Tab = blankTab()) {
  const out = applySiteChanges(tab, changes, { links });
  if ('refusal' in out) throw new Error(`${out.refusal.code}: ${out.refusal.message}`);
  return { site: out.tab.site!, lines: out.lines };
}

describe('set_node with an animation', () => {
  it("sets an entrance and a hover on Desktop's base, even when asked at Phone", () => {
    const start = run([{ op: 'start', template: 'bakery' }]).site;
    const section = sectionsOf(start, start.pages[0]!.id)[0]!;
    const { site, lines } = run(
      [
        {
          op: 'set_node',
          section: section.id,
          node: section.root.id,
          props: {
            anim: { effect: 'fade-up', stagger: 90, delay: 200 },
            hover: 'lift',
            hidden: true,
          },
          at: 'phone',
        },
      ],
      withSite(start),
    );
    const root = findNode(site.sections.find((s) => s.id === section.id)!.root, section.root.id)!;
    expect(root.props.anim).toEqual({ effect: 'fade-up', stagger: 90, delay: 200 });
    expect(root.props.hover).toBe('lift');
    expect(root.overrides?.phone).toEqual({ hidden: true });
    expect(lines[0]).toMatch(/at phone: anim, hover, hidden$/);
  });

  it('refuses an effect the model does not know', () => {
    const start = run([{ op: 'start', template: 'bakery' }]).site;
    const section = sectionsOf(start, start.pages[0]!.id)[0]!;
    const out = applySiteChanges(
      withSite(start),
      [
        {
          op: 'set_node',
          section: section.id,
          node: section.root.id,
          props: { anim: { effect: 'spin' } },
        },
      ],
      { links },
    );
    expect(out).toMatchObject({ refusal: { code: 'prop_invalid' } });
    expect('refusal' in out && out.refusal.message).toMatch(/fade-up/);
  });
});
