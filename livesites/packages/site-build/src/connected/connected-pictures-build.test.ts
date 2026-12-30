// A build with Diagrams, Slides, Infographics and Cards (docs/specs/050-connected-content/connected-content.md
// "Publishing", blueprint reads-and-publish.md "The build"): their SVGs served as files, never inline, the Zoomable and
// Slideshow scripts only where they are used and each under 2 KB gzipped, and a card's picture served by the site.
import {
  renderSitePage,
  type SectionSource,
  type Site,
  type SiteSection,
} from '@livesites/design/site';
import type { ConnectedContent, ConnectedPicture } from '@liveworkspace/connected-content';
import { fixtureCards } from '@liveworkspace/connected-content/fixtures-more';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { buildSite } from '../build';
import { bakeryInput } from '../testing/build-input';
import { bakerySite } from '../testing/fixture-site';
import type { BuildInput } from '../types';
import { DECK_JS, DIAGRAM_ZOOM_JS } from './scripts';

const svg = (label: string) =>
  `data:image/svg+xml;base64,${btoa(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"><text>${label}</text></svg>`)}`;
const pic = (id: string, name: string): ConnectedPicture => ({
  id,
  name,
  src: svg(id),
  width: 800,
  height: 500,
});
const CARD_PIC = '/api/images/img_tart?p=plan_menu';

const sources: Record<string, SectionSource> = {
  zoom: {
    kind: 'diagram',
    app: 'livediagram',
    itemId: 'dg',
    name: 'Platform',
    tabs: ['t1'],
    show: 'zoom',
  },
  tabs: {
    kind: 'diagram',
    app: 'livediagram',
    itemId: 'dg',
    name: 'Platform',
    tabs: ['t1', 't2'],
    show: 'tabs',
  },
  deck: { kind: 'deck', app: 'livedocuments', itemId: 'dk', name: 'Pitch', show: 'slideshow' },
  info: {
    kind: 'infographic',
    app: 'livedocuments',
    itemId: 'ig',
    name: 'Report',
    show: 'lightbox',
  },
  cards: {
    kind: 'cards',
    app: 'liveplanner',
    itemId: 'plan_menu',
    name: 'Menu',
    sort: 'board',
    count: 0,
    show: 'grid',
  },
};

const content: Record<string, ConnectedContent> = {
  sz: { kind: 'diagram', name: 'Platform', tabs: [pic('t1', 'Flow')], version: 'a' },
  st: {
    kind: 'diagram',
    name: 'Platform',
    tabs: [pic('t1', 'Flow'), pic('t2', 'Model')],
    version: 'b',
  },
  sk: { kind: 'deck', name: 'Pitch', slides: [pic('s1', 'Hello'), pic('s2', 'Bye')], version: 'c' },
  si: { kind: 'infographic', name: 'Report', pages: [pic('i1', 'Year')], version: 'd' },
  sc: {
    kind: 'cards',
    name: 'Menu',
    fields: [
      { id: 'title', label: 'Title', kind: 'text' },
      { id: 'f-photo', label: 'Photo', kind: 'image' },
    ],
    slots: { title: 'title', picture: 'f-photo' },
    total: 1,
    columns: [],
    cards: [
      {
        id: 'c1',
        status: 'mains',
        done: false,
        values: { title: 'Apple Tart', 'f-photo': CARD_PIC },
      },
    ],
    version: 'e',
  },
};

const sec = (id: string, pageId: string, source: SectionSource): SiteSection => ({
  id,
  pageId,
  kind: source.kind,
  root: {
    id: `r${id}`,
    type: 'section',
    props: {},
    children: [{ id: `h${id}`, type: 'text', props: { text: source.name, textStyle: 'h2' } }],
  },
  source,
});

function site(): Site {
  const base = bakerySite();
  return {
    ...base,
    pages: [
      ...base.pages,
      { id: 'map', route: '/map', title: 'Map' },
      { id: 'talk', route: '/talk', title: 'Talk' },
      { id: 'menu', route: '/menu', title: 'Menu' },
    ],
    sections: [
      ...base.sections,
      sec('sz', 'map', sources.zoom!),
      sec('st', 'map', sources.tabs!),
      sec('sk', 'talk', sources.deck!),
      sec('si', 'talk', sources.info!),
      sec('sc', 'menu', sources.cards!),
    ],
  };
}

function input(): BuildInput {
  const base = bakeryInput({ render: (s, id, extras) => renderSitePage(s, id, extras) }, site());
  return {
    ...base,
    assets: {
      ...base.assets,
      images: {
        ...base.assets.images,
        [CARD_PIC]: {
          sha: 'e'.repeat(64),
          width: 1200,
          height: 900,
          contentType: 'image/jpeg',
          bytes: 200_000,
        },
      },
    },
    connected: content,
  };
}

const scriptsOf = (html: string) => [...html.matchAll(/<script src="\/([^"]+)"/g)].map((m) => m[1]);

describe('a build with pictures and cards', () => {
  it('serves diagram tabs, slides and infographic pages as files, never inline', async () => {
    const { files, problems } = await buildSite(input());
    expect(problems.filter((p) => p.blocking)).toEqual([]);
    const paths = files.map((f) => f.path);
    expect(paths.some((p) => /^_assets\/diagram\.\w+\.svg$/.test(p))).toBe(true);
    expect(paths.some((p) => /^_assets\/slide\.\w+\.svg$/.test(p))).toBe(true);
    expect(paths.some((p) => /^_assets\/infographic\.\w+\.svg$/.test(p))).toBe(true);
    for (const page of ['map/index.html', 'talk/index.html']) {
      const html = files.find((f) => f.path === page)!.body;
      expect(html).not.toContain('data:image/svg');
      expect(html).toMatch(/<img[^>]+src="\/_assets\/(diagram|slide|infographic)\./);
    }
  });

  it("holds only a sheet's mapped columns, in no file of the build", async () => {
    const source = {
      kind: 'cards' as const,
      itemId: 'plan_menu',
      sheet: 'sheet_menu',
      show: 'menu' as const,
      groupBy: 'm-course',
      count: 0,
      slots: { title: 'm-dish', price: 'm-price', badge: '', body: '', link: '' },
    };
    const base = input();
    const { files, problems } = await buildSite({
      ...base,
      site: {
        ...base.site,
        sections: base.site.sections.map((s) =>
          s.id === 'sc'
            ? { ...s, source: { app: 'liveplanner', name: 'Menu', sort: 'board', ...source } }
            : s,
        ),
      },
      connected: { ...content, sc: fixtureCards(source, 'Menu') },
    });
    expect(problems.filter((p) => p.blocking)).toEqual([]);
    const page = files.find((f) => f.path === 'menu/index.html')!.body;
    expect(page).toContain('Harbour Crab on Toast');
    expect(page).toContain('£9.50');
    expect(page).toContain('Starters');
    const all = files.map((f) => f.body).join('\n');
    // Its words, its cost and the headings are the plan's own: nothing mapped them.
    for (const secret of ['Lemon and dill', '£4.20', 'Cost to Us', 'm-cost', 'sheet_menu'])
      expect(all).not.toContain(secret);
  });

  it('adds the Zoomable and Slideshow scripts only where they are used, each under 2 KB gzipped', async () => {
    const { files } = await buildSite(input());
    const page = (p: string) => files.find((f) => f.path === p)!.body;
    expect(scriptsOf(page('map/index.html'))).toEqual([
      expect.stringMatching(/^_assets\/diagram-zoom\.\w+\.js$/),
    ]);
    expect(scriptsOf(page('talk/index.html'))).toEqual([
      expect.stringMatching(/^_assets\/deck\.\w+\.js$/),
    ]);
    expect(scriptsOf(page('menu/index.html'))).toEqual([]);
    for (const js of [DIAGRAM_ZOOM_JS, DECK_JS]) expect(gzipSync(js).length).toBeLessThan(2048);
  });

  it('serves a card’s picture from the site’s own pictures', async () => {
    const { files } = await buildSite(input());
    const html = files.find((f) => f.path === 'menu/index.html')!.body;
    expect(html).toContain('Apple Tart');
    expect(html).not.toContain('/api/images/img_tart');
    expect(html).toMatch(/<img[^>]+alt="Apple Tart"/);
  });

  it('names the kind when a section could not be read', async () => {
    const { problems } = await buildSite({
      ...input(),
      connected: { ...content, sc: undefined as never },
    });
    expect(problems.map((p) => p.message)).toEqual(
      expect.arrayContaining([expect.stringContaining('The Cards section on')]),
    );
  });
});
