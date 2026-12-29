// Each change's own words and each refusal (docs/specs/024-agents/site-for-agents.md "change_site"): what a change
// says it did, and what it names when it will not.
import { describe, expect, it } from 'vitest';
import type { Tab } from '@livesites/design';
import {
  SITE_FOOTER,
  SITE_HEADER,
  SITE_LIMITS,
  sectionsOf,
  type Site,
} from '@livesites/design/site';
import { extractContent, sectionItemGroups } from '@livesites/templates/site';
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

/** The refusal a batch ends in. */
function refused(changes: unknown[], tab: Tab) {
  const out = applySiteChanges(tab, changes as SiteChange[], { links });
  if (!('refusal' in out)) throw new Error(`not refused: ${out.lines.join(' | ')}`);
  return out.refusal;
}

const bakery = () => run([{ op: 'start', template: 'bakery' }]).site;
const blank = () => run([{ op: 'start', blank: true }]).site;
const bakeryTab = () => withSite(bakery());
const blankSiteTab = () => withSite(blank());

describe('the batch', () => {
  it('leaves a tab with no site as it was when no change is given', () => {
    const tab = blankTab();
    expect(applySiteChanges(tab, [], { links })).toEqual({ tab, lines: [] });
  });

  it('refuses an op it does not know, and passes an engine fault on', () => {
    expect(refused([{ op: 'paint' }], bakeryTab())).toMatchObject({
      code: 'invalid_change',
      message: 'No change "paint".',
      change: 0,
    });
    expect(() => applySiteChanges(bakeryTab(), [null as never], { links })).toThrow(TypeError);
  });
});

describe('start', () => {
  it('needs exactly one of template, blank and described', () => {
    for (const change of [
      { op: 'start' },
      { op: 'start', blank: true, template: 'bakery' },
      { op: 'start', blank: true, described: '{}' },
    ]) {
      expect(refused([change], blankTab())).toMatchObject({ code: 'invalid_change' });
    }
  });

  it('starts from the words Describe It drafted, on the template named or the first', () => {
    const reply = JSON.stringify({
      template: 'bakery',
      name: 'Pots & Co',
      pages: [{ key: 'home', title: 'Home', sections: [{ variant: 'hero.split', content: {} }] }],
    });
    const plain = run([{ op: 'start', described: reply }]);
    expect(plain.lines[0]).toMatch(/^\+ site described /);
    const based = run([{ op: 'start', described: reply, template: 'bakery' }]);
    expect(based.lines[0]).toMatch(/^\+ site described /);
    const blankBase = run([{ op: 'start', described: reply, template: 'blank' }]);
    expect(blankBase.site.pages.length).toBeGreaterThan(0);
  });

  it('refuses words that make no site', () => {
    for (const described of ['not json', '{"template":"nope"}', 5]) {
      expect(refused([{ op: 'start', described }], blankTab())).toMatchObject({
        code: 'described_unreadable',
      });
    }
  });

  it('names the site, trimmed to its limit, and takes the tab’s name for a blank one', () => {
    const named = run([{ op: 'start', template: 'bakery', name: '  Harbour Bakery  ' }]);
    expect(named.site.settings.name).toBe('Harbour Bakery');
    const long = run([{ op: 'start', blank: true, name: 'x'.repeat(200) }]);
    expect(long.site.settings.name).toHaveLength(SITE_LIMITS.nameLength);
    const fromTab = run([{ op: 'start', blank: true }]);
    expect(fromTab.site.settings.name).toBe('Harbour');
    expect(run([{ op: 'start', template: 'blank' }]).site.settings.name).toBe('Harbour');
    const unnamed = run([{ op: 'start', template: 'blank', name: '  ' }]);
    expect(unnamed.site.settings.name).toBe('Untitled Site');
  });
});

describe('add_page', () => {
  it('needs a title in words, within its limit, and a list of sections', () => {
    const tab = bakeryTab();
    expect(refused([{ op: 'add_page', title: '  ' }], tab).code).toBe('invalid_change');
    expect(refused([{ op: 'add_page', title: 5 }], tab).code).toBe('invalid_change');
    expect(refused([{ op: 'add_page', title: 'x'.repeat(200) }], tab).code).toBe('too_long');
    expect(refused([{ op: 'add_page', title: 'Menu', sections: 'hero.split' }], tab).code).toBe(
      'invalid_change',
    );
  });

  it('holds a number of sections and pages', () => {
    const tab = bakeryTab();
    const many = Array.from({ length: SITE_LIMITS.sections }, () => ({ variant: 'faq.list' }));
    expect(refused([{ op: 'add_page', title: 'Menu', sections: many }], tab).code).toBe('limit');
    let site = bakery();
    for (let i = site.pages.length; i < SITE_LIMITS.pages; i++)
      site = run([{ op: 'add_page', title: `Page ${i}` }], withSite(site)).site;
    expect(site.pages).toHaveLength(SITE_LIMITS.pages);
    expect(refused([{ op: 'add_page', title: 'One more' }], withSite(site)).code).toBe('limit');
    expect(refused([{ op: 'duplicate_page', page: 1 }], withSite(site)).code).toBe('limit');
  });

  it('takes a route, makes / the home page, places it, and keeps it out of the navigation', () => {
    const tab = bakeryTab();
    expect(refused([{ op: 'add_page', title: 'Menu', route: 5 }], tab).code).toBe('invalid_change');
    const routed = run(
      [{ op: 'add_page', title: 'Menu', route: '/our-menu', nav: false, at: 1 }],
      tab,
    );
    expect(routed.site.pages[0]!.route).toBe('/our-menu');
    expect(routed.site.pages[0]!.nav).toBe(false);
    const home = run([{ op: 'add_page', title: 'Start', route: '/' }], tab);
    expect(home.site.pages.filter((p) => p.route === '/')).toHaveLength(1);
    expect(home.site.pages.find((p) => p.title === 'Start')!.route).toBe('/');
    expect(refused([{ op: 'add_page', title: 'Menu', at: 0 }], tab).code).toBe('invalid_change');
    expect(refused([{ op: 'add_page', title: 'Menu', at: 1.5 }], tab).code).toBe('invalid_change');
  });

  it('puts a page at the end when its place is past it, and says how many sections it has', () => {
    const tab = blankSiteTab();
    const two = run(
      [
        {
          op: 'add_page',
          title: 'Menu',
          at: 99,
          sections: [{ variant: 'hero.split' }, { variant: 'faq.list' }],
        },
      ],
      tab,
    );
    expect(two.site.pages.at(-1)!.title).toBe('Menu');
    expect(two.lines[0]).toMatch(/, 2 sections$/);
    expect(run([{ op: 'add_page', title: 'Empty' }], tab).lines[0]).toMatch(/"Empty"$/);
  });

  it('keeps a header or footer off a page', () => {
    expect(
      refused(
        [{ op: 'add_page', title: 'Menu', sections: [{ variant: 'footer.simple' }] }],
        bakeryTab(),
      ).code,
    ).toBe('not_allowed');
    expect(
      refused(
        [{ op: 'add_page', title: 'Menu', sections: [{ variant: 'header.bar' }] }],
        bakeryTab(),
      ).code,
    ).toBe('not_allowed');
  });
});

describe('set_page', () => {
  const start = bakery();
  const second = () => start.pages[1]!;
  const bakeryTab = () => withSite(start);

  it('sets the title and route and says so', () => {
    const page = second();
    const { site, lines } = run(
      [{ op: 'set_page', page: page.id, title: ' New Title ', route: '/fresh' }],
      bakeryTab(),
    );
    const now = site.pages.find((p) => p.id === page.id)!;
    expect(now.title).toBe('New Title');
    expect(now.route).toBe('/fresh');
    expect(lines[0]).toBe(`~ page ${page.id} /fresh: title "New Title", route /fresh`);
  });

  it('refuses a title, route or description that will not do', () => {
    const tab = bakeryTab();
    const page = second().id;
    expect(refused([{ op: 'set_page', page, title: '' }], tab).code).toBe('invalid_change');
    expect(refused([{ op: 'set_page', page, route: 5 }], tab).code).toBe('invalid_change');
    expect(refused([{ op: 'set_page', page, route: '/Bad Route' }], tab).code).toBe(
      'route_invalid',
    );
    expect(refused([{ op: 'set_page', page: 1, route: '/home' }], tab).code).toBe('route_invalid');
    expect(refused([{ op: 'set_page', page, description: 'x'.repeat(400) }], tab).code).toBe(
      'too_long',
    );
    expect(refused([{ op: 'set_page', page, description: 5 }], tab).code).toBe('too_long');
    expect(refused([{ op: 'set_page', page }], tab).code).toBe('invalid_change');
    expect(refused([{ op: 'set_page' }], tab).code).toBe('invalid_change');
  });

  it('makes a page the home page by home: true or by the route /', () => {
    const page = second();
    for (const change of [
      { op: 'set_page', page: page.id, home: true },
      { op: 'set_page', page: page.id, route: '/' },
    ] as const) {
      const { site, lines } = run([change], bakeryTab());
      expect(site.pages.find((p) => p.id === page.id)!.route).toBe('/');
      expect(lines[0]).toMatch(/: home page$/);
    }
  });

  it('puts a page in or out of the navigation', () => {
    const page = second().id;
    const off = run([{ op: 'set_page', page, nav: false }], bakeryTab());
    expect(off.site.pages.find((p) => p.id === page)!.nav).toBe(false);
    expect(off.lines[0]).toMatch(/left out of the navigation$/);
    const on = run([{ op: 'set_page', page, nav: true }], withSite(off.site));
    expect(on.site.pages.find((p) => p.id === page)!.nav).toBeUndefined();
    expect(on.lines[0]).toMatch(/in the navigation$/);
  });

  it('sets, clears and hides the search settings', () => {
    const page = second().id;
    const set = run(
      [{ op: 'set_page', page, description: 'Fresh bread', noIndex: true }],
      bakeryTab(),
    );
    expect(set.site.pages.find((p) => p.id === page)!.seo).toEqual({
      description: 'Fresh bread',
      noIndex: true,
    });
    expect(set.lines[0]).toMatch(/search settings$/);
    const hidden = run([{ op: 'set_page', page, noIndex: true }], bakeryTab());
    expect(hidden.site.pages.find((p) => p.id === page)!.seo).toMatchObject({ noIndex: true });
    for (const cleared of [null, ''] as const) {
      const out = run(
        [{ op: 'set_page', page, description: cleared as never, noIndex: false }],
        withSite(set.site),
      );
      expect(out.site.pages.find((p) => p.id === page)!.seo?.description).toBeUndefined();
      expect(out.site.pages.find((p) => p.id === page)!.seo?.noIndex).toBeUndefined();
    }
  });
});

describe('move_page, duplicate_page and remove_page', () => {
  it('moves a page to a place, clamped to the last', () => {
    const start = bakery();
    const page = start.pages[0]!;
    const out = run([{ op: 'move_page', page: page.id, to: 99 }], withSite(start));
    expect(out.site.pages.at(-1)!.id).toBe(page.id);
    expect(out.lines[0]).toBe(`~ page ${page.id} ${page.route} to place ${start.pages.length}`);
    expect(refused([{ op: 'move_page', page: 1, to: 'last' }], withSite(start)).code).toBe(
      'invalid_change',
    );
  });

  it('duplicates a page with its sections, and holds the sections limit', () => {
    const start = bakery();
    const home = start.pages[0]!;
    const out = run([{ op: 'duplicate_page', page: home.id }], withSite(start));
    expect(out.site.pages).toHaveLength(start.pages.length + 1);
    expect(out.lines[0]).toMatch(new RegExp(`\\(a copy of ${home.route}\\)$`));
    const filler = Array.from({ length: SITE_LIMITS.sections }, (_, i) => ({
      ...start.sections.find((s) => s.pageId === home.id)!,
      id: `fill${i}`,
    }));
    const full: Site = { ...start, sections: [...start.sections, ...filler] };
    expect(refused([{ op: 'duplicate_page', page: home.id }], withSite(full)).code).toBe('limit');
  });

  it('removes a page, naming the home page it leaves', () => {
    const start = bakery();
    const home = start.pages[0]!;
    const out = run([{ op: 'remove_page', page: home.id }], withSite(start));
    expect(out.site.pages.some((p) => p.id === home.id)).toBe(false);
    expect(out.lines[0]).toMatch(/is the home page now$/);
    const other = start.pages[1]!;
    expect(run([{ op: 'remove_page', page: other.id }], withSite(start)).lines[0]).toBe(
      `- page ${other.id} ${other.route} "${other.title}"`,
    );
  });
});

describe('sections', () => {
  it('adds a section at a place, with the header and footer to the site’s slots', () => {
    const start = bakery();
    const home = start.pages[0]!;
    const out = run(
      [{ op: 'add_section', page: home.id, variant: 'faq.list', at: 1 }],
      withSite(start),
    );
    expect(sectionsOf(out.site, home.id)[0]!.variant).toBe('faq.list');
    expect(out.lines[0]).toMatch(/ on \/$/);
    const bare = run([{ op: 'add_section', variant: 'footer.simple' }], blankSiteTab());
    expect(bare.site.sections.some((s) => s.pageId === SITE_FOOTER)).toBe(true);
    const first = run(
      [{ op: 'add_section', variant: 'footer.simple' }],
      withSite({ ...blank(), sections: blank().sections.filter((s) => s.pageId !== SITE_FOOTER) }),
    );
    expect(first.lines[0]).toMatch(/ as the footer$/);
    expect(refused([{ op: 'add_section', variant: 'faq.list' }], bakeryTab()).code).toBe(
      'invalid_change',
    );
    expect(
      refused([{ op: 'add_section', page: 1, variant: 'faq.list', at: 0 }], bakeryTab()).code,
    ).toBe('invalid_change');
  });

  it('holds the sections limit', () => {
    const start = bakery();
    const one = start.sections[0]!;
    const full: Site = {
      ...start,
      sections: Array.from({ length: SITE_LIMITS.sections }, (_, i) => ({
        ...one,
        id: `fill${i}`,
      })),
    };
    expect(
      refused([{ op: 'add_section', page: 1, variant: 'faq.list' }], withSite(full)).code,
    ).toBe('limit');
  });

  it('takes a variant by kind alone only to name its kind’s, and lists the kinds for a made-up one', () => {
    const tab = bakeryTab();
    const unknown = refused([{ op: 'add_section', page: 1, variant: 'zzz.one' }], tab);
    expect(unknown).toMatchObject({ code: 'variant_unknown' });
    expect(unknown.message).toMatch(/Kinds: header, hero/);
    expect(refused([{ op: 'add_section', page: 1, variant: 5 }], tab).message).toMatch(/Kinds: /);
    expect(refused([{ op: 'add_section', page: 1 }], tab).code).toBe('variant_unknown');
  });

  it('moves a section to another page, and keeps the header and footer where they are', () => {
    const start = bakery();
    const [a, b] = [start.pages[0]!, start.pages[1]!];
    const section = sectionsOf(start, a.id)[0]!;
    const out = run(
      [{ op: 'move_section', section: section.id, page: b.id, to: 1 }],
      withSite(start),
    );
    expect(sectionsOf(out.site, b.id)[0]!.id).toBe(section.id);
    expect(out.lines[0]).toBe(`~ section ${section.id} to place 1 on ${b.route}`);
    expect(refused([{ op: 'move_section', section: 'header', to: 1 }], withSite(start)).code).toBe(
      'not_allowed',
    );
  });

  it('duplicates and removes a section, but not the header or footer', () => {
    const start = bakery();
    const section = sectionsOf(start, start.pages[0]!.id)[0]!;
    const copy = run([{ op: 'duplicate_section', section: section.id }], withSite(start));
    expect(copy.site.sections).toHaveLength(start.sections.length + 1);
    expect(copy.lines[0]).toMatch(new RegExp(`\\(a copy of ${section.id}\\) on /$`));
    const gone = run([{ op: 'remove_section', section: section.id }], withSite(start));
    expect(gone.site.sections).toHaveLength(start.sections.length - 1);
    expect(gone.lines[0]).toBe(`- section ${section.id} ${section.variant} on /`);
    expect(refused([{ op: 'duplicate_section', section: 'footer' }], withSite(start)).code).toBe(
      'not_allowed',
    );
    expect(refused([{ op: 'remove_section', section: 'footer' }], withSite(start)).code).toBe(
      'not_allowed',
    );
    const filler: Site = {
      ...start,
      sections: Array.from({ length: SITE_LIMITS.sections }, (_, i) => ({
        ...section,
        id: `fill${i}`,
      })),
    };
    expect(refused([{ op: 'duplicate_section', section: 'fill0' }], withSite(filler)).code).toBe(
      'limit',
    );
  });

  it('names the page of a section by its id when the page is gone', () => {
    const start = bakery();
    const section = sectionsOf(start, start.pages[0]!.id)[0]!;
    const orphan: Site = {
      ...start,
      sections: start.sections.map((s) => (s.id === section.id ? { ...s, pageId: 'gone' } : s)),
    };
    expect(run([{ op: 'remove_section', section: section.id }], withSite(orphan)).lines[0]).toMatch(
      / on gone$/,
    );
  });

  it('removes a section made without a variant by its kind', () => {
    const start = bakery();
    const section = { ...sectionsOf(start, start.pages[0]!.id)[0]! };
    delete section.variant;
    const site: Site = {
      ...start,
      sections: start.sections.map((s) => (s.id === section.id ? section : s)),
    };
    expect(run([{ op: 'remove_section', section: section.id }], withSite(site)).lines[0]).toBe(
      `- section ${section.id} ${section.kind} on /`,
    );
  });

  it('swaps to a named layout of its kind only, and names the layouts', () => {
    const start = bakery();
    const home = sectionsOf(start, start.pages[0]!.id).find((s) => s.variant?.startsWith('hero.'))!;
    const tab = withSite(start);
    const wrongKind = refused([{ op: 'swap_section', section: home.id, variant: 'faq.list' }], tab);
    expect(wrongKind.code).toBe('variant_unknown');
    expect(wrongKind.message).toMatch(/faq\.list is a faq layout; section \S+ is hero: hero\./);
    expect(
      refused([{ op: 'swap_section', section: home.id, variant: 'hero.nope' }], tab).code,
    ).toBe('variant_unknown');
    const other = home.variant === 'hero.split' ? 'hero.centred' : 'hero.split';
    const out = run([{ op: 'swap_section', section: home.id, variant: other }], tab);
    expect(out.lines[0]).toBe(
      `~ section ${home.id} laid out as ${other}, its words and pictures kept`,
    );
  });

  it('refuses a swap when the section has no other layout', () => {
    const start = bakery();
    const header = start.sections.find((s) => s.pageId === SITE_HEADER)!;
    const lone: Site = {
      ...start,
      sections: start.sections.map((s) =>
        s.id === header.id ? { ...s, kind: 'zzz' as never } : s,
      ),
    };
    expect(refused([{ op: 'swap_section', section: header.id }], withSite(lone))).toMatchObject({
      code: 'not_allowed',
    });
  });
});

describe('fill_section', () => {
  it('fills a section’s words, keeping its look, and says what it filled', () => {
    const start = bakery();
    const section = sectionsOf(start, start.pages[0]!.id).find((s) =>
      s.variant?.startsWith('hero.'),
    )!;
    const out = run(
      [{ op: 'fill_section', section: section.id, content: { heading: 'Baked before dawn' } }],
      withSite(start),
    );
    expect(extractContent(out.site.sections.find((s) => s.id === section.id)!.root).heading).toBe(
      'Baked before dawn',
    );
    expect(out.lines[0]).toBe(`~ section ${section.id} ${section.variant}: heading`);
    const none = run([{ op: 'fill_section', section: section.id, content: {} }], withSite(start));
    expect(none.lines[0]).toMatch(/: nothing new$/);
  });

  it('keeps a section’s background, colour, border and reveal when its words are built again', () => {
    const start = bakery();
    const section = sectionsOf(start, start.pages[0]!.id)[0]!;
    const styled: Site = {
      ...start,
      sections: start.sections.map((s) =>
        s.id === section.id
          ? {
              ...s,
              root: {
                ...s.root,
                props: { ...s.root.props, background: { token: 'accent' }, tall: true },
              },
            }
          : s,
      ),
    };
    const out = run(
      [{ op: 'fill_section', section: section.id, content: { heading: 'Hello' } }],
      withSite(styled),
    );
    const props = out.site.sections.find((s) => s.id === section.id)!.root.props;
    expect(props.background).toEqual({ token: 'accent' });
    expect(props.tall).toBe(true);
  });

  it('refuses a section not made from the Section Library', () => {
    const start = bakery();
    const section = { ...sectionsOf(start, start.pages[0]!.id)[0]! };
    delete section.variant;
    const site: Site = {
      ...start,
      sections: start.sections.map((s) => (s.id === section.id ? section : s)),
    };
    expect(
      refused(
        [{ op: 'fill_section', section: section.id, content: { heading: 'x' } }],
        withSite(site),
      ),
    ).toMatchObject({ code: 'not_allowed' });
  });
});

describe('set_node and reset_node', () => {
  const target = () => {
    const start = bakery();
    const section = sectionsOf(start, start.pages[0]!.id)[0]!;
    return { tab: withSite(start), section, node: section.root.id };
  };

  it('writes at tablet, says so, and refuses a breakpoint it does not know', () => {
    const { tab, section, node } = target();
    const out = run(
      [{ op: 'set_node', section: section.id, node, props: { columns: 2 }, at: 'tablet' }],
      tab,
    );
    expect(out.lines[0]).toBe(`~ node ${node} in ${section.id} at tablet: columns`);
    expect(
      refused(
        [{ op: 'set_node', section: section.id, node, props: { columns: 2 }, at: 'watch' }],
        tab,
      ).code,
    ).toBe('invalid_change');
    expect(
      refused([{ op: 'set_node', section: section.id, node: 'nope', props: { columns: 2 } }], tab)
        .code,
    ).toBe('node_unknown');
    expect(
      refused([{ op: 'set_node', section: section.id, props: { columns: 2 } }], tab).code,
    ).toBe('node_unknown');
  });

  it('refuses a reset it cannot read', () => {
    const { tab, section, node } = target();
    expect(
      refused(
        [{ op: 'reset_node', section: section.id, node, at: 'desktop', keys: ['columns'] }],
        tab,
      ).code,
    ).toBe('invalid_change');
    expect(
      refused([{ op: 'reset_node', section: section.id, node, at: 'phone', keys: [] }], tab).code,
    ).toBe('invalid_change');
    expect(
      refused([{ op: 'reset_node', section: section.id, node, at: 'phone', keys: 'columns' }], tab)
        .code,
    ).toBe('invalid_change');
    const out = run(
      [{ op: 'reset_node', section: section.id, node, at: 'phone', keys: ['columns'] }],
      tab,
    );
    expect(out.lines[0]).toBe(
      `~ node ${node} in ${section.id} at phone: columns back to Desktop's`,
    );
  });
});

describe('theme and settings', () => {
  it('says a theme change in words, and refuses one that changes nothing', () => {
    const tab = bakeryTab();
    expect(refused([{ op: 'theme' }], tab)).toMatchObject({ code: 'invalid_change' });
    const out = run([{ op: 'theme', shape: 'round' }], tab);
    expect(out.lines[0]).toBe('~ theme: round corners (every page restyled)');
  });

  it('sets the name, description and language, and clears the description', () => {
    const tab = bakeryTab();
    const set = run(
      [
        {
          op: 'settings',
          name: '  Harbour Bakery ',
          description: 'Bread by the sea',
          language: 'en-GB',
        },
      ],
      tab,
    );
    expect(set.site.settings).toMatchObject({
      name: 'Harbour Bakery',
      description: 'Bread by the sea',
      language: 'en-GB',
    });
    expect(set.lines[0]).toBe('~ settings: name, description, language');
    for (const cleared of [null, ''] as const) {
      const out = run([{ op: 'settings', description: cleared as never }], withSite(set.site));
      expect(out.site.settings.description).toBeUndefined();
    }
  });

  it('refuses a name, description or language it cannot take', () => {
    const tab = bakeryTab();
    for (const name of ['', '  ', 5, 'x'.repeat(100)])
      expect(refused([{ op: 'settings', name }], tab).code).toBe('invalid_change');
    for (const description of [5, 'x'.repeat(400)])
      expect(refused([{ op: 'settings', description }], tab).code).toBe('too_long');
    for (const language of ['', 'e', 'english', 'en-', 'en-GB-x-a-b', 5, 'en-€'])
      expect(refused([{ op: 'settings', language }], tab).code).toBe('invalid_change');
    expect(run([{ op: 'settings', language: 'zh-Hant-TW' }], tab).site.settings.language).toBe(
      'zh-Hant-TW',
    );
  });
});

describe('connect and disconnect', () => {
  const articles = () =>
    run([
      { op: 'start', blank: true },
      { op: 'add_section', page: 1, variant: 'articles.connected' },
    ]);
  const source = { itemId: 'doc_1', name: 'Journal' };

  it('connects an Articles section, with the post page when asked, and says so', () => {
    const { site } = articles();
    const id = site.sections.find((s) => s.kind === 'articles')!.id;
    const plain = run([{ op: 'connect', section: id, source }], withSite(site));
    expect(plain.lines[0]).toBe(`~ section ${id} connected to livedocuments "Journal" (doc_1)`);
    const posts = run(
      [{ op: 'connect', section: id, source, postsUnder: '/journal' }],
      withSite(site),
    );
    expect(posts.lines[0]).toMatch(/; \+ page \S+ \/journal\/\[slug\] for its posts$/);
  });

  it('refuses posts under the home page and a route that will not do', () => {
    const { site } = articles();
    const id = site.sections.find((s) => s.kind === 'articles')!.id;
    for (const postsUnder of ['/', `/${'a'.repeat(90)}`])
      expect(
        refused([{ op: 'connect', section: id, source, postsUnder }], withSite(site)).code,
      ).toBe('route_invalid');
  });

  it('refuses a source for a section that is not connected content, or a source it cannot read', () => {
    const { site } = articles();
    const id = site.sections.find((s) => s.kind === 'articles')!.id;
    const tab = withSite(site);
    const start = bakery();
    const hero = start.sections.find((s) => s.kind === 'hero')!;
    expect(refused([{ op: 'connect', section: hero.id, source }], withSite(start)).code).toBe(
      'not_allowed',
    );
    expect(refused([{ op: 'connect', section: id, source: 'doc_1' }], tab).code).toBe(
      'source_invalid',
    );
    expect(refused([{ op: 'connect', section: id, source: { name: 'x' } }], tab).message).toMatch(
      /^An articles source is/,
    );
  });

  it('names what each kind of source takes', () => {
    for (const [variant, text] of [
      ['docs.connected', /^A docs source is/],
      ['form.connected', /^A form source is/],
      ['design.connected', /^A design source is/],
    ] as const) {
      const site = run([
        { op: 'start', blank: true },
        { op: 'add_section', page: 1, variant },
      ]).site;
      const id = site.sections.find((s) => s.variant === variant)!.id;
      expect(
        refused([{ op: 'connect', section: id, source: { itemId: '!!' } }], withSite(site)).message,
      ).toMatch(text);
    }
  });

  it('refuses to disconnect a section that is not connected', () => {
    const { site } = articles();
    const id = site.sections.find((s) => s.kind === 'articles')!.id;
    expect(refused([{ op: 'disconnect', section: id }], withSite(site))).toMatchObject({
      code: 'not_allowed',
    });
  });
});

describe('sitePageLines', () => {
  it('marks the home page', async () => {
    const { sitePageLines } = await import('./index');
    expect(sitePageLines(bakery())[0]).toMatchObject({ home: true });
    expect(SITE_HEADER).toBeDefined();
  });
});

describe('item changes on a section with no lists', () => {
  it('refuses them, naming the section', () => {
    const site = bakery();
    const page = site.pages[0]!;
    const target = sectionsOf(site, page.id).find(
      (x) => x.id !== SITE_HEADER && x.id !== SITE_FOOTER,
    )!;
    // Its content taken away: no items, fields, paragraphs or buttons left to change.
    const bare: Site = {
      ...site,
      sections: site.sections.map((x) =>
        x.id === target.id ? { ...x, root: { ...x.root, children: [] } } : x,
      ),
    };
    const section = bare.sections.find((x) => x.id === target.id)!;
    expect(sectionItemGroups(bare, section)).toEqual([]);
    const out = refused([{ op: 'duplicate_item', section: target.id, item: 1 }], withSite(bare));
    expect(out.code).toBe('not_allowed');
    expect(out.message).toMatch(/has no items to change\.$/);
  });

  it('names a section with no layout by its kind', () => {
    const site = bakery();
    const page = site.pages[0]!;
    const target = sectionsOf(site, page.id).find(
      (x) => x.id !== SITE_HEADER && x.id !== SITE_FOOTER,
    )!;
    const bare: Site = {
      ...site,
      sections: site.sections.map((x) =>
        x.id === target.id ? { ...x, variant: undefined, root: { ...x.root, children: [] } } : x,
      ),
    };
    const out = refused([{ op: 'duplicate_item', section: target.id, item: 1 }], withSite(bare));
    expect(out.message).toBe(`Section ${target.id} (${target.kind}) has no items to change.`);
  });
});
