// An agent connecting Diagrams, Cards, Slides and Infographics (docs/specs/024-agents/site-for-agents.md "change_site",
// docs/specs/050-connected-content/connected-content.md): each kind's link is kept in bounds, and a source it cannot
// read names what that kind takes.
import { describe, expect, it } from 'vitest';
import type { Tab } from '@livesites/design';
import { isConnected, type Site } from '@livesites/design/site';
import type { SiteChange } from '@livesites/api-schema';
import { applySiteChanges } from './index';

const links = { formHref: (code: string) => `https://liveplanner.app/form/${code}` };
const blankTab = (): Tab => ({ id: 't1', name: 'Harbour', elements: [] });

function apply(changes: unknown[], tab: Tab = blankTab()) {
  return applySiteChanges(tab, changes as SiteChange[], { links });
}

function withSection(variant: string): { tab: Tab; id: string } {
  const out = apply([
    { op: 'start', blank: true },
    { op: 'add_section', page: 1, variant },
  ]);
  if ('refusal' in out) throw new Error(out.refusal.message);
  const site = out.tab.site as Site;
  return { tab: out.tab, id: site.sections.find((s) => s.variant === variant)!.id };
}

describe('connecting the newer kinds', () => {
  it('names what each kind of source takes', () => {
    for (const [variant, text] of [
      ['diagram.connected', /^A diagram source is/],
      ['cards.connected', /^A cards source is/],
      ['deck.connected', /^A deck source is/],
      ['infographic.connected', /^An infographic source is/],
    ] as const) {
      const { tab, id } = withSection(variant);
      const out = apply([{ op: 'connect', section: id, source: { itemId: '!!' } }], tab);
      expect('refusal' in out && out.refusal.message).toMatch(text);
    }
  });

  it('connects a plan’s cards with twelve to show when no count is given', () => {
    const { tab, id } = withSection('cards.connected');
    const out = apply(
      [{ op: 'connect', section: id, source: { itemId: 'plan_1', name: 'Menu', show: 'menu' } }],
      tab,
    );
    if ('refusal' in out) throw new Error(out.refusal.message);
    const section = (out.tab.site as Site).sections.find((s) => s.id === id)!;
    expect(isConnected(section)).toBe(true);
    expect(section.source).toMatchObject({ kind: 'cards', count: 12, sort: 'board', show: 'menu' });
  });

  it('connects a sheet’s rows with its mapping, filter and order', () => {
    const { tab, id } = withSection('cards.connected');
    const source = {
      itemId: 'plan_1',
      name: 'Team',
      sheet: 's1',
      where: 'c3',
      is: 'Yes',
      sortBy: 'c1',
      slots: { title: 'c1', picture: 'c2', price: '' },
      show: 'grid',
    };
    const out = apply([{ op: 'connect', section: id, source }], tab);
    if ('refusal' in out) throw new Error(out.refusal.message);
    const section = (out.tab.site as Site).sections.find((s) => s.id === id)!;
    expect(section.source).toMatchObject(source);
  });

  it('refuses a diagram with no tab', () => {
    const { tab, id } = withSection('diagram.connected');
    const out = apply([{ op: 'connect', section: id, source: { itemId: 'd1', name: 'D' } }], tab);
    expect(out).toMatchObject({ refusal: { code: 'source_invalid' } });
  });
});
