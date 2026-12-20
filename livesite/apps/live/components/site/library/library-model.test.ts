import { describe, expect, it } from 'vitest';
import { SITE_FOOTER, SITE_HEADER, type Site } from '@livesite/design/site';
import {
  CONNECTED_LIBRARY_KINDS,
  LIBRARY_KINDS,
  blankSite,
  buildSection,
  variantsOf,
} from '@livesite/templates/site';
import {
  SAVED_KIND,
  chromeContent,
  currentPageId,
  defaultKind,
  inUseOn,
  libraryKinds,
  placementFor,
} from './library-model';

function siteWith(): { site: Site; home: string; about: string; ids: string[] } {
  const base = blankSite('Bakery');
  const home = base.pages[0]!.id;
  const about = 'p-about';
  const a = { ...buildSection('hero.split'), pageId: home };
  const b = { ...buildSection(variantsOf('features')[0]!.id), pageId: home };
  const c = { ...buildSection('hero.split'), pageId: about };
  const site: Site = {
    ...base,
    pages: [...base.pages, { id: about, route: '/about', title: 'About' }],
    sections: [...base.sections, a, b, c],
  };
  return { site, home, about, ids: [a.id, b.id, c.id] };
}

const none = { insertAt: null, selection: null, pageId: null };

describe('libraryKinds', () => {
  it('lists every library kind with its count, and Saved only when the site has components', () => {
    const { site } = siteWith();
    const rows = libraryKinds(site);
    // The Connected group after the ordinary kinds, each wearing its app.
    expect(rows.map((r) => r.id)).toEqual([
      ...LIBRARY_KINDS.map((k) => k.kind),
      ...CONNECTED_LIBRARY_KINDS.map((k) => k.kind),
    ]);
    expect(rows.filter((r) => r.app).map((r) => r.app)).toEqual(
      CONNECTED_LIBRARY_KINDS.map((k) => k.app),
    );
    expect(rows.filter((r) => !r.app).every((r) => r.count >= 3)).toBe(true);
    const saved = libraryKinds({
      components: [{ id: 'c1', name: 'Hero 1', kind: 'hero', root: site.sections[0]!.root }],
    });
    expect(saved.at(-1)).toMatchObject({ id: SAVED_KIND, label: 'Saved', count: 1 });
  });
});

describe('defaultKind', () => {
  it("opens on the selected section's kind, else Hero", () => {
    const { site } = siteWith();
    const footer = site.sections.find((s) => s.pageId === SITE_FOOTER)!;
    expect(defaultKind(site, { sectionId: footer.id })).toBe('footer');
    expect(defaultKind(site, null)).toBe('hero');
    expect(defaultKind(site, { sectionId: 'gone' })).toBe('hero');
  });
});

describe('currentPageId', () => {
  it("is the store's page when the site has it, else the first", () => {
    const { site, home, about } = siteWith();
    expect(currentPageId(site, about)).toBe(about);
    expect(currentPageId(site, 'gone')).toBe(home);
    expect(currentPageId(site, null)).toBe(home);
    expect(currentPageId({ pages: [] }, null)).toBeNull();
  });
});

describe('placementFor', () => {
  it('goes where the panel was aimed', () => {
    const { site, about } = siteWith();
    expect(placementFor(site, 'hero', { ...none, insertAt: { pageId: about, index: 0 } })).toEqual({
      pageId: about,
      index: 0,
    });
  });

  it('ignores an aim at a page that is gone', () => {
    const { site, home } = siteWith();
    expect(placementFor(site, 'hero', { ...none, insertAt: { pageId: 'gone', index: 2 } })).toEqual(
      {
        pageId: home,
      },
    );
  });

  it('goes after the selected section on the current page', () => {
    const { site, home, ids } = siteWith();
    expect(
      placementFor(site, 'hero', { ...none, pageId: home, selection: { sectionId: ids[0]! } }),
    ).toEqual({
      pageId: home,
      index: 1,
    });
    expect(
      placementFor(site, 'hero', { ...none, pageId: home, selection: { sectionId: ids[1]! } }),
    ).toEqual({
      pageId: home,
      index: 2,
    });
  });

  it('goes to the end of the current page when the selection is elsewhere or the header', () => {
    const { site, home, about, ids } = siteWith();
    expect(
      placementFor(site, 'hero', { ...none, pageId: about, selection: { sectionId: ids[0]! } }),
    ).toEqual({
      pageId: about,
    });
    const header = site.sections.find((s) => s.pageId === SITE_HEADER)!;
    expect(
      placementFor(site, 'hero', { ...none, pageId: home, selection: { sectionId: header.id } }),
    ).toEqual({
      pageId: home,
    });
    expect(placementFor(site, 'hero', none)).toEqual({ pageId: home });
  });

  it('puts a header or footer in its slot, whatever is aimed or selected', () => {
    const { site, home, ids } = siteWith();
    const state = {
      insertAt: { pageId: home, index: 0 },
      selection: { sectionId: ids[0]! },
      pageId: home,
    };
    expect(placementFor(site, 'header', state)).toEqual({ pageId: SITE_HEADER });
    expect(placementFor(site, 'footer', state)).toEqual({ pageId: SITE_FOOTER });
  });

  it('has nowhere to go on a site with no pages', () => {
    expect(placementFor({ pages: [], sections: [] }, 'hero', none)).toBeNull();
  });
});

describe('inUseOn', () => {
  it("names the current page's variants and the site's header and footer, not other pages'", () => {
    const { site, home, about } = siteWith();
    const used = inUseOn(site, about);
    expect(used.has('hero.split')).toBe(true);
    expect(used.has('header.classic')).toBe(true);
    expect(used.has('footer.simple')).toBe(true);
    const onHome = inUseOn({ sections: site.sections.filter((s) => s.pageId !== about) }, home);
    expect(onHome.has('hero.split')).toBe(true);
    expect(inUseOn({ sections: [] }, home).size).toBe(0);
  });
});

describe('chromeContent', () => {
  it("reads the site's header and footer words for a new one, its name and no button with none, and nothing for other kinds", () => {
    const { site } = siteWith();
    expect(chromeContent(site, 'header')?.brand).toBe('Bakery');
    expect(chromeContent(site, 'footer')?.brand).toBe('Bakery');
    expect(chromeContent(site, 'hero')).toBeUndefined();
    expect(chromeContent({ ...site, sections: [] }, 'header')).toEqual({
      brand: site.settings.name,
      buttons: [],
    });
  });
});
