import { describe, expect, it, vi } from 'vitest';
import { connectedReader, mapLimit, svgSize, type ReaderDeps } from './reader';
import { ReadFailure } from './types';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const articleTab = (title: string, words: string) => ({
  pages: [{ id: 'p', kind: 'article', flow: 'f' }],
  articles: {
    f: {
      blocks: [
        { id: 'a', type: 'paragraph', style: 'title', runs: [{ text: title }] },
        { id: 'b', type: 'paragraph', runs: [{ text: words }] },
      ],
    },
    draft: { blocks: [{ id: 'z', type: 'paragraph', runs: [{ text: 'Secret draft' }] }] },
  },
  elements: [{ id: 'i', type: 'image', imageId: 'img_abcdefghij', alt: 'A loaf', x: 0, y: 0 }],
});

type Call = { where: string; path: string; init?: RequestInit };

function world(over: Partial<{ grant: (id: string) => Response }> = {}) {
  const calls: Call[] = [];
  const deps: ReaderDeps = {
    async index(path, init) {
      calls.push({ where: 'index', path, ...(init ? { init } : {}) });
      const grant = /\/items\/([^/]+)\/grant$/.exec(path);
      if (grant)
        return (
          over.grant?.(grant[1]!) ?? json({ grant: `g-${grant[1]}`, expiresAt: 4_000_000_000 })
        );
      if (path.startsWith('/api/index/items/lookup'))
        return json({
          items: [
            {
              id: 'doc1',
              app: 'livedocuments',
              title: 'Doc One',
              ownerId: 'u1',
              folderId: null,
              createdAt: 1,
              updatedAt: 2,
              summary: { pageKind: 'article' },
            },
          ],
        });
      if (path.startsWith('/api/index/items?'))
        return json({
          items: [
            {
              id: 'doc1',
              app: 'livedocuments',
              title: 'Doc One',
              ownerId: 'u1',
              folderId: 'f1',
              createdAt: 1,
              updatedAt: 5,
              summary: { pageKind: 'article' },
            },
            {
              id: 'doc2',
              app: 'livedocuments',
              title: 'Deck',
              ownerId: 'u1',
              folderId: 'f1',
              createdAt: 1,
              updatedAt: 4,
              summary: { pageKind: 'slide' },
            },
            {
              id: 'doc3',
              app: 'livedocuments',
              title: 'Doc Three',
              ownerId: 'u2',
              folderId: 'f1',
              createdAt: 1,
              updatedAt: 3,
              summary: { pageKind: 'article' },
              trashedAt: 9,
            },
          ],
        });
      if (path === '/api/index/folders')
        return json({ folders: [{ id: 'f1', name: 'Changelog', updatedAt: 7 }] });
      return json({}, 404);
    },
    async app(app, path, init) {
      calls.push({ where: app, path, ...(init ? { init } : {}) });
      if (path.endsWith('/tabs')) return json({ tabs: [{ id: 't1', name: 'One', kind: 'form' }] });
      if (path.startsWith('/api/documents/doc1/tabs/t1'))
        return json({ tab: articleTab('Spring Menu Notes', 'Bread and butter and more bread.') });
      if (path.includes('/form-link'))
        return json({ link: { code: 'CODE', open: true }, responses: 38, unseen: 3 });
      if (path.startsWith('/api/forms/'))
        return json({
          state: 'open',
          form: {
            heading: 'Hello',
            sections: [
              {
                id: 's',
                title: '',
                questions: [
                  { id: 'q', type: 'short', prompt: 'Name', required: true },
                  { id: 'c', type: 'colour', prompt: 'Favourite Colour' },
                ],
              },
              {
                id: 's2',
                title: '',
                showIf: { questionId: 'q', anyOf: ['x'] },
                questions: [{ id: 'q2', type: 'short', prompt: 'Later' }],
              },
            ],
            confirmation: 'Ta',
          },
        });
      if (path === '/api/designs/d1/tabs/t1')
        return json({ tab: { pages: [{ id: 'pa', name: 'Poster' }, { id: 'pb' }], elements: [] } });
      if (path.includes('/render.svg'))
        return new Response('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"></svg>');
      if (path === '/api/documents/kb/pages')
        return json({
          pages: [
            { tab: 'a', title: 'Start', depth: 1 },
            { tab: 'x', title: 'A Plan', depth: 1, kind: 'connected', app: 'liveplanner' },
            { tab: 'b', title: 'Child', depth: 2, parent: 'a' },
          ],
        });
      if (path.startsWith('/api/documents/kb/tabs/'))
        return json({ tab: articleTab('Ignored', 'Docs words here.') });
      return json({}, 404);
    },
    names: async () => ({ u1: 'Mara Okafor' }),
  };
  return { deps, calls, reader: connectedReader(deps) };
}

describe('the reader', () => {
  it('reads one article with the person grant, its saved writing, never its draft', async () => {
    const { reader, calls } = world();
    const c = await reader.read({ kind: 'articles', itemId: 'doc1', name: 'Doc One' });
    if (c.kind !== 'articles') throw new Error('kind');
    expect(c.articles).toHaveLength(1);
    const a = c.articles[0]!;
    expect(a).toMatchObject({
      title: 'Spring Menu Notes',
      slug: 'spring-menu-notes',
      author: 'Mara Okafor',
      minutes: 1,
    });
    expect(a.html).toContain('Bread and butter');
    expect(a.html).not.toContain('Secret draft');
    expect(a.cover).toEqual({ src: '/api/images/img_abcdefghij?d=doc1', alt: 'A loaf' });
    const tabRead = calls.find((x) => x.path.startsWith('/api/documents/doc1/tabs/t1'))!;
    expect(new Headers(tabRead.init?.headers).get('X-Index-Grant')).toBe('g-doc1');
    expect(c.version).toMatch(/^[0-9a-f]{8}$/);
  });

  it('answers the pictures an article or a knowledgebase page places, read with the grant', async () => {
    const { reader, calls } = world();
    expect(await reader.pictureIds('doc1')).toEqual(['img_abcdefghij']);
    // A knowledgebase page has no cover: only its writing's pictures, and this one has none.
    expect(await reader.pictureIds('kb', 'a')).toEqual([]);
    const page = calls.find((x) => x.path === '/api/documents/kb/tabs/a')!;
    expect(new Headers(page.init?.headers).get('X-Index-Grant')).toBe('g-kb');
  });

  it('lists article documents and the folders that hold them, leaving out the Trash and other pages', async () => {
    const { reader } = world();
    const rows = await reader.list('articles');
    expect(rows.map((r) => r.name)).toEqual(['Changelog', 'Doc One']);
    expect(rows[0]).toMatchObject({ folder: true, detail: 'livedocuments folder · 1 article' });
  });

  it('lists a plan someone was only sent a link to, and leaves out an archived one', async () => {
    const asked: string[] = [];
    const plan = { app: 'liveplanner', ownerId: 'u2', folderId: null, createdAt: 1, updatedAt: 2 };
    const reader = connectedReader({
      index: async (path) => {
        asked.push(path);
        // The index's `all` is the person's own spaces; its `search` adds the links they opened.
        const items = [
          { ...plan, id: 'sent', title: 'Kanban' },
          { ...plan, id: 'old', title: 'Old', archivedAt: 5 },
        ];
        return json({ items: path.includes('view=search') ? items : [] });
      },
      app: async () => json({}, 404),
    });
    expect((await reader.list('cards')).map((r) => r.itemId)).toEqual(['sent']);
    await reader.list('articles', { folder: 'f1' });
    expect(asked.at(-1)).toContain('view=all');
  });

  it('reads a folder, leaving out an article it cannot open', async () => {
    const { reader } = world({
      grant: (id) => (id === 'doc1' ? json({ grant: 'g', expiresAt: 9e12 }) : json({}, 404)),
    });
    const c = await reader.read({ kind: 'articles', itemId: 'f1', folder: true });
    expect(c.kind === 'articles' && c.articles.map((a) => a.id)).toEqual(['doc1']);
  });

  it('says plainly when the person cannot open an item', async () => {
    const { reader } = world({ grant: () => json({ error: 'not_found' }, 404) });
    await expect(reader.read({ kind: 'docs', itemId: 'kb' })).rejects.toMatchObject({
      code: 'no_access',
      message: 'You can’t open this knowledgebase.',
    });
  });

  it('refuses a person who is signed out', async () => {
    const { reader } = world({ grant: () => json({}, 401) });
    await expect(reader.read({ kind: 'docs', itemId: 'kb' })).rejects.toMatchObject({
      code: 'signed_out',
    });
  });

  it('calls an item in the Trash gone', async () => {
    const { reader } = world({ grant: () => json({ grant: 'g', trashed: true }) });
    await expect(reader.read({ kind: 'docs', itemId: 'kb' })).rejects.toMatchObject({
      code: 'gone',
    });
  });

  it('reads a knowledgebase tree without its connected files', async () => {
    const { reader } = world();
    const c = await reader.read({ kind: 'docs', itemId: 'kb', name: 'Help' });
    if (c.kind !== 'docs') throw new Error('kind');
    expect(c.pages.map((p) => [p.title, p.depth, p.parent])).toEqual([
      ['Start', 1, null],
      ['Child', 2, 'a'],
    ]);
    expect(c.pages[0]!.html).toContain('Docs words here.');
  });

  it('reads a form from its public code, with no grant, keeping what it can draw', async () => {
    const { reader, calls } = world();
    const c = await reader.read({ kind: 'form', itemId: 'p', tabId: 't', code: 'CODE', name: 'F' });
    if (c.kind !== 'form') throw new Error('kind');
    expect(c.fields.map((f) => f.id)).toEqual(['q']);
    expect(c.skipped).toEqual(['Favourite Colour', 'Later']);
    expect(c.confirmation).toBe('Ta');
    expect(calls.some((x) => x.path.includes('/grant'))).toBe(false);
  });

  it('lists a plan forms with their codes', async () => {
    const { reader } = world();
    expect(await reader.forms('plan')).toEqual([
      { tabId: 't1', name: 'One', code: 'CODE', open: true },
    ]);
  });

  it("counts a form's responses and the person's new ones, with their grant", async () => {
    const { reader, calls } = world();
    expect(await reader.formAnswers('plan', 't1')).toEqual({ responses: 38, unseen: 3 });
    const asked = calls.find((c) => c.path === '/api/projects/plan/tabs/t1/form-link')!;
    expect(new Headers(asked.init?.headers).has('X-Index-Grant')).toBe(true);
  });

  it('reads design pages as SVG pictures, sized', async () => {
    const { reader } = world();
    expect((await reader.designPages('d1')).pages.map((p) => p.name)).toEqual(['Poster', 'Page 2']);
    const c = await reader.read({ kind: 'design', itemId: 'd1', tabId: 't1', pages: ['pa'] });
    if (c.kind !== 'design') throw new Error('kind');
    expect(c.pages).toHaveLength(1);
    expect(c.pages[0]).toMatchObject({ name: 'Poster', width: 400, height: 300 });
    expect(c.pages[0]!.src.startsWith('data:image/svg+xml;base64,')).toBe(true);
  });

  it('turns an app that does not answer into unavailable', async () => {
    const { deps } = world();
    const reader = connectedReader({ ...deps, app: vi.fn().mockRejectedValue(new Error('down')) });
    const err: unknown = await reader
      .read({ kind: 'form', itemId: 'p', tabId: 't', code: 'C' })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ReadFailure);
    expect((err as ReadFailure).code).toBe('unavailable');
    expect((err as ReadFailure).status).toBe(503);
  });

  it('asks the index for a grant once per item while it lasts', async () => {
    const { reader, calls } = world();
    await reader.designPages('d1');
    await reader.designPages('d1');
    expect(calls.filter((c) => c.path.endsWith('/d1/grant'))).toHaveLength(1);
  });
});

describe('helpers', () => {
  it('maps with a limit, keeping order', async () => {
    let running = 0;
    let most = 0;
    const out = await mapLimit([1, 2, 3, 4, 5], 2, async (n) => {
      running++;
      most = Math.max(most, running);
      await new Promise((r) => setTimeout(r, 1));
      running--;
      return n * 2;
    });
    expect(out).toEqual([2, 4, 6, 8, 10]);
    expect(most).toBe(2);
  });

  it('sizes an SVG', () => {
    expect(svgSize('<svg width="10" height="20">')).toEqual({ width: 10, height: 20 });
    expect(svgSize('<svg viewBox="0 0 30 40">')).toEqual({ width: 30, height: 40 });
    expect(svgSize('<svg>')).toEqual({ width: 1280, height: 800 });
  });
});
