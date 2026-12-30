import { describe, expect, it } from 'vitest';
import type { Element, Tab } from '@livesites/design';
import { newSectionThreadHost } from '@livesites/design/site';
import { SITE_TEMPLATES, buildSiteFromTemplate } from '@livesites/templates/site';
import { arrowBetween, shapeAt } from './__fixtures__/build';
import { buildViewModel } from './model';

const blankSite = () => buildSiteFromTemplate(SITE_TEMPLATES[0]!);

describe('buildViewModel', () => {
  const tab: Tab = {
    id: '0b3481f3-59fb-4bd0-a21a-152f1ba9bba5',
    name: 'Checkout',
    elements: [
      shapeAt('square', 'a', 0, 0),
      { ...shapeAt('square', 'h', 0, 0), layerId: 'off' },
      { id: 'u', type: 'hologram' } as unknown as Element,
      arrowBetween('ah', 'a', 'h'),
      { ...arrowBetween('loose', 'a', 'a'), to: { kind: 'free', x: 0, y: 0 } },
    ],
    layers: [
      { id: 'default', name: 'Default' },
      { id: 'off', name: 'Off', visible: false },
    ],
  };

  it('counts the elements a tab still stores, and its site by pages and sections', () => {
    expect(buildViewModel(tab, { rev: 7 }).facts).toEqual({
      tab: { id: tab.id, ref: '0b34', name: 'Checkout', kind: 'diagram' },
      elements: 5,
      threads: { open: 0, total: 0 },
      rev: 7,
    });
    const site = blankSite();
    const host = newSectionThreadHost(site, site.sections[0]!.id, () => 'Hero')!;
    const model = buildViewModel({ ...tab, elements: [host], site });
    expect(model.facts).toMatchObject({
      elements: 0,
      site: { pages: site.pages.length, sections: site.sections.length },
    });
    expect(model.kindOf(host)).toBe('section');
  });

  it('lists no element of a hidden layer, and names an unknown kind', () => {
    const model = buildViewModel(tab);
    expect(model.printed.map((el) => el.id)).not.toContain('h');
    expect(model.kindOf(model.printed[1]!)).toBe('? hologram');
  });

  it('refs every element, hidden ones included, so refs never change with visibility (VW2)', () => {
    const model = buildViewModel(tab);
    expect(model.refs.refOf('h')).toBe('h');
    expect(model.facts.rev).toBeNull();
  });

  it("makes the tab ref unique among the site's tabs (VW4)", () => {
    const sibling = '0b34ffff-0000-4000-8000-000000000000';
    const model = buildViewModel(tab, { tabIds: [tab.id, sibling] });
    expect(model.facts.tab.ref).toBe('0b348');
    expect(model.tabRefOf(sibling)).toBe('0b34f');
    expect(model.tabRefOf('51c9abcd-0000')).toBe('51c9');
  });

  it('ignores tab ids that leave this tab out', () => {
    const model = buildViewModel(tab, { tabIds: ['other'] });
    expect(model.facts.tab.ref).toBe('0b34');
  });
});
