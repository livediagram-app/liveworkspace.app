import { describe, expect, it } from 'vitest';
import { fixtureReader } from './fixtures';
import { slideNotes } from './pictures';
import { connectedReader, type ReaderDeps } from './reader';
import { ReadFailure } from './types';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const svg = (w: number, h: number, label: string) =>
  new Response(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><text>${label}</text></svg>`,
  );

type Seen = { app: string; path: string; grant: string | null };

function world(answer: (app: string, path: string) => Response) {
  const seen: Seen[] = [];
  const deps: ReaderDeps = {
    index: async (path) =>
      path.endsWith('/grant')
        ? json({ grant: 'g1', expiresAt: 4_000_000_000 })
        : json({ items: [] }),
    app: async (app, path, init) => {
      seen.push({ app, path, grant: new Headers(init?.headers).get('X-Index-Grant') });
      return answer(app, path);
    },
  };
  return { reader: connectedReader(deps), seen };
}

const decode = (src: string) => atob(src.split(',')[1]!);

describe('diagrams', () => {
  it('draws the chosen tabs in the order chosen with livediagram’s render.svg, leaving a gone one out', async () => {
    const { reader, seen } = world((_app, path) => {
      if (path === '/api/documents/d1/tabs')
        return json({
          tabs: [
            { id: 't1', name: 'Overview' },
            { id: 't2', name: '' },
            { id: 't3', name: 'Flow' },
          ],
        });
      if (path.includes('/t2/')) return new Response(null, { status: 404 });
      return svg(800, 500, path);
    });
    const c = await reader.read({
      kind: 'diagram',
      itemId: 'd1',
      tabs: ['t3', 'gone', 't2', 't1'],
      name: 'D',
    });
    if (c.kind !== 'diagram') throw new Error('kind');
    expect(c.tabs.map((t) => [t.id, t.name, t.width, t.height])).toEqual([
      ['t3', 'Flow', 800, 500],
      ['t1', 'Overview', 800, 500],
    ]);
    expect(seen.every((s) => s.app === 'livediagram' && s.grant === 'g1')).toBe(true);
    expect(await reader.diagramTabs('d1')).toEqual([
      { id: 't1', name: 'Overview' },
      { id: 't2', name: 'Tab 2' },
      { id: 't3', name: 'Flow' },
    ]);
  });

  it('fails the read when livediagram does not answer', async () => {
    const { reader } = world(() => new Response(null, { status: 503 }));
    await expect(
      reader.read({ kind: 'diagram', itemId: 'd1', tabs: ['t1'] }),
    ).rejects.toBeInstanceOf(ReadFailure);
  });
});

describe('slide decks', () => {
  const presentation = JSON.stringify({
    decks: [
      {
        slides: [
          {
            id: 's2',
            tabId: 'tab',
            pageId: 'p2',
            noteCards: [
              { id: 'a', text: 'Say hello' },
              { id: 'b', text: 'Then this' },
            ],
          },
          { id: 's1', tabId: 'tab', pageId: 'p1', name: 'Opening', notes: 'Old notes' },
          { id: 'h', tabId: 'tab', pageId: 'p3', hidden: true },
          { id: 'e', tabId: 'tab', elementIds: ['x'] },
        ],
      },
    ],
  });
  const answer = (_app: string, path: string) => {
    if (path === '/api/documents/k1') return json({ document: { presentation } });
    if (path === '/api/documents/k1/tabs') return json({ tabs: [{ id: 'tab', name: 'Deck' }] });
    if (path === '/api/documents/k1/tabs/tab')
      return json({
        tab: {
          pages: [
            { id: 'p1', kind: 'slide' },
            { id: 'p2', kind: 'slide' },
            { id: 'p3', kind: 'slide' },
          ],
        },
      });
    return svg(1280, 720, path);
  };

  it('reads the deck’s slides in its order, hidden ones out, each page drawn by its place', async () => {
    const { reader, seen } = world(answer);
    const c = await reader.read({ kind: 'deck', itemId: 'k1' });
    if (c.kind !== 'deck') throw new Error('kind');
    expect(c.slides.map((s) => s.name)).toEqual(['Slide 1 of 2', 'Opening']);
    expect(c.slides.some((s) => 'notes' in s)).toBe(false);
    expect(decode(c.slides[0]!.src)).toContain('page=2');
    expect(seen.filter((s) => s.path.includes('render.svg')).map((s) => s.path)).toEqual(
      expect.arrayContaining([
        '/api/documents/k1/tabs/tab/render.svg?page=2',
        '/api/documents/k1/tabs/tab/render.svg?page=1',
      ]),
    );
  });

  it('keeps the notes only for Featured', async () => {
    const { reader } = world(answer);
    const c = await reader.read({ kind: 'deck', itemId: 'k1', show: 'featured' });
    if (c.kind !== 'deck') throw new Error('kind');
    expect(c.slides.map((s) => s.notes)).toEqual(['Say hello\n\nThen this', 'Old notes']);
  });

  it('falls back to the first tab’s slide pages with no deck', async () => {
    const { reader } = world((app, path) =>
      path === '/api/documents/k1' ? json({ document: { presentation: null } }) : answer(app, path),
    );
    const c = await reader.read({ kind: 'deck', itemId: 'k1' });
    expect(c.kind === 'deck' && c.slides).toHaveLength(3);
  });

  it('joins note cards, skipping blank ones', () => {
    expect(slideNotes({ noteCards: [{ text: ' A ' }, { text: '' }, { text: 'B' }] })).toBe(
      'A\n\nB',
    );
  });
});

describe('infographics', () => {
  it('draws the first tab’s infographic pages, an unchosen page among them', async () => {
    const { reader } = world((_app, path) => {
      if (path.endsWith('/tabs')) return json({ tabs: [{ id: 'tab', name: 'One' }] });
      if (path.endsWith('/tabs/tab'))
        return json({
          tab: {
            pages: [
              { id: 'a' },
              { id: 'b', kind: 'article' },
              { id: 'c', kind: 'infographic', name: 'Two' },
            ],
          },
        });
      return svg(800, 2000, path);
    });
    const c = await reader.read({ kind: 'infographic', itemId: 'i1', name: 'Year' });
    if (c.kind !== 'infographic') throw new Error('kind');
    expect(c.pages.map((p) => [p.id, p.name])).toEqual([
      ['a', 'Year 1'],
      ['c', 'Two'],
    ]);
    expect(decode(c.pages[1]!.src)).toContain('page=3');
  });
});

describe('the fixed sources', () => {
  it('answer every new kind', async () => {
    const r = fixtureReader();
    expect((await r.list('diagram')).map((s) => s.name)).toEqual(['Platform Architecture']);
    expect((await r.list('deck'))[0]!.detail).toBe('livedocuments · 6 slides');
    const tabs = await r.diagramTabs('dg_platform');
    const d = await r.read({ kind: 'diagram', itemId: 'dg_platform', tabs: tabs.map((t) => t.id) });
    expect(d.kind === 'diagram' && d.tabs).toHaveLength(3);
    const deck = await r.read({ kind: 'deck', itemId: 'deck_launch', featured: true });
    expect(deck.kind === 'deck' && deck.slides[0]!.notes).toBeTruthy();
    const ig = await r.read({ kind: 'infographic', itemId: 'ig_year' });
    expect(ig.kind === 'infographic' && ig.pages[0]!.height).toBe(2000);
    expect((await r.cardsOutline('plan_menu')).boards[0]!.columns).toHaveLength(5);
    expect(await r.cardPictureIds('plan_menu')).toContain('fx_rye');
  });
});
