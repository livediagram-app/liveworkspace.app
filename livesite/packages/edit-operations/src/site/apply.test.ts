// Agents' site changes (docs/specs/024-agents/site-for-agents.md "change_site"): each change does what the editor's
// own edit does, a batch is one outcome, and a refusal names its change and writes nothing.
import { describe, expect, it } from 'vitest';
import type { Tab } from '@livesite/design';
import {
  SITE_HEADER,
  findNode,
  resolveProps,
  sectionsOf,
  walkNodes,
  type Site,
} from '@livesite/design/site';
import { SLOTS, extractContent, groupItems, itemLabel } from '@livesite/templates/site';
import type { SiteChange } from '@livesite/api-schema';
import { applySiteChanges, parseSiteRequest, siteChecks, sitePageLines } from './index';

const links = { formHref: (code: string) => `https://liveplanner.app/form/${code}` };
const blankTab = (): Tab => ({ id: 't1', name: 'Site', elements: [] });

function run(changes: SiteChange[], tab: Tab = blankTab()) {
  const out = applySiteChanges(tab, changes, { links });
  if ('refusal' in out) throw new Error(`${out.refusal.code}: ${out.refusal.message}`);
  return { site: out.tab.site!, lines: out.lines, tab: out.tab };
}

const withSite = (site: Site): Tab => ({ ...blankTab(), site });

const bakery = () => run([{ op: 'start', template: 'bakery' }]);

describe('start', () => {
  it('starts a template, a blank site, and refuses a second start without replace', () => {
    const { site, lines } = bakery();
    expect(site.pages.length).toBeGreaterThan(1);
    expect(lines[0]).toMatch(/^\+ site from template bakery/);
    const blank = run([{ op: 'start', blank: true, name: 'Harbour Lights' }]).site;
    expect(blank.settings.name).toBe('Harbour Lights');
    const again = applySiteChanges(withSite(site), [{ op: 'start', blank: true }], {
      links,
    });
    expect(again).toMatchObject({ refusal: { code: 'has_site', change: 0 } });
    const replaced = run([{ op: 'start', blank: true, replace: true }], withSite(site));
    expect(replaced.site.pages).toHaveLength(1);
  });

  it('takes the Blank Site by its listed id, and the fork kinds as aliases', () => {
    const blank = run([{ op: 'start', template: 'blank', name: 'Harbour Lights' }]);
    expect(blank.lines[0]).toMatch(/^\+ site blank "Harbour Lights"/);
    expect(blank.site.pages).toHaveLength(1);
    const blog = run([{ op: 'start', template: 'wireframe-blog' }]);
    expect(blog.lines[0]).toMatch(/^\+ site from template journal/);
  });

  it('names the templates for an unknown one, and needs a site for every other change', () => {
    const out = applySiteChanges(blankTab(), [{ op: 'start', template: 'zoo' }], { links });
    expect(out).toMatchObject({ refusal: { code: 'template_unknown' } });
    expect('refusal' in out && out.refusal.message).toMatch(/bakery/);
    const none = applySiteChanges(blankTab(), [{ op: 'add_page', title: 'Menu' }], { links });
    expect(none).toMatchObject({ refusal: { code: 'no_site' } });
  });
});

describe('pages', () => {
  it('adds a page with its sections in one change, and names it @new after', () => {
    const { site, lines } = run([
      { op: 'start', blank: true },
      {
        op: 'add_page',
        title: 'Our Story',
        sections: [
          {
            variant: 'hero.split',
            // A button may link to the page it is added with.
            content: {
              heading: 'Baked before dawn',
              buttons: [{ text: 'Read on', page: '/our-story' }],
            },
          },
        ],
      },
      { op: 'add_section', page: '@new', variant: 'faq.list' },
      { op: 'set_page', page: '/our-story', nav: false, description: 'Who we are' },
    ]);
    const page = site.pages.find((p) => p.route === '/our-story')!;
    expect(page.nav).toBe(false);
    expect(page.seo?.description).toBe('Who we are');
    const own = sectionsOf(site, page.id);
    expect(own.map((s) => s.variant)).toEqual(['hero.split', 'faq.list']);
    expect(extractContent(own[0]!.root).heading).toBe('Baked before dawn');
    expect(extractContent(own[0]!.root).buttons?.[0]?.link).toEqual({
      kind: 'page',
      pageId: page.id,
    });
    expect(lines[1]).toMatch(/^\+ page \S+ \/our-story "Our Story", 1 section$/);
  });

  it('checks routes with the model’s words, moves the home page, and keeps the last page', () => {
    const start = bakery().site;
    const tab = withSite(start);
    const bad = applySiteChanges(tab, [{ op: 'add_page', title: 'X', route: '/Bad Route' }], {
      links,
    });
    expect(bad).toMatchObject({ refusal: { code: 'route_invalid', change: 0 } });
    const second = start.pages[1]!;
    const { site } = run([{ op: 'set_page', page: second.id, home: true }], tab);
    expect(site.pages.find((p) => p.id === second.id)!.route).toBe('/');
    expect(site.pages.filter((p) => p.route === '/')).toHaveLength(1);
    const one = run([{ op: 'start', blank: true }]).site;
    const last = applySiteChanges(withSite(one), [{ op: 'remove_page', page: 1 }], {
      links,
    });
    expect(last).toMatchObject({ refusal: { code: 'not_allowed' } });
  });

  it('names a page by route, place or title, and lists the pages for one it cannot find', () => {
    const tab = withSite(bakery().site);
    const out = applySiteChanges(tab, [{ op: 'move_page', page: 'Nowhere', to: 1 }], { links });
    expect(out).toMatchObject({ refusal: { code: 'page_unknown' } });
    expect('refusal' in out && out.refusal.message).toMatch(/Pages: 1 \/ /);
  });
});

describe('sections', () => {
  it('replaces the header with a header variant, keeping its words', () => {
    const start = bakery().site;
    const own = start.sections.find((s) => s.pageId === SITE_HEADER)!;
    const brand = extractContent(own.root).brand;
    const other = own.variant === 'header.bar' ? 'header.centred' : 'header.bar';
    const { site, lines } = run([{ op: 'add_section', variant: other }], withSite(start));
    const header = site.sections.filter((s) => s.pageId === SITE_HEADER);
    expect(header).toHaveLength(1);
    expect(extractContent(header[0]!.root).brand).toBe(brand);
    expect(lines[0]).toMatch(/as the header, its words kept/);
  });

  it('swaps, fills, moves and removes; refuses the header’s removal', () => {
    const start = bakery().site;
    const home = start.pages[0]!;
    const first = sectionsOf(start, home.id)[0]!;
    const { site } = run(
      [
        { op: 'swap_section', section: first.id },
        { op: 'fill_section', section: first.id, content: { heading: 'Fresh every morning' } },
        { op: 'move_section', section: first.id, to: 2 },
      ],
      withSite(start),
    );
    const moved = sectionsOf(site, home.id);
    expect(moved[1]!.id).toBe(first.id);
    expect(moved[1]!.variant).not.toBe(first.variant);
    expect(extractContent(moved[1]!.root).heading).toBe('Fresh every morning');
    const header = applySiteChanges(withSite(site), [{ op: 'remove_section', section: 'header' }], {
      links,
    });
    expect(header).toMatchObject({ refusal: { code: 'not_allowed' } });
  });

  it('refuses an unknown variant naming its kind’s variants', () => {
    const tab = withSite(bakery().site);
    const out = applySiteChanges(tab, [{ op: 'add_section', page: 1, variant: 'hero.nope' }], {
      links,
    });
    expect(out).toMatchObject({ refusal: { code: 'variant_unknown' } });
    expect('refusal' in out && out.refusal.message).toMatch(/hero\.split/);
  });
});

describe('items', () => {
  // A page holding one Pricing Cards section and one contact form, to change the items of.
  const pricing = () =>
    run([
      { op: 'start', blank: true, name: 'Fieldwork' },
      { op: 'add_section', page: 1, variant: 'pricing.cards' },
    ]);
  const plans = (site: Site, id: string) => {
    const s = site.sections.find((x) => x.id === id)!;
    return groupItems(s.root).map(itemLabel);
  };

  it('adds after an item by place, duplicates, moves and removes, each in a line', () => {
    const { site } = pricing();
    const id = site.sections.find((s) => s.kind === 'pricing')!.id;
    const out = run(
      [
        { op: 'add_item', section: id, item: 1, content: { title: 'Weekend', meta: '£40' } },
        { op: 'move_item', section: id, item: '@new', to: 4 },
        { op: 'remove_item', section: id, item: 1 },
        { op: 'duplicate_item', section: id, item: 3 },
      ],
      withSite(site),
    );
    expect(plans(out.site, id)).toEqual(['Standard', 'Complete', 'Weekend', 'Weekend']);
    expect(out.lines[0]).toMatch(/^\+ item \S+ in \S+ \(plan 2 of 4\)$/);
    expect(out.lines[1]).toMatch(/to place 4 of 4$/);
    expect(out.lines[2]).toMatch(/\(plan "Starter"\)$/);
    expect(out.lines[3]).toMatch(/a copy of/);
  });

  it('names an item by a node inside it', () => {
    const { site } = pricing();
    const section = site.sections.find((s) => s.kind === 'pricing')!;
    const third = groupItems(section.root)[2]!;
    const title = third.children![0]!.children![0]!;
    const out = run(
      [{ op: 'move_item', section: section.id, item: title.id, to: 1 }],
      withSite(site),
    );
    expect(plans(out.site, section.id)[0]).toBe('Complete');
  });

  it('refuses past the layout’s most and fewest, and a section with no items', () => {
    const { site } = pricing();
    const id = site.sections.find((s) => s.kind === 'pricing')!.id;
    const full = applySiteChanges(
      withSite(site),
      [
        { op: 'add_item', section: id },
        { op: 'add_item', section: id },
      ],
      { links },
    );
    expect(full).toMatchObject({ refusal: { code: 'limit', change: 1 } });
    expect('refusal' in full && full.refusal.message).toMatch(/4 plans at most/);
    const few = applySiteChanges(
      withSite(site),
      [
        { op: 'remove_item', section: id, item: 1 },
        { op: 'remove_item', section: id, item: 1 },
        { op: 'remove_item', section: id, item: 1 },
      ],
      { links },
    );
    expect(few).toMatchObject({ refusal: { code: 'limit', change: 2 } });
    const hero = run([{ op: 'add_section', page: 1, variant: 'hero.split' }], withSite(site));
    const none = applySiteChanges(
      withSite(hero.site),
      [{ op: 'add_item', section: hero.site.sections.find((x) => x.kind === 'hero')!.id }],
      { links },
    );
    expect(none).toMatchObject({ refusal: { code: 'not_allowed' } });
    const unknown = applySiteChanges(
      withSite(site),
      [{ op: 'remove_item', section: id, item: 'nope' }],
      { links },
    );
    expect(unknown).toMatchObject({ refusal: { code: 'node_unknown' } });
    expect('refusal' in unknown && unknown.refusal.message).toMatch(/1 \S+ "Starter"/);
  });

  it('adds a field to a contact form', () => {
    const { site } = run([
      { op: 'start', blank: true },
      { op: 'add_section', page: 1, variant: 'contact.form' },
      {
        op: 'add_item',
        section: '@new',
        group: 'fields',
        content: { title: 'Budget', meta: 'select' },
      },
    ]);
    const s = site.sections.find((x) => x.kind === 'contact')!;
    const fields = groupItems(s.root, 'fields');
    expect(fields.at(-1)!.props).toMatchObject({ text: 'Budget', fieldKind: 'select' });
  });
});

describe('nodes and breakpoints', () => {
  it('writes the base at Desktop, an override at Phone, and resets it to Desktop', () => {
    const start = bakery().site;
    const section = sectionsOf(start, start.pages[0]!.id)[0]!;
    const heading = [...walkNodes(section.root)].find((n) => n.name === SLOTS.heading)!;
    const tab = withSite(start);
    const set = run(
      [
        { op: 'set_node', section: section.id, node: heading.id, props: { text: 'Hello' } },
        {
          op: 'set_node',
          section: section.id,
          node: heading.id,
          props: { textStyle: 'h3' },
          at: 'phone',
        },
      ],
      tab,
    ).site;
    const node = findNode(set.sections.find((s) => s.id === section.id)!.root, heading.id)!;
    expect(node.props.text).toBe('Hello');
    expect(resolveProps(node, 'phone').textStyle).toBe('h3');
    const reset = run(
      [
        {
          op: 'reset_node',
          section: section.id,
          node: heading.id,
          at: 'phone',
          keys: ['textStyle'],
        },
      ],
      withSite(set),
    ).site;
    expect(
      findNode(reset.sections.find((s) => s.id === section.id)!.root, heading.id)!.overrides,
    ).toBeUndefined();
  });

  it('refuses a prop the model does not know or a value its reader drops', () => {
    const start = bakery().site;
    const section = sectionsOf(start, start.pages[0]!.id)[0]!;
    const tab = withSite(start);
    const unknown = applySiteChanges(
      tab,
      [{ op: 'set_node', section: section.id, node: section.root.id, props: { colour: 'red' } }],
      { links },
    );
    expect(unknown).toMatchObject({ refusal: { code: 'prop_invalid' } });
    const off = applySiteChanges(
      tab,
      [{ op: 'set_node', section: section.id, node: section.root.id, props: { columns: 9 } }],
      { links },
    );
    expect(off).toMatchObject({ refusal: { code: 'prop_invalid' } });
    expect('refusal' in off && off.refusal.message).toMatch(/1 to 6/);
  });
});

describe('theme and settings', () => {
  it('applies a preset then a colour, and says what fails contrast', () => {
    const { site, lines } = run(
      [
        { op: 'theme', preset: 'night', darkMode: 'system' },
        { op: 'theme', palette: { muted: '#222222' } },
      ],
      withSite(bakery().site),
    );
    expect(site.theme.darkMode).toBe('system');
    expect(site.theme.palette.muted).toBe('#222222');
    expect(lines[0]).toMatch(/Night theme/);
    expect(siteChecks(site).some((c) => c.startsWith('contrast: Muted Text'))).toBe(true);
    const fixed = run([{ op: 'theme', fixContrast: true }], withSite(site)).site;
    expect(siteChecks(fixed).filter((c) => c.startsWith('contrast'))).toEqual([]);
  });

  it('refuses a value off its list naming the list', () => {
    const out = applySiteChanges(withSite(bakery().site), [{ op: 'theme', shape: 'blobby' }], {
      links,
    });
    expect(out).toMatchObject({ refusal: { code: 'theme_invalid' } });
    expect('refusal' in out && out.refusal.message).toMatch(/square, soft, round/);
  });
});

describe('connected content', () => {
  it('connects an Articles section with its post page, then disconnects it to its own words', () => {
    const start: Site = run([{ op: 'start', blank: true }]).site;
    const { site, lines } = run(
      [
        {
          op: 'add_section',
          page: 1,
          variant: 'articles.connected',
          content: { heading: 'Journal' },
        },
        {
          op: 'connect',
          section: '@new',
          source: { itemId: 'doc_123', name: 'Journal', show: 'grid', count: 6 },
          postsUnder: '/journal',
        },
      ],
      withSite(start),
    );
    const section = site.sections.find((s) => s.kind === 'articles')!;
    expect(section.source).toMatchObject({ app: 'livedocuments', itemId: 'doc_123', show: 'grid' });
    expect(site.pages.some((p) => p.route === '/journal/[slug]')).toBe(true);
    expect(lines[1]).toMatch(/for its posts/);
    const off = run([{ op: 'disconnect', section: section.id }], withSite(site)).site;
    const now = off.sections.find((s) => s.id === section.id)!;
    expect(now.source).toBeUndefined();
    expect(extractContent(now.root).heading).toBe('Journal');
  });

  it('refuses a source missing what its kind needs', () => {
    const start = run([
      { op: 'start', blank: true },
      { op: 'add_section', page: 1, variant: 'form.connected' },
    ]).site;
    const out = applySiteChanges(
      withSite(start),
      [
        {
          op: 'connect',
          section: start.sections.find((s) => s.kind === 'form')!.id,
          source: { itemId: 'p1' },
        },
      ],
      { links },
    );
    expect(out).toMatchObject({ refusal: { code: 'source_invalid' } });
  });
});

describe('the batch', () => {
  it('stops at a refusal, naming the change, and the tab is unchanged', () => {
    const tab = withSite(bakery().site);
    const out = applySiteChanges(
      tab,
      [
        { op: 'add_page', title: 'Menu Two' },
        { op: 'remove_section', section: 'nope' },
      ],
      { links },
    );
    expect(out).toMatchObject({ refusal: { code: 'section_unknown', change: 1 } });
    expect(tab.site!.pages.some((p) => p.title === 'Menu Two')).toBe(false);
  });

  it('reads the body strictly and lists each page', () => {
    expect(parseSiteRequest({ changes: [] })).toMatchObject({
      refusal: { code: 'invalid_request' },
    });
    expect(parseSiteRequest({ changes: [{ op: 'paint' }] })).toMatchObject({
      refusal: { code: 'invalid_change', change: 0 },
    });
    const site = bakery().site;
    expect(sitePageLines(site)[0]).toMatchObject({ place: 1, route: '/', home: true });
  });
});
