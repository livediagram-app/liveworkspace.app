import { describe, expect, it } from 'vitest';
import type { PagesAnswer } from '@livedocuments/api-schema';
import { VerbRefusal } from '../define';
import { changePages, pagesTabOf, readArticle, writeArticle } from '../pages/pages-calls';
import { contextOf, DOC_A, fakeApi, library, tabsOfA } from '../testing/fake-api';
import { articleGet, articleSet, pageLayouts, pageLs, pageSet, tabStyle } from './pages';
import { layoutsInCategory } from '@livedocuments/templates';
import { layOutPages, pagesOf } from '@livedocuments/document';
import { styleTabs } from '../pages/style-tabs';

// The Pages verbs and calls (docs/specs/024-agents/pages-for-agents.md "The front doors",
// "Which tab").
const ONE = 'tab-one-0000';
const TWO = 'tab-two-0000';
const tabPath = (id: string) => `/documents/${DOC_A}/tabs/${id}`;

const ANSWER: PagesAnswer = {
  tab: { id: ONE, rev: 5 },
  lines: ['Added page 2 (slide, Slide (16:9)).'],
  pages: [
    {
      place: 1,
      id: 'page-1',
      name: 'Cover',
      kind: 'slide',
      size: 'slide',
      orientation: null,
      rect: { x: -960, y: -540, width: 1920, height: 1080 },
      background: null,
      locked: false,
      flow: null,
      elements: 3,
    },
  ],
  articles: [
    {
      flow: 'art-1',
      title: 'Brief',
      pages: [2],
      blocks: 2,
      words: 4,
      estimatedPages: 1,
      readability: {
        readingMinutes: 1,
        sentences: 2,
        wordsPerSentence: 2,
        longSentences: 0,
        ease: 77.9,
        level: 'Fairly easy to read',
      },
      look: null,
    },
  ],
  article: {
    flow: 'art-1',
    title: 'Brief',
    pages: [2],
    blocks: 2,
    words: 4,
    estimatedPages: 1,
    readability: {
      readingMinutes: 1,
      sentences: 2,
      wordsPerSentence: 2,
      longSentences: 0,
      ease: 77.9,
      level: 'Fairly easy to read',
    },
    look: null,
    created: true,
  },
  changesetId: null,
};

const ARTICLE_TAB = {
  id: ONE,
  rev: 4,
  elements: [],
  pages: [{ id: 'a1', orientation: 'portrait', kind: 'article', flow: 'art-1' }],
  articles: {
    'art-1': {
      blocks: [
        { id: 'b1', type: 'paragraph', style: 'title', runs: [{ text: 'Brief' }] },
        { id: 'b2', type: 'paragraph', runs: [{ text: 'Hello there' }] },
      ],
    },
  },
};

function setUp(
  tabs: Record<string, unknown> = { [TWO]: { id: TWO, elements: [] }, [ONE]: ARTICLE_TAB },
  answer: (r: Request) => Response | Promise<Response> = () => Response.json(ANSWER),
  input = '',
) {
  const sent: unknown[] = [];
  const routes: Record<string, unknown> = { ...library, ...tabsOfA };
  for (const [id, tab] of Object.entries(tabs)) routes[tabPath(id)] = { tab };
  routes[`${tabPath(ONE)}/pages`] = async (r: Request) => {
    sent.push(await r.clone().json());
    return answer(r);
  };
  routes[`${tabPath(TWO)}/pages`] = routes[`${tabPath(ONE)}/pages`];
  routes[`${tabPath(ONE)}?view=pages&door=cli`] = { text: 'tab one · pages' };
  routes[`${tabPath(ONE)}?view=pages&door=cli&budget=50`] = { text: 'tab one · fitted' };
  const api = fakeApi(routes);
  return { api, sent, ctx: contextOf(api, [], [], { readInput: async () => input }) };
}

describe('which tab', () => {
  it('is the one named, else the first', async () => {
    const { api } = setUp();
    expect(await pagesTabOf(api, DOC_A, TWO)).toMatchObject({ tabId: TWO });
    expect(await pagesTabOf(api, DOC_A, undefined)).toMatchObject({ tabId: ONE });
  });

  it('is the tab a name one tab alone has, in any case (mcp-server.md "A tab by its name")', async () => {
    const { api } = setUp();
    expect(await pagesTabOf(api, DOC_A, 'details')).toMatchObject({ tabId: TWO });
  });

  it('names the document’s tabs for a tab it does not hold, never blaming the document', async () => {
    const { api } = setUp();
    const out = await pagesTabOf(api, DOC_A, 'nope');
    expect(out).toMatchObject({ ok: false, code: 'unknown_tab' });
    expect((out as { message: string }).message).toMatch(
      new RegExp(`^No tab "nope" in this document\\. Tabs: .*\\(${ONE}\\)`),
    );
  });

  it('keeps the api’s refusal when the document does hold the tab that answered 404', async () => {
    // The tab is in the document's list but its own route is gone (deleted between the two reads).
    const { api } = setUp({ [TWO]: { id: TWO, elements: [] } });
    expect(await pagesTabOf(api, DOC_A, ONE)).toMatchObject({ ok: false, code: 'not_found' });
  });

  it('turns a missing document into the api’s refusal', async () => {
    const { api } = setUp();
    expect(await pagesTabOf(api, 'nope', undefined)).toMatchObject({
      ok: false,
      code: 'not_found',
    });
    // A named tab in a missing document: the document is what is missing, not the tab.
    expect(await pagesTabOf(api, 'nope', ONE)).toMatchObject({ ok: false, code: 'not_found' });
  });

  it('is past a connected tab, which stands for another file', async () => {
    const doc = tabsOfA[`/documents/${DOC_A}`].document;
    const joined = { id: 'c', name: 'Plan', orderIndex: -1, connection: { id: 'c1' } };
    const api = fakeApi({
      ...library,
      ...tabsOfA,
      [`/documents/${DOC_A}`]: { document: { ...doc, tabs: [joined, ...doc.tabs] } },
      [tabPath(ONE)]: { tab: { id: ONE } },
    });
    expect(await pagesTabOf(api, DOC_A, undefined)).toMatchObject({ tabId: ONE });
  });

  it('asks for a tab when the document has none the caller can reach', async () => {
    const api = fakeApi({
      ...library,
      [`/documents/${DOC_A}`]: {
        document: { id: DOC_A, name: 'Auth flow', tabs: [{ id: ONE, outOfScope: true }] },
      },
    });
    expect(await pagesTabOf(api, DOC_A, undefined)).toMatchObject({
      ok: false,
      code: 'tab_needed',
    });
  });
});

describe('the calls', () => {
  it('sends page changes and answers what the api did', async () => {
    const { api, sent } = setUp();
    const done = await changePages(api, DOC_A, { changes: [{ op: 'add', kind: 'slide' }] }, 'mcp');
    expect(done).toMatchObject({ ok: true, documentId: DOC_A, tabId: ONE, tab: { rev: 5 } });
    expect(sent).toEqual([{ pages: [{ op: 'add', kind: 'slide' }] }]);
  });

  it('passes the api’s refusal through with its change', async () => {
    const { api } = setUp(undefined, () =>
      Response.json({ error: 'page_unknown', message: 'No page "9".', change: 0 }, { status: 400 }),
    );
    expect(
      await changePages(api, DOC_A, { tabId: ONE, changes: [{ op: 'delete', page: 9 }] }, 'mcp'),
    ).toEqual({ ok: false, code: 'page_unknown', message: 'No page "9".', change: 0 });
  });

  it('reads a refusal without a message as the generic words, and lets a 5xx throw', async () => {
    const bare = setUp(undefined, () => new Response('nope', { status: 403 }));
    expect(await writeArticle(bare.api, DOC_A, { tabId: ONE, markdown: 'x' }, 'mcp')).toMatchObject(
      {
        ok: false,
        code: 'http_403',
      },
    );
    const down = setUp(undefined, () => new Response('down', { status: 503 }));
    await expect(
      writeArticle(down.api, DOC_A, { tabId: ONE, markdown: 'x' }, 'mcp'),
    ).rejects.toThrow();
  });

  it('reads an article as Markdown, by id, title or as the only one', async () => {
    const { api } = setUp();
    const only = await readArticle(api, DOC_A, {});
    expect(only).toMatchObject({ ok: true, flow: 'art-1', title: 'Brief' });
    expect((only as { markdown: string }).markdown).toBe('---\ntitle: Brief\n---\n\nHello there\n');
    expect(await readArticle(api, DOC_A, { article: 'brief' })).toMatchObject({ ok: true });
    // Spacing aside, as write_article names it.
    expect(await readArticle(api, DOC_A, { article: '  BRIEF ' })).toMatchObject({ ok: true });
    const spaced = setUp({
      [ONE]: {
        ...ARTICLE_TAB,
        articles: {
          'art-1': {
            blocks: [
              { id: 'b1', type: 'paragraph', style: 'title', runs: [{ text: 'Q3  plan ' }] },
            ],
          },
        },
      },
    });
    expect(await readArticle(spaced.api, DOC_A, { article: 'q3 plan' })).toMatchObject({
      ok: true,
      flow: 'art-1',
    });
    expect(await readArticle(api, DOC_A, { article: 'Plan' })).toMatchObject({
      ok: false,
      code: 'article_unknown',
    });
  });

  it('asks which article when there are two, and says when there are none', async () => {
    const two = {
      ...ARTICLE_TAB,
      articles: { ...ARTICLE_TAB.articles, 'art-2': { blocks: [] } },
    };
    const { api } = setUp({ [TWO]: { id: TWO, elements: [] }, [ONE]: two });
    expect(await readArticle(api, DOC_A, {})).toMatchObject({ code: 'article_ambiguous' });
    const none = setUp({
      [TWO]: { id: TWO, elements: [] },
      [ONE]: { ...ARTICLE_TAB, articles: {} },
    });
    expect(await readArticle(none.api, DOC_A, {})).toMatchObject({
      message: 'That tab has no article.',
    });
    expect(await readArticle(none.api, 'nope', {})).toMatchObject({ ok: false });
  });

  it('passes on the refusal of a document it cannot find, sending nothing', async () => {
    const { api, sent } = setUp();
    expect(await changePages(api, 'nope', { changes: [] }, 'cli')).toMatchObject({
      ok: false,
      code: 'not_found',
    });
    expect(await writeArticle(api, 'nope', { markdown: 'x' }, 'mcp')).toMatchObject({
      ok: false,
      code: 'not_found',
    });
    expect(sent).toEqual([]);
  });
});

describe('page ls and page set', () => {
  it('refuses a tab it cannot read, as the api refuses it', async () => {
    const { ctx } = setUp({ [ONE]: ARTICLE_TAB });
    await expect(pageLs.run!(ctx, pageLs.input.parse({ doc: DOC_A, tab: TWO }))).rejects.toThrow(
      VerbRefusal,
    );
  });

  it('prints the pages view, fitted when asked', async () => {
    const { ctx } = setUp();
    const out = await pageLs.run!(ctx, pageLs.input.parse({ doc: DOC_A }));
    expect(pageLs.text!(out)).toEqual(['tab one · pages']);
    const fitted = await pageLs.run!(ctx, pageLs.input.parse({ doc: DOC_A, budget: 50 }));
    expect(fitted.text).toBe('tab one · fitted');
  });

  it('makes one change from the flags', async () => {
    const cases: [Record<string, unknown>, unknown][] = [
      [
        { add: 'slide', layout: 'slide-cover', name: 'Cover' },
        { op: 'add', kind: 'slide', name: 'Cover', layout: 'slide-cover' },
      ],
      [
        { page: '2', delete: true },
        { op: 'delete', page: 2 },
      ],
      [
        { page: 'Cover', duplicate: true },
        { op: 'duplicate', page: 'Cover' },
      ],
      [
        { page: '1', backgroundToAll: true },
        { op: 'apply_background_to_all', page: 1 },
      ],
      [
        { add: 'slide', move: 2, name: 'Cover' },
        { op: 'add', kind: 'slide', name: 'Cover', at: 2 },
      ],
      [
        { page: '2', move: 1 },
        { op: 'move', page: 2, to: 1 },
      ],
      [
        { page: '2', layout: 'quote' },
        { op: 'layout', page: 2, layout: 'quote' },
      ],
      [
        { page: '2', size: 'a3', orientation: 'landscape' },
        { op: 'set', page: 2, size: 'a3', orientation: 'landscape' },
      ],
      // Page designs (docs/specs/011-theme/page-designs.md "Agents").
      [
        { page: '2', design: 'none' },
        { op: 'set', page: 2, design: 'none' },
      ],
      [
        { add: 'slide', design: 'aurora' },
        { op: 'add', kind: 'slide', design: { id: 'aurora' } },
      ],
      [{ tabDesign: 'waves' }, { op: 'tab_design', design: { id: 'waves' } }],
      [{ tabDesign: 'auto' }, { op: 'tab_design', design: 'auto' }],
      [{ tabDesign: 'none' }, { op: 'tab_design', design: null }],
    ];
    for (const [flags, change] of cases) {
      const { ctx, sent } = setUp();
      const out = await pageSet.run!(ctx, pageSet.input.parse({ doc: DOC_A, ...flags }));
      expect(sent).toEqual([{ pages: [change] }]);
      expect(pageSet.text!(out)).toEqual([
        '~ Added page 2 (slide, Slide (16:9)).',
        '1  slide  slide  -960,-540 1920x1080  Cover',
      ]);
      expect(pageSet.quiet!(out)).toEqual(['page-1']);
    }
  });

  it('makes the tab design a change of its own', async () => {
    const { ctx } = setUp();
    await expect(
      pageSet.run!(ctx, pageSet.input.parse({ doc: DOC_A, tabDesign: 'aurora', page: '1' })),
    ).rejects.toMatchObject({ message: expect.stringContaining('--tab-design, --page') });
  });

  it('adds a page with no layout, and lists an unnamed page without a name', async () => {
    const unnamed = { ...ANSWER, pages: [{ ...ANSWER.pages[0]!, name: null }] };
    const { ctx, sent } = setUp(undefined, () => Response.json(unnamed));
    const out = await pageSet.run!(ctx, pageSet.input.parse({ doc: DOC_A, add: 'slide' }));
    expect(sent).toEqual([{ pages: [{ op: 'add', kind: 'slide' }] }]);
    expect(pageSet.text!(out)[1]).toBe('1  slide  slide  -960,-540 1920x1080');
  });

  // docs/specs/007-editor/flashcards.md "Agents".
  it('adds a flashcard', async () => {
    const { ctx, sent } = setUp();
    await pageSet.run!(ctx, pageSet.input.parse({ doc: DOC_A, add: 'flashcard' }));
    expect(sent).toEqual([{ pages: [{ op: 'add', kind: 'flashcard' }] }]);
  });

  it('takes a JSON list of changes, on the tab named', async () => {
    const { ctx, sent } = setUp(undefined, undefined, '[{"op":"add","kind":"slide"}]');
    await pageSet.run!(ctx, pageSet.input.parse({ doc: DOC_A, tab: 'Details', changes: 'c.json' }));
    expect(sent).toEqual([{ pages: [{ op: 'add', kind: 'slide' }] }]);
    const one = setUp(undefined, undefined, '{"op":"add","kind":"slide"}');
    await pageSet.run!(one.ctx, pageSet.input.parse({ doc: DOC_A, changes: '-' }));
    expect(one.sent).toEqual([{ pages: [{ op: 'add', kind: 'slide' }] }]);
  });

  it('refuses no change, bad JSON, too many changes and the api’s refusal', async () => {
    const run = async (flags: Record<string, unknown>, input = '') => {
      const { ctx } = setUp(
        undefined,
        () =>
          Response.json({ error: 'page_unknown', message: 'No page.', change: 0 }, { status: 400 }),
        input,
      );
      return pageSet.run!(ctx, pageSet.input.parse({ doc: DOC_A, ...flags })).catch(
        (e: unknown) => e,
      );
    };
    expect(await run({})).toBeInstanceOf(VerbRefusal);
    expect(await run({ page: '2' })).toBeInstanceOf(VerbRefusal);
    // Flags for two changes, or beside --changes, are refused rather than one of them dropped.
    for (const flags of [
      { page: '2', name: 'Cover', layout: 'quote' },
      { page: '2', delete: true, name: 'X' },
      { page: '2', move: 1, duplicate: true },
      { add: 'slide', page: '2' },
      { add: 'slide', delete: true },
      { changes: 'c', name: 'X' },
    ]) {
      const refused = await run(flags, '[{"op":"add","kind":"slide"}]');
      expect(refused).toBeInstanceOf(VerbRefusal);
      expect((refused as Error).message).toContain('more than one change');
    }
    expect(await run({ changes: 'c' }, 'not json')).toBeInstanceOf(VerbRefusal);
    expect(await run({ changes: 'c' }, '[]')).toBeInstanceOf(VerbRefusal);
    const refused = await run({ page: '9', delete: true });
    expect(refused).toBeInstanceOf(VerbRefusal);
    expect((refused as Error).message).toContain('change 1: No page.');
  });
});

describe('article get and article set', () => {
  it('prints an article as Markdown', async () => {
    const { ctx } = setUp();
    const out = await articleGet.run!(
      ctx,
      articleGet.input.parse({ doc: DOC_A, article: 'Brief' }),
    );
    expect(articleGet.text!(out)).toEqual(['---\ntitle: Brief\n---\n\nHello there']);
    const { ctx: none } = setUp({
      [TWO]: { id: TWO, elements: [] },
      [ONE]: { ...ARTICLE_TAB, articles: {} },
    });
    await expect(
      articleGet.run!(none, articleGet.input.parse({ doc: DOC_A })),
    ).rejects.toBeInstanceOf(VerbRefusal);
  });

  it('writes an article from a file with its options', async () => {
    const { ctx, sent } = setUp(undefined, undefined, '# Hello');
    const out = await articleSet.run!(
      ctx,
      articleSet.input.parse({
        doc: DOC_A,
        file: 'a.md',
        article: 'Brief',
        append: true,
        look: 'report',
        accent: '#ff0066',
        pageNumbers: true,
        size: 'letter',
        orientation: 'portrait',
      }),
    );
    expect(sent).toEqual([
      {
        article: {
          markdown: '# Hello',
          article: 'Brief',
          mode: 'append',
          size: 'letter',
          orientation: 'portrait',
          look: 'report',
          accent: '#ff0066',
          pageNumbers: true,
        },
      },
    ]);
    expect(out).toMatchObject({ flow: 'art-1', title: 'Brief', created: true, rev: 5 });
    expect(articleSet.text!(out)).toEqual([
      '~ Added page 2 (slide, Slide (16:9)).',
      'article art-1 "Brief" · page 2 · 4 words · about 1 page laid out · 1 min read · Fairly easy to read',
    ]);
    // Its pages, a word, the pages it runs to and its look, as the MCP's answer gives them.
    const long = {
      ...out,
      articles: [
        {
          ...ANSWER.articles[0]!,
          pages: [2, 3],
          words: 1,
          estimatedPages: 3,
          look: 'report',
          readability: { ...ANSWER.articles[0]!.readability, readingMinutes: 0, level: null },
        },
      ],
    };
    expect(articleSet.text!(long)[1]).toBe(
      'article art-1 "Brief" · pages 2,3 · 1 word · about 3 pages laid out · look report',
    );
    expect(articleSet.quiet!(out)).toEqual(['art-1']);
  });

  it('reads and writes on the tab named', async () => {
    const { ctx, sent } = setUp(undefined, undefined, 'x');
    const got = await articleGet.run!(ctx, articleGet.input.parse({ doc: DOC_A, tab: 'Overview' }));
    expect(got.flow).toBe('art-1');
    await articleSet.run!(ctx, articleSet.input.parse({ doc: DOC_A, tab: 'Overview', file: '-' }));
    expect(sent).toEqual([{ article: { markdown: 'x' } }]);
  });

  // docs/specs/024-agents/pages-for-agents.md "Held paragraphs".
  it('waits out a held paragraph with --wait-held, and refuses once the time is up', async () => {
    const held = () =>
      Response.json(
        { error: 'paragraphs_held', message: 'Sam Lee is writing in "Hello there".' },
        { status: 409 },
      );
    let left = 2;
    const later = setUp(undefined, () => (left-- > 0 ? held() : Response.json(ANSWER)), 'x');
    const logs: string[] = [];
    later.ctx.log = (line) => void logs.push(line);
    const out = await articleSet.run!(
      later.ctx,
      articleSet.input.parse({ doc: DOC_A, file: '-', waitHeld: '30' }),
    );
    expect(out).toMatchObject({ flow: 'art-1' });
    expect(later.sent).toHaveLength(3);
    expect(later.ctx.slept).toEqual([2000, 2000]);
    expect(logs.filter((l) => l.startsWith('held'))).toEqual(['held retry 1', 'held retry 2']);

    const never = setUp(undefined, held, 'x');
    await expect(
      articleSet.run!(never.ctx, articleSet.input.parse({ doc: DOC_A, file: '-', waitHeld: 5 })),
    ).rejects.toThrow('Sam Lee is writing in "Hello there".');
    // Tries at 0, 2 and 4 s; a fourth at 6 s would be past the 5 s given.
    expect(never.sent).toHaveLength(3);

    const once = setUp(undefined, held, 'x');
    await expect(
      articleSet.run!(once.ctx, articleSet.input.parse({ doc: DOC_A, file: '-' })),
    ).rejects.toMatchObject({ hint: 'wait for them to pause with: --wait-held <seconds>' });
    expect(once.sent).toHaveLength(1);
  });

  // docs/specs/024-agents/pages-for-agents.md "Pictures in an article's Markdown".
  it('prints a picture as ![alt](<gallery id>), and refuses a picture URL it cannot fetch, sending nothing', async () => {
    const id = '3f9c2a71-0b1d-4e5f-8a9b-0c1d2e3f4a5b';
    const pictured = {
      ...ARTICLE_TAB,
      elements: [
        {
          id: 'img1',
          type: 'image',
          x: -2000,
          y: 0,
          width: 100,
          height: 50,
          imageId: id,
          alt: 'The email',
        },
      ],
      articles: {
        'art-1': {
          blocks: [
            ...ARTICLE_TAB.articles['art-1'].blocks,
            {
              id: 'z1',
              type: 'zone',
              zone: 'object',
              width: 100,
              height: 50,
              at: { page: 'a1', x: -2000, y: 0 },
            },
          ],
        },
      },
    };
    const page = layOutPages(pagesOf(pictured))[0]!.rect;
    pictured.elements[0]!.x = page.x - 2000;
    pictured.elements[0]!.y = page.y;
    const { ctx } = setUp({ [TWO]: { id: TWO, elements: [] }, [ONE]: pictured });
    const got = await articleGet.run!(ctx, articleGet.input.parse({ doc: DOC_A }));
    expect(articleGet.text!(got)[0]).toContain(`![The email](${id})`);

    const refused = setUp(undefined, undefined, '![x](https://127.0.0.1/x.png)');
    await expect(
      articleSet.run!(refused.ctx, articleSet.input.parse({ doc: DOC_A, file: '-' })),
    ).rejects.toThrow('https://127.0.0.1/x.png');
    expect(refused.sent).toEqual([]);
  });

  it('starts a new article, and refuses what the api refuses', async () => {
    const { ctx, sent } = setUp(undefined, undefined, 'x');
    await articleSet.run!(ctx, articleSet.input.parse({ doc: DOC_A, file: '-', new: true }));
    expect(sent).toEqual([{ article: { markdown: 'x', new: true } }]);
    const refused = setUp(
      undefined,
      () => Response.json({ error: 'article_ambiguous', message: 'Name one.' }, { status: 400 }),
      'x',
    );
    await expect(
      articleSet.run!(refused.ctx, articleSet.input.parse({ doc: DOC_A, file: '-' })),
    ).rejects.toBeInstanceOf(VerbRefusal);
  });
});

describe('page set: background, lock, laid-out texts and checked changes', () => {
  it('sets a background or the paper, and locks or unlocks a page', async () => {
    const cases: [Record<string, unknown>, unknown][] = [
      [
        { page: '2', background: '#0f172a' },
        { op: 'set', page: 2, background: { color: '#0f172a' } },
      ],
      [
        { page: '2', background: 'paper', locked: false },
        { op: 'set', page: 2, background: { paper: true }, locked: false },
      ],
      [
        { page: 'Cover', locked: true },
        { op: 'set', page: 'Cover', locked: true },
      ],
      [
        { add: 'slide', background: '#fff' },
        { op: 'add', kind: 'slide', background: { color: '#fff' } },
      ],
    ];
    for (const [flags, change] of cases) {
      const { ctx, sent } = setUp();
      await pageSet.run!(ctx, pageSet.input.parse({ doc: DOC_A, ...flags }));
      expect(sent).toEqual([{ pages: [change] }]);
    }
    // --no-locked beside --add, or beside a move, is a second change.
    for (const flags of [
      { add: 'slide', locked: false },
      { page: '2', move: 1, locked: false },
      { changes: 'c', locked: true },
    ]) {
      const { ctx } = setUp(undefined, undefined, '[{"op":"add","kind":"slide"}]');
      await expect(
        pageSet.run!(ctx, pageSet.input.parse({ doc: DOC_A, ...flags })),
      ).rejects.toMatchObject({ message: expect.stringContaining('--locked') });
    }
  });

  it('checks --changes with change_pages’ own schema, naming the change and field', async () => {
    const refused = async (input: string) => {
      const { ctx, sent } = setUp(undefined, undefined, input);
      const out = await pageSet.run!(
        ctx,
        pageSet.input.parse({ doc: DOC_A, changes: 'c.json' }),
      ).catch((e: unknown) => e);
      expect(sent).toEqual([]);
      return out;
    };
    expect(
      await refused('[{"op":"add","kind":"slide"},{"op":"set","page":2,"locked":"yes"}]'),
    ).toMatchObject({
      code: 'invalid_value',
      message: expect.stringMatching(/^change 2 locked: /),
    });
    expect(await refused('[{"op":"fly"}]')).toMatchObject({
      message: expect.stringMatching(/^change 1 op: /),
    });
    expect(await refused('[7]')).toMatchObject({ message: expect.stringMatching(/^change 1: /) });
  });

  it('prints the texts a layout put on each page, by ref and slot, marking the samples', async () => {
    const laid = {
      ...ANSWER,
      pages: [
        {
          ...ANSWER.pages[0]!,
          texts: [
            { ref: 'n1', slot: 'title', text: 'Your title', sample: true as const },
            { ref: 'n2', part: 'stats[0].value', slot: null, text: '73%' },
          ],
        },
      ],
    };
    const { ctx } = setUp(undefined, () => Response.json(laid));
    const out = await pageSet.run!(
      ctx,
      pageSet.input.parse({ doc: DOC_A, page: '1', layout: 'slide-cover' }),
    );
    expect(pageSet.text!(out)).toEqual([
      '~ Added page 2 (slide, Slide (16:9)).',
      '1  slide  slide  -960,-540 1920x1080  Cover',
      '   n1  title  "Your title"  (sample)',
      '   n2 stats[0].value  -  "73%"',
    ]);
  });
});

describe('tab style and style_document', () => {
  const STYLED = {
    tab: { id: ONE, rev: 6 },
    lines: ['Restyled the tab: theme forest.'],
    pages: [],
    articles: [],
    changesetId: null,
  };

  it('restyles every tab it can reach, one edit each, or the tab named', async () => {
    const { ctx, sent } = setUp(undefined, () => Response.json(STYLED));
    const out = await tabStyle.run!(ctx, tabStyle.input.parse({ doc: DOC_A, theme: 'forest' }));
    expect(sent).toEqual([
      { pages: [{ op: 'tab_style', theme: 'forest' }] },
      { pages: [{ op: 'tab_style', theme: 'forest' }] },
    ]);
    expect(out.tabs.map((t) => t.name)).toEqual(['Details', 'Overview']);
    expect(tabStyle.text!(out)[0]).toBe('~ "Details": Restyled the tab: theme forest.');
    expect(tabStyle.quiet!(out)).toEqual([TWO, ONE]);
    const one = setUp(undefined, () => Response.json(STYLED));
    await tabStyle.run!(
      one.ctx,
      tabStyle.input.parse({
        doc: DOC_A,
        tab: 'Overview',
        style: 'auto',
        finish: 'sketch',
        font: 'inter',
      }),
    );
    expect(one.sent).toEqual([
      { pages: [{ op: 'tab_style', style: 'auto', font: 'inter', finish: 'sketch' }] },
    ]);
  });

  it('asks for a look, and names the tabs restyled before a refusal', async () => {
    const { ctx, sent } = setUp();
    await expect(tabStyle.run!(ctx, tabStyle.input.parse({ doc: DOC_A }))).rejects.toMatchObject({
      message: 'Give at least one of style, theme, font and finish.',
      hint: 'give --style, --theme, --font or --finish',
    });
    expect(sent).toEqual([]);
    let calls = 0;
    const second = setUp(undefined, () =>
      calls++ === 0
        ? Response.json(STYLED)
        : Response.json({ error: 'invalid_value', message: 'Unknown theme.' }, { status: 400 }),
    );
    await expect(
      tabStyle.run!(second.ctx, tabStyle.input.parse({ doc: DOC_A, theme: 'nope' })),
    ).rejects.toMatchObject({
      code: 'invalid_value',
      message: 'Unknown theme. ("Details" restyled first)',
      hint: 'see the flags with: livedocuments tab style --help',
    });
    // The api failing part way names them too; failing at the first is the failure itself.
    let tries = 0;
    const down = () => new Response('down', { status: 500 });
    const partWay = setUp(undefined, () => (tries++ === 0 ? Response.json(STYLED) : down()));
    expect(await styleTabs(partWay.api, DOC_A, undefined, { theme: 'x' }, 'mcp')).toMatchObject({
      ok: false,
      message: expect.stringContaining('("Details" restyled first)'),
    });
    await expect(
      styleTabs(setUp(undefined, down).api, DOC_A, undefined, { theme: 'x' }, 'mcp'),
    ).rejects.toMatchObject({ status: 500 });
    const first = setUp(undefined, () =>
      Response.json({ error: 'tab_locked', message: 'Locked.' }, { status: 400 }),
    );
    expect(await styleTabs(first.api, DOC_A, ONE, { theme: 'x' }, 'mcp')).toEqual({
      ok: false,
      code: 'tab_locked',
      message: 'Locked.',
    });
  });

  it('names a tab by its id when the document does not list it', async () => {
    const api = fakeApi({
      ...library,
      ...tabsOfA,
      [tabPath('extra')]: { tab: { id: 'extra', elements: [] } },
      [`${tabPath('extra')}/pages`]: () =>
        Response.json({ ...STYLED, tab: { id: 'extra', rev: 1 } }),
    });
    const done = await styleTabs(api, DOC_A, 'extra', { font: 'inter' }, 'cli');
    expect(done).toMatchObject({ ok: true, tabs: [{ tabId: 'extra', name: 'extra' }] });
  });

  it('says a document with no tab it can reach has none, never an empty answer', async () => {
    const api = fakeApi({ [`/documents/${DOC_A}`]: { document: { id: DOC_A, tabs: [] } } });
    expect(await styleTabs(api, DOC_A, undefined, { font: 'inter' }, 'mcp')).toEqual({
      ok: false,
      code: 'tab_needed',
      message: 'This document has no tab you can reach.',
    });
  });
});

// Work Tracker 1767: the CLI's list_layouts, one category of a kind's layouts with when to use each, no api call.
describe('page layouts', () => {
  it('lists one category of a kind, each layout with its id, name and when to use it', async () => {
    const ctx = contextOf(fakeApi({}));
    const out = await pageLayouts.run!(
      ctx,
      pageLayouts.input.parse({ kind: 'slide', category: 'data' }),
    );
    const expected = layoutsInCategory('slide', 'data')!.layouts;
    expect(out.layouts.map((l) => l.id)).toEqual(expected.map((l) => l.id));
    expect(out.job).toBe(layoutsInCategory('slide', 'data')!.category.job);
    expect(pageLayouts.text!(out)[0]).toBe(
      `${expected[0]!.id}  ${JSON.stringify(expected[0]!.label)}  ${expected[0]!.whenToUse}`,
    );
    expect(pageLayouts.quiet!(out)).toEqual(expected.map((l) => l.id));
    expect(pageLayouts.text!({ ...out, layouts: [] })).toEqual([
      'no layouts of this kind in this category',
    ]);
  });

  it('takes only a laid-out kind and one of the eleven categories', () => {
    expect(pageLayouts.input.safeParse({ kind: 'article', category: 'data' }).success).toBe(false);
    expect(pageLayouts.input.safeParse({ kind: 'slide', category: 'charts' }).success).toBe(false);
  });
});
