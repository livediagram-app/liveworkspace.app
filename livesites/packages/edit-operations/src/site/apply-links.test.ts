// A project's link through change_site (docs/specs/024-agents/site-for-agents.md "Content"): taken on an item, checked
// as every link is, and anything a layout can't draw said in the change's own line.
import { describe, expect, it } from 'vitest';
import type { SiteChange } from '@livesites/api-schema';
import {
  SECTION_VARIANTS,
  SLOTS,
  extractContent,
  groupItems,
  sampleContent,
} from '@livesites/templates/site';
import { findNode, isConnectedKind, walkNodes } from '@livesites/design/site';
import { applySiteChanges } from './index';
import { linkNotDrawn, notDrawn } from './not-drawn';

const links = { formHref: (code: string) => `https://liveplanner.app/form/${code}` };
const apply = (changes: SiteChange[]) =>
  applySiteChanges(
    { id: 't1', name: 'Site', elements: [] },
    [{ op: 'start', blank: true }, { op: 'add_page', title: 'Work', route: '/work' }, ...changes],
    { links },
  );
function run(changes: SiteChange[]) {
  const out = apply(changes);
  if ('refusal' in out) throw new Error(out.refusal.message);
  const site = out.tab.site!;
  const section = site.sections.at(-1)!;
  return { site, section, last: out.lines.at(-1)!, items: extractContent(section.root).items };
}
const work = (item: object, variant = 'work.grid'): SiteChange => ({
  op: 'add_section',
  page: '/work',
  variant,
  content: { items: [item] },
});

describe('a project’s link', () => {
  it('is taken by add_section, fill_section and add_item, a page by its ref', () => {
    const { site, items, last } = run([work({ title: 'House', link: { page: '/' } })]);
    expect(items![0]!.link).toEqual({ kind: 'page', pageId: site.pages[0]!.id });
    expect(last).not.toContain('does not draw');
    const more = run([
      work({ title: 'House' }),
      {
        op: 'fill_section',
        section: '@new',
        content: { items: [{ title: 'Barn', link: { url: 'https://a.example' } }] },
      },
      { op: 'add_item', section: '@new', content: { title: 'Mill', link: { url: '/work' } } },
    ]);
    expect(more.items!.map((i) => i.link)).toEqual([
      { kind: 'url', url: 'https://a.example' },
      { kind: 'url', url: '/work' },
    ]);
  });

  it('may name a place on the page, the section just added', () => {
    const { section, items } = run([
      work({ title: 'House' }),
      work({ title: 'Barn', link: { section: '@new' } }),
    ]);
    expect(items![0]!.link).toMatchObject({ kind: 'section' });
    expect(items![0]!.link).not.toMatchObject({ sectionId: section.id });
  });

  it('is refused when it is no address a site would link to', () => {
    for (const url of ['javascript:alert(1)', '//evil.example', '/\\evil.example', '/a\tb'])
      expect(apply([work({ title: 'House', link: { url } })]), url).toMatchObject({
        refusal: { code: 'invalid_change', change: 2 },
      });
  });
});

describe('what a layout can’t draw', () => {
  it('is said by add_section, fill_section and add_item', () => {
    const button = { text: 'View', url: 'https://a.example' };
    const said = /; work\.grid does not draw: items' button \(give a project link instead\)$/;
    expect(run([work({ title: 'House', button })]).last).toMatch(said);
    expect(
      run([
        work({ title: 'House' }),
        { op: 'fill_section', section: '@new', content: { items: [{ title: 'Barn', button }] } },
      ]).last,
    ).toMatch(said);
    expect(
      run([
        work({ title: 'House' }),
        { op: 'add_item', section: '@new', content: { title: 'Barn', button } },
      ]).last,
    ).toMatch(said);
    expect(
      run([
        {
          op: 'add_section',
          page: '/work',
          variant: 'features.cards',
          content: { items: [{ title: 'Fast', link: { url: 'https://a.example' } }] },
        },
      ]).last,
    ).toMatch(/; features\.cards does not draw: items' link$/);
  });

  it('is said by set_node for a link on a picture, and not on the project', () => {
    const grid = work({ title: 'House' });
    const base = run([grid]);
    expect(base.section.kind).toBe('work');
    const at = (pick: (s: typeof base.section) => string) => {
      const start = applySiteChanges(
        { id: 't1', name: 'Site', elements: [], site: base.site },
        [
          {
            op: 'set_node',
            section: base.section.id,
            node: pick(base.section),
            props: { link: { url: 'https://a.example' } },
          },
        ],
        { links },
      );
      if ('refusal' in start) throw new Error(start.refusal.message);
      return start.lines[0]!;
    };
    const item = groupItems(base.section.root)[0]!;
    expect(at(() => item.id)).not.toContain('draws no link');
    const picture = item.children!.find((n) => n.name === SLOTS.itemImage)!;
    expect(findNode(base.section.root, picture.id)).toBeTruthy();
    expect(at(() => picture.id)).toMatch(/draws no link: set it on the project \(node \S+\)$/);
  });

  it('counts items with no room, and names a section’s own part and a list', () => {
    const add = (variant: string, content: object): SiteChange => ({
      op: 'add_section',
      page: '/work',
      variant,
      content,
    });
    expect(run([add('hero.split', { heading: 'Hi', items: [{ title: 'One' }] })]).last).toMatch(
      /; hero\.split does not draw: 1 of its items$/,
    );
    expect(
      run([add('work.grid', { note: 'Small print', items: [{ title: 'One' }] })]).last,
    ).toMatch(/; work\.grid does not draw: note$/);
    const points = (list: string[]) =>
      run([add('work.grid', { items: [{ title: 'One', points: list }] })]).last;
    expect(points(['Oak'])).toMatch(/; work\.grid does not draw: items' points$/);
    expect(points([])).not.toContain('does not draw');
  });

  it('is nothing for a footer column’s text, drawn as its lines, or a section with no layout', () => {
    const footer = SECTION_VARIANTS.find((v) => v.id === 'footer.columns')!;
    expect(notDrawn(footer, { items: [{ title: 'Visit', text: 'Mill Lane\nYork' }] })).toBe('');
    expect(notDrawn(undefined, { heading: 'Hi' })).toBe('');
  });

  it('is said by set_node outside a project too, and never for a button', () => {
    const { section } = run([
      {
        op: 'add_section',
        page: '/work',
        variant: 'hero.split',
        content: { heading: 'Hi', buttons: [{ text: 'Go' }] },
      },
    ]);
    const named = (name: string) => [...walkNodes(section.root)].find((n) => n.name === name)!;
    expect(linkNotDrawn('hero', section.root, named(SLOTS.heading))).toBe(
      '; a text here draws no link',
    );
    expect(linkNotDrawn('hero', section.root, named(SLOTS.button))).toBe('');
  });

  it('is nothing for a layout’s own sample', () => {
    for (const v of SECTION_VARIANTS) {
      if (isConnectedKind(v.kind) || v.kind === 'concept') continue;
      const { title, meta, link } = sampleContent(v.kind).items?.[0] ?? {};
      const items = title ? [{ title, ...(meta ? { meta } : {}), ...(link ? { link } : {}) }] : [];
      const { heading } = sampleContent(v.kind);
      const said = notDrawn(v, {
        ...(heading ? { heading } : {}),
        ...(items.length ? { items } : {}),
      });
      // A layout may leave a part out by design; it is then named, never wrongly blamed on a field not given.
      expect(said ?? '', v.id).not.toMatch(/link|button|image|icon|points/);
    }
  });
});

describe('a sheet’s section', () => {
  it('is refused Reminders by swap_section, naming the layouts it takes', () => {
    const connect = (sheet?: string): SiteChange[] => [
      { op: 'add_section', page: '/work', variant: 'cards.connected' },
      {
        op: 'connect',
        section: '@new',
        source: { itemId: 'plan1', name: 'Team', show: 'grid', ...(sheet ? { sheet } : {}) },
      },
      { op: 'swap_section', section: '@new', variant: 'cards.checklist' },
    ];
    const refused = apply(connect('s1'));
    expect(refused).toMatchObject({ refusal: { code: 'not_allowed', change: 4 } });
    expect('refusal' in refused && refused.refusal.message).toMatch(/cards\.list/);
    expect(run(connect()).section.variant).toBe('cards.checklist');
  });
});
