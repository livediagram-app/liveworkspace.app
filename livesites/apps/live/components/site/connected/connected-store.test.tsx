// @vitest-environment jsdom
// The editor's reads of connected sources (docs/specs/050-connected-content/connected-content.md "On the canvas"): one
// read per source shared by every section that shows it, pictures swapped for blob addresses, a refusal said in the
// api's words, and a tab that comes back after five minutes reading again.
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertSection, type SectionSource, type Site } from '@livesites/design/site';
import { blankSite, buildSection } from '@livesites/templates/site';

const read = vi.fn<(...a: unknown[]) => unknown>();
const pictureUrl = vi.fn<(...a: unknown[]) => unknown>();
class ConnectedError extends Error {}

vi.mock('@/lib/api/connected', () => ({
  connectedApi: { read: (...a: unknown[]) => read(...a) },
  connectedPictureUrl: (...a: unknown[]) => pictureUrl(...a),
  ConnectedError,
}));

const store = await import('./connected-store');

const ARTICLES: SectionSource = {
  kind: 'articles',
  app: 'livedocuments',
  itemId: 'folder1',
  name: 'Journal',
  folder: true,
  show: 'featured',
  count: 3,
};
const DOCS: SectionSource = { kind: 'docs', app: 'liveknowledge', itemId: 'kb1', name: 'Help' };
const FORM: SectionSource = {
  kind: 'form',
  app: 'liveplanner',
  itemId: 'plan1',
  name: 'Contact',
  tabId: 't1',
  code: 'c'.repeat(22),
};
const SITE: SectionSource = {
  kind: 'design',
  app: 'livedesign',
  itemId: 'd1',
  name: 'Poster',
  tabId: 't2',
  pages: ['a', 'b'],
  show: 'all' as never,
};

function siteWith(source: SectionSource): { site: Site; id: string } {
  const section = { ...buildSection(`${source.kind}.connected`), source };
  const site = blankSite('Harbour');
  return { site: insertSection(site, site.pages[0]!.id, section), id: section.id };
}

beforeEach(() => {
  store.resetConnectedForTests();
  read.mockReset();
  pictureUrl.mockReset();
});
afterEach(cleanup);

describe('source names and keys', () => {
  it('names what a read is of, for each kind', () => {
    expect(store.sourceRef(ARTICLES)).toEqual({
      kind: 'articles',
      itemId: 'folder1',
      folder: true,
      name: 'Journal',
    });
    expect(store.sourceRef({ ...ARTICLES, folder: undefined })).not.toHaveProperty('folder');
    expect(store.sourceRef(DOCS)).toEqual({ kind: 'docs', itemId: 'kb1', name: 'Help' });
    expect(store.sourceRef(FORM)).toMatchObject({ kind: 'form', tabId: 't1', code: FORM.code });
    expect(store.sourceRef(SITE)).toMatchObject({ kind: 'design', pages: ['a', 'b'] });
  });

  it('keys a read by the parts that change it', () => {
    expect(store.sourceKey(ARTICLES)).toBe('articles:folder1:folder');
    expect(store.sourceKey({ ...ARTICLES, folder: undefined })).toBe('articles:folder1:one');
    expect(store.sourceKey(DOCS)).toBe('docs:kb1');
    expect(store.sourceKey(FORM)).toBe(`form:plan1:t1:${FORM.code}`);
    expect(store.sourceKey(SITE)).toBe('design:d1:t2:a,b');
  });
});

describe('reading', () => {
  it('reads nothing without an owner, then reads once and shares it', async () => {
    store.ensureConnected(DOCS);
    expect(read).not.toHaveBeenCalled();
    store.setConnectedOwner('me');
    store.setConnectedOwner('me');
    read.mockResolvedValue({ kind: 'docs', name: 'Help', pages: [], version: 'v1' });
    store.ensureConnected(DOCS);
    store.ensureConnected(DOCS);
    expect(store.peekConnected(DOCS)).toBe('loading');
    await waitFor(() => expect(store.peekConnected(DOCS)).toMatchObject({ version: 'v1' }));
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('says a refusal in the api’s own words, and any other failure in ours', async () => {
    store.setConnectedOwner('me');
    read.mockRejectedValueOnce(new ConnectedError('Not shared with you.'));
    store.ensureConnected(DOCS);
    await waitFor(() =>
      expect(store.peekConnected(DOCS)).toEqual({ error: 'Not shared with you.' }),
    );
    read.mockRejectedValueOnce(new Error('boom'));
    store.refreshConnected(DOCS);
    await waitFor(() =>
      expect(store.peekConnected(DOCS)).toEqual({ error: 'Couldn’t read it. Try again.' }),
    );
  });

  it('keeps what it drew while a refresh reads again, and drops a read a newer one outran', async () => {
    store.setConnectedOwner('me');
    let first!: (v: unknown) => void;
    read.mockImplementationOnce(() => new Promise((r) => (first = r)));
    store.ensureConnected(DOCS);
    read.mockResolvedValueOnce({ kind: 'docs', name: 'Help', pages: [], version: 'v2' });
    store.refreshConnected(DOCS);
    await waitFor(() => expect(store.peekConnected(DOCS)).toMatchObject({ version: 'v2' }));
    first({ kind: 'docs', name: 'Help', pages: [], version: 'old' });
    await Promise.resolve();
    expect(store.peekConnected(DOCS)).toMatchObject({ version: 'v2' });
    read.mockResolvedValueOnce({ kind: 'docs', name: 'Help', pages: [], version: 'v3' });
    store.refreshConnected(DOCS);
    expect(store.peekConnected(DOCS)).toMatchObject({ version: 'v2' });
    await waitFor(() => expect(store.peekConnected(DOCS)).toMatchObject({ version: 'v3' }));
  });

  it('forgets every read when the owner changes', () => {
    store.setConnectedOwner('me');
    store.primeConnected(DOCS, { kind: 'docs', name: 'Help', pages: [], version: 'v1' });
    expect(store.peekConnected(DOCS)).toBeDefined();
    store.setConnectedOwner('you');
    expect(store.peekConnected(DOCS)).toBeUndefined();
  });

  it('draws an article’s cover and writing pictures from blob addresses', async () => {
    store.setConnectedOwner('me');
    pictureUrl.mockImplementation(async (...a) =>
      a[2] === 'gone' ? null : `blob:${String(a[2])}`,
    );
    const article = (id: string, cover: unknown, pictures: string[]) => ({
      id,
      slug: id,
      title: id,
      excerpt: '',
      html: pictures.map((p) => `<img src="${p}">`).join(''),
      pictures,
      words: 1,
      minutes: 1,
      publishedAt: 0,
      updatedAt: 0,
      author: '',
      cover,
    });
    read.mockResolvedValue({
      kind: 'articles',
      name: 'Journal',
      version: 'v1',
      articles: [
        article('a', { src: '/api/images/img1?d=doc1&t=tab%201', alt: '' }, [
          '/api/images/img2?d=doc1',
          '/api/images/gone?d=doc1',
        ]),
        article('b', { src: 'https://elsewhere/pic.png', alt: '' }, []),
        article('c', { src: '/api/images/gone?d=doc1', alt: '' }, []),
        article('d', null, ['not-a-picture']),
      ],
    });
    store.ensureConnected(ARTICLES);
    await waitFor(() => expect(store.peekConnected(ARTICLES)).toMatchObject({ version: 'v1' }));
    const got = store.peekConnected(ARTICLES) as {
      articles: Array<{ cover: { src: string } | null; html: string }>;
    };
    expect(got.articles[0]!.cover!.src).toBe('blob:img1');
    expect(pictureUrl).toHaveBeenCalledWith('me', 'doc1', 'img1', 'tab 1');
    expect(got.articles[0]!.html).toContain('src="blob:img2"');
    expect(got.articles[0]!.html).toContain('src="" hidden');
    expect(got.articles[1]!.cover!.src).toBe('https://elsewhere/pic.png');
    expect(got.articles[2]!.cover).toBeNull();
    expect(got.articles[3]!.html).toBe('<img src="" hidden>');
  });

  it('draws a docs page’s pictures, and passes a form through as it is', async () => {
    store.setConnectedOwner('me');
    pictureUrl.mockResolvedValue('blob:x');
    read.mockResolvedValueOnce({
      kind: 'docs',
      name: 'Help',
      version: 'v1',
      pages: [
        {
          id: 'p',
          title: 'P',
          html: '<img src="/api/images/i?d=k">',
          pictures: ['/api/images/i?d=k'],
        },
      ],
    });
    store.ensureConnected(DOCS);
    await waitFor(() => expect(store.peekConnected(DOCS)).toMatchObject({ version: 'v1' }));
    expect(
      (store.peekConnected(DOCS) as { pages: Array<{ html: string }> }).pages[0]!.html,
    ).toContain('blob:x');
    const form = { kind: 'form', name: 'Contact', version: 'f1' };
    read.mockResolvedValueOnce(form);
    store.ensureConnected(FORM);
    await waitFor(() => expect(store.peekConnected(FORM)).toEqual(form));
  });
});

describe('what the frames read', () => {
  it('starts the reads a site’s connected sections lack, and gives each its state', async () => {
    store.setConnectedOwner('me');
    const { site, id } = siteWith(DOCS);
    read.mockResolvedValue({ kind: 'docs', name: 'Help', pages: [], version: 'v1' });
    const { result, rerender } = renderHook<
      ReturnType<typeof store.useConnected>,
      { s: Site | null }
    >(({ s }) => store.useConnected(s), {
      initialProps: { s: site },
    });
    expect(result.current[id]).toBe('loading');
    await waitFor(() => expect(result.current[id]).toMatchObject({ version: 'v1' }));
    rerender({ s: null });
    expect(result.current).toEqual({});
  });

  it('gives a source’s state to one that shows it, reading it when it was not', async () => {
    store.setConnectedOwner('me');
    read.mockResolvedValue({ kind: 'docs', name: 'Help', pages: [], version: 'v1' });
    const { result, rerender } = renderHook(({ s }) => store.useSourceState(s), {
      initialProps: { s: null as SectionSource | null },
    });
    expect(result.current).toBeNull();
    rerender({ s: DOCS });
    await waitFor(() => expect(result.current).toMatchObject({ version: 'v1' }));
  });

  it('reads every source again when the tab returns after five minutes, not before', async () => {
    store.setConnectedOwner('me');
    const { site } = siteWith(DOCS);
    read.mockResolvedValue({ kind: 'docs', name: 'Help', pages: [], version: 'v1' });
    store.ensureConnected(DOCS);
    await waitFor(() => expect(store.peekConnected(DOCS)).toBeDefined());
    renderHook(() => store.useConnectedRevisit(site));
    const show = (state: 'visible' | 'hidden') => {
      vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
      document.dispatchEvent(new Event('visibilitychange'));
    };
    const calls = read.mock.calls.length;
    show('hidden');
    show('visible');
    expect(read).toHaveBeenCalledTimes(calls);
    const now = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(now + store.REVISIT_MS + 1000);
    show('visible');
    expect(read).toHaveBeenCalledTimes(calls + 1);
    vi.restoreAllMocks();
  });
});

describe('Changes to Publish', () => {
  it('lists a source once, with its sections and pages, when its read differs from the live build', () => {
    store.setConnectedOwner('me');
    const first = siteWith(DOCS);
    const second = { ...buildSection('docs.connected'), source: DOCS };
    const site = insertSection(first.site, first.site.pages[0]!.id, second);
    store.primeConnected(DOCS, { kind: 'docs', name: 'Help', pages: [], version: 'new' });
    const live = { [first.id]: 'old', [second.id]: 'old' };
    const changed = store.changedSources(site, live);
    expect(changed).toHaveLength(1);
    expect(changed[0]!.sectionIds).toEqual([first.id, second.id]);
    expect(changed[0]!.pageIds).toHaveLength(1);
    expect(store.connectedChanges(site, live)).toBe(1);
    expect(store.changedSources(site, { [first.id]: 'new' })).toEqual([]);
    expect(store.changedSources(site, {})).toEqual([]);
    expect(store.changedSources(null, live)).toEqual([]);
    expect(store.changedSources(site, undefined)).toEqual([]);
    expect(store.changedSources({ sections: [...site.sections] }, { x: 'y' })).toEqual([]);
  });

  it('redraws as reads land, and keeps the same list while nothing it reads changed', () => {
    store.setConnectedOwner('me');
    const { site, id } = siteWith(DOCS);
    const live = { [id]: 'old' };
    const { result } = renderHook(() => store.useChangedSources(site, live));
    expect(result.current).toEqual([]);
    act(() =>
      store.primeConnected(DOCS, { kind: 'docs', name: 'Help', pages: [], version: 'new' }),
    );
    const list = result.current;
    expect(list).toHaveLength(1);
    act(() =>
      store.primeConnected(DOCS, { kind: 'docs', name: 'Help', pages: [], version: 'newer' }),
    );
    expect(result.current).toBe(list);
    const count = renderHook(() => store.useConnectedChanges(site, live));
    expect(count.result.current).toBe(1);
  });
});

describe('a Cards section read again at each choice', () => {
  const cards = (over: object = {}): SectionSource => ({
    kind: 'cards',
    app: 'liveplanner',
    itemId: 'plan1',
    name: 'Menu',
    sort: 'board',
    count: 12,
    show: 'menu',
    ...over,
  });
  const content = (title: string) => ({
    kind: 'cards',
    name: 'Menu',
    slots: { title: 'title' },
    fields: [],
    columns: [],
    cards: [{ id: 'c1', status: '', done: false, values: { title } }],
    total: 1,
    version: title,
  });

  it('draws the last read until the new one lands, but never another sheet’s', async () => {
    read.mockResolvedValueOnce(content('First'));
    store.setConnectedOwner('user_1');
    store.ensureConnected(cards());
    await waitFor(() => expect(store.peekConnected(cards())).toMatchObject({ version: 'First' }));
    read.mockReturnValue(new Promise(() => {}));
    const next = cards({ count: 6 });
    const { site, id } = siteWith(next);
    const { result } = renderHook(() => store.useConnected(site));
    expect(result.current[id]).toMatchObject({ version: 'First' });
    // Drawn, not taken for read: Connect and Changes to Publish wait for its own.
    expect(store.peekConnected(next)).toBe('loading');
    expect(store.drawnState(cards({ sheet: 's1' }), 'loading')).toBe('loading');
    act(() => store.setConnectedOwner('user_2'));
    expect(store.drawnState(next, 'loading')).toBe('loading');
  });
});
