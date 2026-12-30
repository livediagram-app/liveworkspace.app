// Connect Content's pure parts (docs/specs/050-connected-content/connected-content.md "Connect Content", "On the
// canvas"): the link and its post page, the draft, source keys, the canvas's drawing of a read, and Changes to Publish.
import { describe, expect, it } from 'vitest';
import { blankSite, buildSection } from '@livesites/templates/site';
import {
  addPage,
  insertSection,
  isConnected,
  type SectionSource,
  type Site,
} from '@livesites/design/site';
import type { ConnectedArticles } from '@liveworkspace/connected-content';
import {
  connectSection,
  defaultPostsRoute,
  disconnectSection,
  postPageTitle,
  postsRouteProblem,
  postsUnderOf,
} from './connect-actions';
import { draftFrom, draftSource, linkShows } from './connect-draft';
import {
  changedSources,
  connectedChanges,
  primeConnected,
  resetConnectedForTests,
  sourceKey,
} from './connected-store';
import { publicSentence } from './connected-words';
import { renderEditorPage } from '../site-render-cache';
import { wireframePages } from '../start/WireframeStart';

const ARTICLES: SectionSource = {
  kind: 'articles',
  app: 'livedocuments',
  itemId: 'folder_journal',
  name: 'Journal',
  folder: true,
  show: 'featured',
  count: 6,
};

function siteWithArticles(): { site: Site; sectionId: string; pageId: string } {
  const made = addPage(blankSite('Harbour'), 'Journal');
  const pageId = made.pageId!;
  const section = buildSection('articles.connected');
  return { site: insertSection(made.site, pageId, section), sectionId: section.id, pageId };
}

const content: ConnectedArticles = {
  kind: 'articles',
  name: 'Journal',
  version: 'v1',
  articles: [
    {
      id: 'doc_1',
      slug: 'winter-menu',
      title: 'The Winter Menu',
      excerpt: 'Soups and slow bakes.',
      html: '<p>Soups and slow bakes.</p>',
      words: 300,
      minutes: 2,
      publishedAt: Date.UTC(2026, 10, 1),
      updatedAt: Date.UTC(2026, 10, 2),
      author: 'Ada',
      cover: null,
    },
  ],
};

describe('connectSection', () => {
  it('writes the link and adds the post page under the route, left out of the navigation', () => {
    const { site, sectionId, pageId } = siteWithArticles();
    expect(defaultPostsRoute(site, pageId)).toBe('/journal');
    const next = connectSection(site, sectionId, ARTICLES, { postsUnder: '/journal' });
    const section = next.sections.find((s) => s.id === sectionId)!;
    expect(isConnected(section)).toBe(true);
    const post = next.pages.find((p) => p.route === '/journal/[slug]')!;
    expect(post).toMatchObject({ title: 'Journal Post', nav: false });
    expect(section.source).toMatchObject({ postPageId: post.id, show: 'featured', count: 6 });
    expect(postsUnderOf(next, section.source)).toBe('/journal');
    // Connecting again reuses the page.
    const again = connectSection(next, sectionId, ARTICLES, { postsUnder: '/journal' });
    expect(again.pages.filter((p) => p.route === '/journal/[slug]')).toHaveLength(1);
  });

  it('makes no posts without a route, and refuses one that is not a route', () => {
    const { site, sectionId } = siteWithArticles();
    const next = connectSection(site, sectionId, ARTICLES, { postsUnder: null });
    expect(next.pages).toHaveLength(site.pages.length);
    expect(postsRouteProblem(site, '/')).toMatch(/route of their own/);
    expect(postsRouteProblem(site, '/news')).toBeNull();
    expect(postPageTitle('/team-news')).toBe('Team news Post');
  });

  it('refuses a link of another kind, and Disconnect takes it off as one edit', () => {
    const { site, sectionId } = siteWithArticles();
    const docs: SectionSource = { kind: 'docs', app: 'liveknowledge', itemId: 'kb', name: 'Help' };
    expect(connectSection(site, sectionId, docs)).toBe(site);
    const linked = connectSection(site, sectionId, ARTICLES);
    const links = { formHref: (code: string) => `https://liveplanner.app/form/${code}` };
    const off = disconnectSection(linked, sectionId, null, links);
    expect(off.sections.find((s) => s.id === sectionId)!.source).toBeUndefined();
    expect(disconnectSection(off, sectionId, null, links)).toBe(off);
  });
});

describe('the draft', () => {
  it('makes a link once it has every part, and starts from a link for Change Source', () => {
    const draft = draftFrom(undefined, '/journal');
    expect(draftSource('articles', draft)).toBeNull();
    const picked = {
      kind: 'design' as const,
      app: 'livedesign' as const,
      itemId: 'design_brand',
      name: 'Brand',
      detail: '3 pages',
      updatedAt: 0,
    };
    expect(draftSource('design', { ...draft, picked })).toBeNull();
    expect(draftSource('design', { ...draft, picked, designTab: 't1', pages: ['a'] })).toEqual({
      kind: 'design',
      app: 'livedesign',
      itemId: 'design_brand',
      name: 'Brand',
      tabId: 't1',
      pages: ['a'],
      show: 'gallery',
    });
    const back = draftFrom(ARTICLES, '/journal');
    expect(draftSource('articles', back)).toEqual(ARTICLES);
    // Latest 3 is three, whatever the count.
    expect(draftSource('articles', { ...back, show: 'latest' })).toMatchObject({ count: 3 });
  });

  it("opens on the gallery card's Show, and writes every kind's Show", () => {
    const picked = (kind: 'docs' | 'form') => ({
      kind,
      app: kind === 'docs' ? ('liveknowledge' as const) : ('liveplanner' as const),
      itemId: 'x',
      name: 'X',
      detail: '',
      updatedAt: 0,
    });
    expect(draftFrom(undefined, '/journal', 'magazine').show).toBe('magazine');
    expect(draftFrom(undefined, '/journal', 'mosaic').designShow).toBe('mosaic');
    const docs = draftFrom(undefined, '/journal', 'help');
    expect(draftSource('docs', { ...docs, picked: picked('docs') })).toMatchObject({
      show: 'help',
    });
    const form = draftFrom(undefined, '/journal', 'split');
    expect(
      draftSource('form', {
        ...form,
        picked: picked('form'),
        form: { tabId: 't', name: 'F', code: 'AbCdEfGhIjKlMnOpQrStUv', open: true },
      }),
    ).toMatchObject({ show: 'split' });
    // An unknown preset leaves each kind on its first Show.
    expect(draftFrom(undefined, '/journal', 'nope')).toMatchObject({
      show: 'latest',
      docsShow: 'sidebar',
      formShow: 'stacked',
      designShow: 'gallery',
    });
  });

  it("reads the link's Show over the draft's, so a Look chosen elsewhere shows at once", () => {
    expect(linkShows({ ...ARTICLES, show: 'index' })).toEqual({ show: 'index' });
    expect(linkShows({ kind: 'docs', app: 'liveknowledge', itemId: 'k', name: 'H' })).toEqual({
      docsShow: 'sidebar',
    });
  });

  it('says plainly that publishing makes it public', () => {
    expect(publicSentence({ kind: 'articles' })).toBe(
      'Publishing shows this article to anyone who visits the site.',
    );
    expect(publicSentence({ kind: 'form' })).toBe(
      'Publishing shows this form to anyone who visits the site.',
    );
  });
});

describe('the canvas', () => {
  it('keys reads by source, so two sections showing one share it', () => {
    expect(sourceKey(ARTICLES)).toBe(sourceKey({ ...ARTICLES, show: 'list', count: 0 }));
    expect(sourceKey(ARTICLES)).not.toBe(sourceKey({ ...ARTICLES, folder: undefined }));
  });

  it('draws the read with a Live badge, and the first post on the post page', () => {
    const { site, sectionId, pageId } = siteWithArticles();
    const next = connectSection(site, sectionId, ARTICLES, { postsUnder: '/journal' });
    const page = renderEditorPage(next, pageId, { [sectionId]: content });
    const html = page.sections.find((s) => s.id === sectionId)!.html;
    expect(html).toContain('data-live="livedocuments"');
    expect(html).toContain('The Winter Menu');
    const loading = renderEditorPage(next, pageId, { [sectionId]: 'loading' });
    expect(loading.sections.find((s) => s.id === sectionId)!.html).not.toContain('Winter Menu');
    const post = next.pages.find((p) => p.route === '/journal/[slug]')!;
    const postPage = renderEditorPage(next, post.id, { [sectionId]: content });
    expect(postPage.sections.map((s) => s.id)).toContain(`post-${sectionId}`);
    expect(postPage.sections.find((s) => s.id === `post-${sectionId}`)!.html).toContain('<h1');
  });

  it('counts a connected source changed since the live build as a change to publish', () => {
    resetConnectedForTests();
    const { site, sectionId } = siteWithArticles();
    const next = connectSection(site, sectionId, ARTICLES);
    expect(connectedChanges(next, { [sectionId]: 'v1' })).toBe(0);
    primeConnected(ARTICLES, content);
    expect(connectedChanges(next, { [sectionId]: 'v1' })).toBe(0);
    expect(connectedChanges(next, { [sectionId]: 'v0' })).toBe(1);
    // A section the live build lacks is a change to the site itself, counted by the api.
    expect(connectedChanges(next, {})).toBe(0);
    resetConnectedForTests();
  });

  it('counts a changed source once, however many sections show it, and lists where it shows', () => {
    resetConnectedForTests();
    const { site, sectionId, pageId } = siteWithArticles();
    const other = buildSection('articles.connected');
    const two = connectSection(
      connectSection(insertSection(site, pageId, other), sectionId, ARTICLES),
      other.id,
      { ...ARTICLES, show: 'list' },
    );
    primeConnected(ARTICLES, content);
    const live = { [sectionId]: 'v0', [other.id]: 'v0' };
    expect(connectedChanges(two, live)).toBe(1);
    const [changed] = changedSources(two, live);
    expect(changed).toMatchObject({ sectionIds: [sectionId, other.id], pageIds: [pageId] });
    expect(changed!.source.name).toBe('Journal');
    expect(changedSources(two, { [sectionId]: 'v1', [other.id]: 'v1' })).toEqual([]);
    resetConnectedForTests();
  });
});

describe('From a livedesign Wireframe', () => {
  it('offers a design’s wireframe pages, or every page when none says its kind', () => {
    expect(
      wireframePages([
        { id: 'a', name: 'Home', kind: 'wireframe' },
        { id: 'b', name: 'Brand', kind: 'design' },
      ]).map((p) => p.id),
    ).toEqual(['a']);
    expect(wireframePages([{ id: 'c', name: 'Page 1', kind: null }]).map((p) => p.id)).toEqual([
      'c',
    ]);
  });
});
