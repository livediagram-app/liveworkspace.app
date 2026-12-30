// Agents' site changes (docs/specs/024-agents/site-for-agents.md "change_site"): each change does what the editor's
// own edit does, a batch is one outcome, and a refusal names its change and writes nothing.
import { describe, expect, it } from 'vitest';
import type { Tab } from '@livesites/design';
import {
  SITE_HEADER,
  SITE_LIMITS,
  findNode,
  resolveProps,
  sectionsOf,
  walkNodes,
  type Site,
} from '@livesites/design/site';
import { SLOTS, extractContent, groupItems, itemLabel } from '@livesites/templates/site';
import type { SiteChange } from '@livesites/api-schema';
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
  it('adds a hero’s paragraph and button, moves a button by place, and stops at three', () => {
    const { site, lines } = run([
      { op: 'start', blank: true },
      { op: 'add_section', page: 1, variant: 'hero.split' },
      {
        op: 'add_item',
        section: '@new',
        group: 'paragraphs',
        item: 1,
        content: { text: 'Open on Saturdays too.' },
      },
      {
        op: 'add_item',
        section: '@new',
        group: 'buttons',
        content: { button: { text: 'Call Us' } },
      },
      { op: 'move_item', section: '@new', group: 'buttons', item: 3, to: 1 },
    ]);
    const s = site.sections.find((x) => x.kind === 'hero')!;
    expect(groupItems(s.root, 'paragraphs').map((n) => n.props.text)[1]).toBe(
      'Open on Saturdays too.',
    );
    expect(groupItems(s.root, 'buttons').map((n) => n.props.text)[0]).toBe('Call Us');
    expect(lines.some((l) => /\(paragraph 2 of 2\)$/.test(l))).toBe(true);
    expect(lines.some((l) => /\(button 3 of 3\)$/.test(l))).toBe(true);
    const past = applySiteChanges(
      withSite(site),
      [{ op: 'add_item', section: s.id, group: 'buttons' }],
      { links },
    );
    expect(past).toMatchObject({ refusal: { code: 'limit' } });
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

describe('items: what each refusal and line says', () => {
  const pricing = () =>
    run([
      { op: 'start', blank: true, name: 'Fieldwork' },
      { op: 'add_section', page: 1, variant: 'pricing.cards' },
    ]).site;
  const sectionOfKind = (site: Site, kind: string) => site.sections.find((s) => s.kind === kind)!;
  /** The site with one section changed. */
  const edit = (site: Site, id: string, f: (s: Site['sections'][number]) => void): Site => {
    const next = structuredClone(site);
    f(next.sections.find((s) => s.id === id)!);
    return next;
  };
  const noVariant = (site: Site, id: string) =>
    edit(site, id, (s) => {
      delete s.variant;
    });
  const refusal = (site: Site, changes: unknown[]) => {
    const out = applySiteChanges(withSite(site), changes as SiteChange[], { links });
    if (!('refusal' in out)) throw new Error(`not refused: ${out.lines.join(' | ')}`);
    return out.refusal;
  };
  /** The section's items with no words at all. */
  const wordless = (site: Site, id: string) =>
    edit(site, id, (s) => {
      for (const n of walkNodes(s.root)) {
        if (n.props.text !== undefined) n.props.text = '';
        if (n.props.alt !== undefined) n.props.alt = '';
      }
    });
  /** The section with its tree padded to the most nodes a section holds. */
  const full = (site: Site, id: string) =>
    edit(site, id, (s) => {
      s.root.children = [
        ...(s.root.children ?? []),
        ...Array.from({ length: SITE_LIMITS.nodes }, (_, i) => ({
          id: `pad${i}`,
          type: 'text' as const,
          props: { text: 'x' },
        })),
      ];
    });
  const contact = () =>
    run([
      { op: 'start', blank: true },
      { op: 'add_section', page: 1, variant: 'contact.form' },
    ]).site;

  it('names the kind when a section has no layout, and counts its most and fewest', () => {
    const site = pricing();
    const id = sectionOfKind(site, 'pricing').id;
    const bare = noVariant(site, id);
    const over = refusal(bare, [
      { op: 'add_item', section: id },
      { op: 'add_item', section: id },
    ]);
    expect(over).toMatchObject({ code: 'limit', change: 1 });
    expect(over.message).toMatch(/^pricing shows 4 plans at most; it has 4\./);
    expect(
      refusal(bare, [
        { op: 'add_item', section: id },
        { op: 'duplicate_item', section: id, item: 1 },
      ]).message,
    ).toBe('pricing shows 4 plans at most; it has 4.');
    const few = refusal(noVariant(wordless(site, id), id), [
      { op: 'remove_item', section: id, item: 1 },
      { op: 'remove_item', section: id, item: 1 },
      { op: 'remove_item', section: id, item: 1 },
    ]);
    expect(few.message).toBe('pricing keeps 1 plan at least.');
  });

  it('says one when a layout shows one, on add and on duplicate', () => {
    const site = run([
      { op: 'start', blank: true },
      { op: 'add_section', page: 1, variant: 'testimonials.single' },
    ]).site;
    const id = sectionOfKind(site, 'testimonials').id;
    expect(refusal(site, [{ op: 'add_item', section: id }]).message).toMatch(
      /^testimonials\.single shows 1 quote at most; it has 1\./,
    );
    expect(refusal(site, [{ op: 'duplicate_item', section: id, item: 1 }]).message).toBe(
      'testimonials.single shows 1 quote at most; it has 1.',
    );
  });

  it('refuses a duplicate past the layout’s most', () => {
    const site = pricing();
    const id = sectionOfKind(site, 'pricing').id;
    const out = refusal(site, [
      { op: 'add_item', section: id },
      { op: 'duplicate_item', section: id, item: 2 },
    ]);
    expect(out).toMatchObject({ code: 'limit', change: 1 });
    expect(out.message).toBe('pricing.cards shows 4 plans at most; it has 4.');
  });

  it('refuses an add or a duplicate that would pass the nodes a section holds', () => {
    const site = pricing();
    const id = sectionOfKind(site, 'pricing').id;
    const packed = full(site, id);
    expect(refusal(packed, [{ op: 'add_item', section: id }])).toMatchObject({
      code: 'limit',
      message: `Section ${id} has no room for another plan.`,
    });
    expect(refusal(packed, [{ op: 'duplicate_item', section: id, item: 1 }])).toMatchObject({
      code: 'limit',
      message: `Section ${id} has no room for another plan.`,
    });
    const form = contact();
    const formId = sectionOfKind(form, 'contact').id;
    expect(
      refusal(full(form, formId), [{ op: 'add_item', section: formId, group: 'fields' }]),
    ).toMatchObject({ code: 'limit', message: `Section ${formId} has no room for another field.` });
  });

  it('names the lists of a section with no items: its paragraphs and buttons', () => {
    const site = run([
      { op: 'start', blank: true },
      { op: 'add_section', page: 1, variant: 'hero.split' },
    ]).site;
    const id = sectionOfKind(site, 'hero').id;
    for (const op of ['add_item', 'remove_item', 'move_item', 'duplicate_item']) {
      const change = { op, section: id, item: 1, to: 1 };
      const lists =
        /has no items\. paragraphs: 1 \S+ "[^"]+"; buttons: 1 \S+ "[^"]+", 2 \S+ "[^"]+"\.$/;
      expect(refusal(site, [change]).message).toMatch(lists);
      expect(refusal(noVariant(site, id), [change]).message).toMatch(lists);
    }
    // An add that names no item reaches the section's own refusal.
    expect(refusal(site, [{ op: 'add_item', section: id }]).message).toMatch(/\(hero\.split\)/);
    expect(refusal(noVariant(site, id), [{ op: 'add_item', section: id }]).message).toMatch(
      /\(hero\) has no items to add to/,
    );
  });

  it('refuses a group that is none of items, fields, paragraphs and buttons', () => {
    const site = pricing();
    const id = sectionOfKind(site, 'pricing').id;
    expect(refusal(site, [{ op: 'add_item', section: id, group: 'rows' }])).toMatchObject({
      code: 'invalid_change',
      message: expect.stringMatching(/^group is items/),
    });
  });

  it('refuses a field’s content that is not a label and a kind', () => {
    const site = contact();
    const id = sectionOfKind(site, 'contact').id;
    const add = (content: unknown) =>
      refusal(site, [{ op: 'add_item', section: id, group: 'fields', content }]);
    expect(add('Budget').message).toBe('A field’s content is { title, meta }.');
    expect(add({ title: '  ' }).message).toMatch(/^content\.title is the field’s label/);
    expect(add({ title: 5 }).message).toMatch(/^content\.title is the field’s label/);
    expect(add({ title: 'x'.repeat(121) }).message).toMatch(/^content\.title is the field’s label/);
    expect(add({ meta: 'date' }).message).toMatch(/^content\.meta is the field’s kind/);
    const ok = run(
      [
        { op: 'add_item', section: id, group: 'fields', content: { meta: 'email' } },
        { op: 'add_item', section: id, group: 'fields', content: { title: 'Budget' } },
        { op: 'add_item', section: id, group: 'fields', content: null as never },
      ],
      withSite(site),
    );
    expect(groupItems(sectionOfKind(ok.site, 'contact').root, 'fields')).toHaveLength(
      groupItems(sectionOfKind(site, 'contact').root, 'fields').length + 3,
    );
  });

  it('asks for the item, listing the section’s, with a place for one that has no words', () => {
    const site = pricing();
    const id = sectionOfKind(site, 'pricing').id;
    for (const item of [undefined, '']) {
      const out = refusal(site, [{ op: 'remove_item', section: id, item }]);
      expect(out.code).toBe('invalid_change');
      expect(out.message).toMatch(
        /^Name the item: its node id or its place\. items: 1 \S+ "Starter"/,
      );
    }
    const bare = refusal(wordless(site, id), [{ op: 'move_item', section: id, to: 1 }]);
    expect(bare.message).toMatch(
      /^Name the item: its node id or its place\. items: 1 \S+, 2 \S+, 3 \S+; paragraphs: 1 \S+\.$/,
    );
  });

  it('writes a removed item with no words as its noun alone', () => {
    const site = pricing();
    const id = sectionOfKind(site, 'pricing').id;
    const out = run([{ op: 'remove_item', section: id, item: 2 }], withSite(wordless(site, id)));
    expect(out.lines[0]).toMatch(/\(plan\)$/);
  });

  it('refuses @new before any item was added, a place past the end, and a list the section lacks', () => {
    const site = pricing();
    const id = sectionOfKind(site, 'pricing').id;
    expect(refusal(site, [{ op: 'move_item', section: id, item: '@new', to: 1 }])).toMatchObject({
      code: 'node_unknown',
      message: 'No item was added before this change.',
    });
    expect(refusal(site, [{ op: 'remove_item', section: id, item: 9 }])).toMatchObject({
      code: 'node_unknown',
      message: expect.stringMatching(/^Section \S+ has 3 plans: items: 1 /),
    });
    expect(
      refusal(site, [{ op: 'remove_item', section: id, item: 1, group: 'fields' }]),
    ).toMatchObject({
      code: 'not_allowed',
      message: expect.stringMatching(/has no fields\. items: 1 /),
    });
  });

  it('refuses a node that is an item of the other group', () => {
    const site = contact();
    const section = sectionOfKind(site, 'contact');
    const detail = groupItems(section.root)[0]!;
    expect(
      refusal(site, [{ op: 'remove_item', section: section.id, item: detail.id, group: 'fields' }]),
    ).toMatchObject({ code: 'node_unknown', message: expect.stringMatching(/^No item "/) });
  });
});
