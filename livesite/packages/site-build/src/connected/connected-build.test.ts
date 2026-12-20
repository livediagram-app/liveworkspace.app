// A build with connected content (docs/specs/050-connected-content/connected-content.md "Publishing", "Page weight"),
// over the site model's own renderer and the fixed sources: posts, a feed, docs pages with their search, a form the
// host may pass on, design pages as files, and the budgets.
import {
  renderSitePage,
  type SectionSource,
  type Site,
  type SiteSection,
} from '@livesite/design/site';
import {
  fixtureReader,
  type ConnectedArticles,
  type ConnectedContent,
  type ConnectedDocs,
  type ConnectedForm,
} from '@liveworkspace/connected-content';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { buildSite } from '../build';
import { byteLength } from '../hash';
import { scanTags } from '../html';
import { bakeryInput } from '../testing/build-input';
import { bakerySite } from '../testing/fixture-site';
import type { BuildInput } from '../types';

const COVER = '/api/images/img_fixture_cover?d=doc_winter_menu';
const FORM_CODE = 'AbCdEfGhIjKlMnOpQrStUv';

const sources: Record<string, SectionSource> = {
  news: {
    kind: 'articles',
    app: 'livedocuments',
    itemId: 'folder_journal',
    name: 'Journal',
    folder: true,
    show: 'grid',
    count: 0,
    postPageId: 'journal',
  },
  docs: { kind: 'docs', app: 'liveknowledge', itemId: 'kb_help', name: 'Help' },
  form: {
    kind: 'form',
    app: 'liveplanner',
    itemId: 'plan_classes',
    name: 'Bread Classes',
    tabId: 'tab_form',
    code: FORM_CODE,
  },
  design: {
    kind: 'design',
    app: 'livedesign',
    itemId: 'design_brand',
    name: 'Brand',
    tabId: 't',
    pages: [],
    show: 'gallery',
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

function connectedSite(): Site {
  const site = bakerySite();
  return {
    ...site,
    pages: [
      ...site.pages,
      { id: 'news', route: '/news', title: 'News' },
      { id: 'help', route: '/help', title: 'Help' },
      { id: 'classes', route: '/classes', title: 'Classes' },
      { id: 'work', route: '/work', title: 'Work' },
    ],
    sections: [
      ...site.sections,
      sec('sn', 'news', sources.news!),
      sec('sd', 'help', sources.docs!),
      sec('sf', 'classes', sources.form!),
      sec('sg', 'work', sources.design!),
    ],
  };
}

async function readAll(): Promise<Record<string, ConnectedContent>> {
  const r = fixtureReader();
  return {
    sn: await r.read(sources.news as never),
    sd: await r.read(sources.docs as never),
    sf: await r.read(sources.form as never),
    sg: await r.read(sources.design as never),
  };
}

async function input(over: Partial<BuildInput> = {}, site = connectedSite()): Promise<BuildInput> {
  const base = bakeryInput({ render: (s, id, extras) => renderSitePage(s, id, extras) }, site);
  return {
    ...base,
    assets: {
      ...base.assets,
      images: {
        ...base.assets.images,
        [COVER]: {
          sha: 'c'.repeat(64),
          width: 1600,
          height: 1000,
          contentType: 'image/jpeg',
          bytes: 300_000,
        },
      },
    },
    connected: await readAll(),
    ...over,
  };
}

const linkedCss = (files: readonly { path: string; body: string }[], html: string) =>
  [...html.matchAll(/rel="stylesheet" href="\/([^"]+)"/g)]
    .map((m) => files.find((f) => f.path === m[1])?.body ?? '')
    .join('\n');
const scriptsOf = (html: string) => [...html.matchAll(/<script src="\/([^"]+)"/g)].map((m) => m[1]);

describe('a build with connected content', () => {
  it('writes a page per post and per docs page, a feed, a search index and the forms the host takes', async () => {
    const { files, manifest, problems } = await buildSite(await input());
    expect(problems.filter((p) => p.blocking)).toEqual([]);
    expect(manifest.routes).toEqual(
      expect.arrayContaining([
        '/journal/what-we-are-baking-this-winter',
        '/journal/meet-the-new-oven',
        '/help/ordering-ahead',
        '/help/collecting-your-order',
      ]),
    );
    expect(manifest.routes).not.toContain('/help/welcome');
    const paths = files.map((f) => f.path);
    expect(paths).toEqual(
      expect.arrayContaining(['journal/feed.xml', 'help/search.json', '_host/forms.json']),
    );
    expect(JSON.parse(files.find((f) => f.path === '_host/forms.json')!.body)).toEqual({
      forms: { [FORM_CODE]: { multi: [], numbers: [], ticks: ['q_terms'] } },
    });
    expect(Object.keys(manifest.connected ?? {}).sort()).toEqual(['sd', 'sf', 'sg', 'sn']);
    const sitemap = files.find((f) => f.path === 'sitemap.xml')!.body;
    expect(sitemap).toContain('/journal/meet-the-new-oven</loc>');
    expect(sitemap).toContain('/help/allergens</loc>');
  });

  it('draws a post with its feed named, its cover served by the site, and no script', async () => {
    const { files } = await buildSite(await input());
    const post = files.find(
      (f) => f.path === 'journal/what-we-are-baking-this-winter/index.html',
    )!.body;
    expect(post).toContain('<title>What We Are Baking This Winter | Harbour &amp; Hearth</title>');
    expect(post).toContain('<h1 class="ls-text ls-t-h1"');
    expect(post).toContain('/_media/' + 'c'.repeat(64));
    expect(scriptsOf(post)).toEqual([]);
    const news = files.find((f) => f.path === 'news/index.html')!.body;
    expect(news).toContain('rel="alternate" type="application/rss+xml"');
    const feed = files.find((f) => f.path === 'journal/feed.xml')!.body;
    expect(feed).toContain('<rss version="2.0"');
    expect(feed).toContain(
      '<link>https://harbour-and-hearth.livesite.app/journal/meet-the-new-oven</link>',
    );
  });

  it('adds each script only where it is used, each under 2 KB gzipped', async () => {
    const { files } = await buildSite(await input());
    const page = (p: string) => files.find((f) => f.path === p)!.body;
    expect(scriptsOf(page('help/index.html'))).toEqual([
      expect.stringMatching(/^_assets\/docs-search\.\w+\.js$/),
    ]);
    expect(scriptsOf(page('classes/index.html'))).toEqual([
      expect.stringMatching(/^_assets\/form\.\w+\.js$/),
    ]);
    expect(scriptsOf(page('index.html'))).toEqual([]);
    for (const f of files.filter((x) => x.path.endsWith('.js')))
      expect(gzipSync(f.body).length, f.path).toBeLessThan(2048);
  });

  it('serves design pages as files, never inline', async () => {
    const { files } = await buildSite(await input());
    const work = files.find((f) => f.path === 'work/index.html')!.body;
    expect(work).not.toContain('data:image/svg');
    const svgs = files.filter((f) => /^_assets\/design\.\w+\.svg$/.test(f.path));
    expect(svgs).toHaveLength(3);
    for (const s of svgs) expect(work).toContain(`/${s.path}`);
  });

  it('stops when a connected section has no content, and warns when a post would take a page', async () => {
    const { connected } = await input();
    const { sn: _drop, ...rest } = connected!;
    const missing = await buildSite(await input({ connected: rest }));
    expect(missing.problems).toContainEqual(
      expect.objectContaining({ code: 'connected_unreadable', route: '/news', blocking: true }),
    );
    const site = connectedSite();
    site.pages.push({ id: 'clash', route: '/journal/meet-the-new-oven', title: 'Clash' });
    const clash = await buildSite(await input({}, site));
    expect(clash.problems).toContainEqual(
      expect.objectContaining({ code: 'route_clash', blocking: false }),
    );
  });

  it('refuses a connected form that asks for a card on a free address', async () => {
    const { connected } = await input();
    const form = connected!.sf as ConnectedForm;
    const withCard = {
      ...form,
      fields: [
        ...form.fields,
        { id: 'q_card', type: 'short' as const, label: 'Card Number', required: true },
      ],
    };
    const { problems } = await buildSite(
      await input({ connected: { ...connected, sf: withCard } }),
    );
    expect(problems).toContainEqual(
      expect.objectContaining({ code: 'form_card', route: '/classes', blocking: true }),
    );
  });

  it('keeps a long post and a docs page of a 64-page knowledgebase under 60 KB of HTML and CSS', async () => {
    const { connected } = await input();
    const articles = connected!.sn as ConnectedArticles;
    const para = `<p>${'Rye loves a long, cool ferment, and the crumb repays the patience with a deep, gentle sourness. '.repeat(6)}</p>`;
    const long = {
      ...articles.articles[0]!,
      html: `<h2>The Loaves</h2>${para.repeat(40)}`,
      words: 4400,
      minutes: 19,
    };
    const docs = connected!.sd as ConnectedDocs;
    const pages = Array.from({ length: 64 }, (_, i) => ({
      ...docs.pages[0]!,
      id: `kb${i}`,
      slug: `guide-${i + 1}`,
      title: `Guide ${i + 1}: Ordering, Collecting and Allergens`,
      depth: i % 4 === 0 ? 1 : 2,
      parent: i % 4 === 0 ? null : `kb${i - (i % 4)}`,
      html: para.repeat(4),
      text: 'words',
    }));
    const { files } = await buildSite(
      await input({
        connected: {
          ...connected,
          sn: { ...articles, articles: [long, ...articles.articles.slice(1)] },
          sd: { ...docs, pages },
        },
      }),
    );
    for (const path of [
      'journal/what-we-are-baking-this-winter/index.html',
      'help/guide-30/index.html',
    ]) {
      const html = files.find((f) => f.path === path)!.body;
      const weight = byteLength(html) + byteLength(linkedCss(files, html));
      expect(weight, path).toBeLessThan(60_000);
    }
  });

  it('builds the same bytes from the same content', async () => {
    const a = await buildSite(await input());
    const b = await buildSite(await input());
    expect(a.files.map((f) => `${f.path} ${f.hash}`)).toEqual(
      b.files.map((f) => `${f.path} ${f.hash}`),
    );
    expect(
      a.files.map((f) => f.path).filter((p) => !p.startsWith('_assets/page.')),
    ).toMatchSnapshot();
  });

  it('writes only safe markup: no inline style, no handler, one h1 a page', async () => {
    const { files } = await buildSite(await input());
    for (const f of files.filter((x) => x.path.endsWith('.html') && x.path !== '404.html')) {
      const tags = scanTags(f.body);
      expect(
        tags.some((t) => t.attrs.has('style')),
        f.path,
      ).toBe(false);
      expect(
        tags.some((t) => [...t.attrs.keys()].some((k) => k.startsWith('on'))),
        f.path,
      ).toBe(false);
      expect(
        tags.filter((t) => !t.closing && t.name === 'h1'),
        f.path,
      ).toHaveLength(1);
    }
  });
});
