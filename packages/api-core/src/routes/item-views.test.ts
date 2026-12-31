import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createItemViews, type ItemViewBindings, type ViewRequestOf } from './item-views';

type Tab = {
  id: string;
  rev: number;
  elements: { type: string; shape?: string }[];
  secret?: string;
};
type Item = { id: string; tabs: { id: string; outOfScope?: boolean }[] };
type TabView = 'outline' | 'show' | 'find';
type ItemView = 'overview' | 'parts';
type Env = { name: string };
type Ctx = { env: Env; waitUntil?: (promise: Promise<unknown>) => void };
type Bindings = ItemViewBindings<
  Env,
  Ctx,
  'item',
  Item,
  Tab,
  TabView,
  ItemView,
  string,
  { id: string; secret?: string }
>;

const tab = (id: string, extra: Partial<Tab> = {}): Tab => ({ id, rev: 3, elements: [], ...extra });
const COMMON = ['view', 'json', 'budget', 'door'];

function kit(over: Partial<Bindings> = {}) {
  const render = vi.fn<Bindings['render']>(({ view }) => ({
    ok: true,
    view,
    text: 'text',
    json: { view },
    fit: { state: 'full', estimate: 1 },
    elements: 2,
  }));
  const readSelections = vi.fn<Bindings['readSelections']>(
    async () =>
      [
        { mine: true, person: 'me', elementIds: ['a', 'b'] },
        { mine: false, person: 'them', elementIds: ['c'] },
      ] as unknown as Awaited<ReturnType<Bindings['readSelections']>>,
  );
  const viewed = vi.fn<Bindings['viewed']>(async () => {});
  const getTab = vi.fn<Bindings['getTab']>(async (_env, _item, id) => tab(id, { secret: 's' }));
  const tabBodiesInOrder = vi.fn<Bindings['tabBodiesInOrder']>(async () => []);
  const overview = vi.fn<Bindings['overview']>((_item, tabs) => ({ text: 'all', json: tabs }));
  const views = createItemViews<
    Env,
    Ctx,
    'item',
    Item,
    Tab,
    TabView,
    ItemView,
    string,
    { id: string; secret?: string }
  >({
    noun: 'item',
    json: (body, init) => Response.json(body, init),
    textPlain: (body, init) => new Response(body, init),
    tabViews: ['outline', 'show', 'find'],
    itemViews: ['overview', 'parts'],
    parameters: {
      outline: [...COMMON, 'only', 'coarse', 'style', 'all'],
      show: [...COMMON, 'ref'],
      find: [...COMMON, 'q'],
      overview: COMMON,
      parts: COMMON,
    },
    required: { show: 'ref', find: 'q' },
    diffAnswer: 'no diff here',
    limits: { budget: 100, ref: 4, find: 3, slowMs: 50, overviewBatch: 2 },
    lint: { run: (t) => `lint of ${t.id}`, text: (report) => `${report}!` },
    render,
    readForRender: null,
    isKnownElement: (el) => el.type === 'text',
    readSelections,
    getTab,
    tabBodiesInOrder,
    overviewTab: (t, community) => (community ? { ...t, secret: undefined } : t),
    factsOf: (t) => ({ id: t.id, secret: t.secret }),
    overview,
    answerItemView: null,
    viewed,
    ...over,
  });
  const waited: Promise<unknown>[] = [];
  const ctx: Ctx = { env: { name: 'env' }, waitUntil: (p) => void waited.push(p) };
  return { ...views, ctx, render, readSelections, viewed, getTab, tabBodiesInOrder, overview };
}

const url = (query: string) => new URL(`https://x.test/?${query}`);
const ask = (request: Partial<ViewRequestOf<TabView>> = {}, json = false) => ({
  request: { view: 'outline' as const, ...request },
  json,
});
const ITEM: Item = { id: 'D', tabs: [{ id: 't1' }, { id: 't2' }] };

let info: ReturnType<typeof vi.spyOn>;
let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  info = vi.spyOn(console, 'info').mockImplementation(() => {});
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => void vi.restoreAllMocks());

describe('parseViewQuery', () => {
  const refused = async (query: string, scope: 'tab' | 'item' = 'tab', over = {}) => {
    const { parseViewQuery } = kit(over);
    const answer =
      scope === 'tab' ? parseViewQuery(url(query), 'tab') : parseViewQuery(url(query), 'item');
    expect(answer).toBeInstanceOf(Response);
    expect((answer as Response).status).toBe(400);
    return (answer as Response).json<{ error: string; message: string }>();
  };

  it('is null without a view, and reads every parameter', () => {
    const { parseViewQuery } = kit();
    expect(parseViewQuery(url('json=1'), 'tab')).toBeNull();
    expect(
      parseViewQuery(
        url('view=outline&json=1&budget=9&door=mcp&only=ab&coarse=1&style=1&all=1'),
        'tab',
      ),
    ).toEqual({
      request: {
        view: 'outline',
        budget: 9,
        door: 'mcp',
        only: 'ab',
        coarse: true,
        style: true,
        all: true,
      },
      json: true,
    });
    expect(parseViewQuery(url('view=show&ref=ab'), 'tab')).toEqual({
      request: { view: 'show', door: 'cli', ref: 'ab' },
      json: false,
    });
    expect(parseViewQuery(url('view=find&q=😀😀😀'), 'tab')).toMatchObject({
      request: { q: '😀😀😀' },
    });
    expect(parseViewQuery(url('view=parts'), 'item')).toEqual({
      request: { view: 'outline', door: 'cli' },
      json: false,
      item: 'parts',
    });
  });

  it.each([
    ['view=overview', 'view takes outline, show, find here'],
    ['view=diff', 'no diff here'],
  ])('knows no tab view %s', async (query, message) => {
    expect(await refused(query)).toEqual({ error: 'unknown_view', message });
  });

  it('knows no tab view on the item, and says where the lint is', async () => {
    expect(await refused('view=outline', 'item')).toEqual({
      error: 'unknown_view',
      message: 'view takes overview, parts here',
    });
    expect((await refused('view=lint', 'item')).message).toContain('the lint is a tab view');
  });

  it('knows no lint where the product has none', async () => {
    const message = 'view takes outline, show, find here';
    expect(await refused('view=lint', 'tab', { lint: null })).toEqual({
      error: 'unknown_view',
      message,
    });
  });

  it.each([
    ['view=outline&ref=a', 'ref does not apply to view outline'],
    ['view=outline&nope=1', 'nope does not apply to view outline'],
    ['view=outline&json=2', 'json takes 1'],
    ['view=outline&coarse=0', 'coarse takes 1'],
    ['view=outline&budget=0', 'budget takes a whole number from 1 to 100'],
    ['view=outline&budget=101', 'budget takes a whole number from 1 to 100'],
    ['view=outline&budget=1.5', 'budget takes a whole number from 1 to 100'],
    ['view=outline&door=web', 'door takes cli or mcp'],
    ['view=outline&only=', 'only takes a ref of 1 to 4 characters'],
    ['view=show&ref=abcde', 'ref takes a ref of 1 to 4 characters'],
    ['view=show', 'view show needs ref'],
    ['view=find&q=', 'q takes 1 to 3 characters'],
    ['view=find&q=abcd', 'q takes 1 to 3 characters'],
    ['view=lint&budget=1', 'budget does not apply to view lint'],
    ['view=lint&json=0', 'json takes 1'],
  ])('refuses %s', async (query, message) => {
    expect(await refused(query)).toEqual({ error: 'invalid_value', message });
  });

  it('reads the lint, as text or JSON', () => {
    const { parseViewQuery } = kit();
    expect(parseViewQuery(url('view=lint'), 'tab')).toEqual({ lint: true, json: false });
    expect(parseViewQuery(url('view=lint&json=1'), 'tab')).toEqual({ lint: true, json: true });
  });
});

describe('answerTabView', () => {
  it('answers the text or the JSON, with the revision, and counts the view', async () => {
    const { answerTabView, ctx, viewed, render } = kit();
    const res = await answerTabView(ctx, ask(), ITEM, tab('t1'), 'user_1');
    expect(res.headers.get('ETag')).toBe('W/"3"');
    expect(await res.text()).toBe('text');
    expect(render.mock.calls[0]![2]).toEqual({ rev: 3, tabIds: ['t1', 't2'], selected: undefined });
    const asJson = await answerTabView(ctx, ask({}, true), ITEM, tab('t1'), 'user_1');
    expect(asJson.headers.get('ETag')).toBe('W/"3"');
    expect(await asJson.json()).toEqual({ view: 'outline' });
    expect(viewed.mock.calls).toEqual([
      [ctx.env, 'outline'],
      [ctx.env, 'outline'],
    ]);
  });

  it('counts nothing where nothing can wait', async () => {
    const { answerTabView, viewed } = kit();
    await answerTabView({ env: { name: 'env' } }, ask(), ITEM, tab('t1'), 'user_1');
    expect(viewed).not.toHaveBeenCalled();
  });

  it("reads the caller's own selection for show selected alone", async () => {
    const { answerTabView, ctx, readSelections, render } = kit();
    await answerTabView(ctx, ask({ view: 'show', ref: 'ab' }), ITEM, tab('t1'), 'user_1');
    await answerTabView(ctx, ask({ view: 'outline', ref: 'selected' }), ITEM, tab('t1'), 'user_1');
    expect(readSelections).not.toHaveBeenCalled();
    await answerTabView(ctx, ask({ view: 'show', ref: 'selected' }), ITEM, tab('t1'), 'user_1');
    expect(render.mock.lastCall![2]).toMatchObject({ selected: ['a', 'b'] });
    expect(readSelections.mock.calls[0]!.slice(1, 3)).toEqual(['D', 't1']);
    expect(readSelections.mock.calls[0]![3]).not.toContain('user_1');
    expect(info).toHaveBeenCalledWith('[views] selection', {
      doc: 'D',
      tab: 't1',
      read: true,
      count: 2,
    });
    readSelections.mockResolvedValueOnce(null);
    await answerTabView(ctx, ask({ view: 'show', ref: 'selected' }), ITEM, tab('t1'), 'user_1');
    expect(render.mock.lastCall![2]).toMatchObject({ selected: null });
  });

  it('gives a render what its product reads for it', async () => {
    const { answerTabView, ctx, render } = kit({ readForRender: async () => ({ parts: [1] }) });
    await answerTabView(ctx, ask(), ITEM, tab('t1'), 'user_1');
    expect(render.mock.calls[0]![2]).toMatchObject({ parts: [1] });
  });

  it('answers a refused value, a missing ref and an ambiguous one', async () => {
    const { answerTabView, ctx, render, viewed } = kit();
    const ref = { message: 'm', input: 'x', candidates: [], stale: false };
    for (const [refusal, status] of [
      [{ error: 'invalid_value', message: 'no' }, 400],
      [{ error: 'target_not_found', ...ref }, 404],
      [{ error: 'target_ambiguous', ...ref }, 400],
    ] as const) {
      render.mockReturnValueOnce({ ok: false, refusal } as ReturnType<Bindings['render']>);
      const res = await answerTabView(ctx, ask(), ITEM, tab('t1'), 'user_1');
      expect(res.status).toBe(status);
      expect(await res.json()).toEqual(refusal);
    }
    expect(viewed).not.toHaveBeenCalled();
  });

  it('logs a cut budget, a slow render and the kinds it does not know', async () => {
    const { answerTabView, ctx, render } = kit();
    const elements = [
      { type: 'text' },
      { type: 'shape', shape: 'blob' },
      { type: 'shape', shape: 'blob' },
      { type: 'gone' },
    ];
    render.mockImplementationOnce(({ view }) => {
      vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 60);
      const fit = { state: 'cut', estimate: 40 };
      return { ok: true, view, text: 't', json: {}, fit, elements: 4 };
    });
    await answerTabView(ctx, ask({ budget: 10 }), ITEM, tab('t1', { elements }), 'user_1');
    expect(info).toHaveBeenCalledWith('[views] budget outline', {
      budget: 10,
      estimate: 40,
      state: 'cut',
    });
    expect(warn).toHaveBeenCalledWith('[views] slow outline', {
      ms: expect.any(Number),
      elements: 4,
    });
    expect(info).toHaveBeenCalledWith('[views] unknown kinds', {
      tab: 't1',
      'shape:blob': 2,
      gone: 1,
    });
  });

  it('answers the lint as text or JSON and counts it, or says it failed', async () => {
    const { answerTabView, ctx, viewed } = kit();
    const text = await answerTabView(ctx, { lint: true, json: false }, ITEM, tab('t1'), 'user_1');
    expect([await text.text(), text.headers.get('ETag')]).toEqual(['lint of t1!', 'W/"3"']);
    const json = await answerTabView(ctx, { lint: true, json: true }, ITEM, tab('t1'), 'user_1');
    expect(await json.json()).toBe('lint of t1');
    expect(viewed).toHaveBeenCalledTimes(2);

    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const broken = kit({
      lint: {
        run: () => {
          throw new Error('boom');
        },
        text: String,
      },
    });
    const res = await broken.answerTabView(ctx, { lint: true, json: false }, ITEM, tab('t1'), 'u');
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'lint_failed', message: 'lint unavailable' });
    expect(error).toHaveBeenCalledWith('[lint] failed', {
      where: 'view',
      tab: 't1',
      error: 'Error: boom',
    });
    expect(broken.viewed).not.toHaveBeenCalled();
  });
});

describe('answerOverview', () => {
  it('reads the bodies a batch at a time, and leaves out a tab that has none', async () => {
    const { answerOverview, ctx, tabBodiesInOrder, viewed, getTab } = kit();
    tabBodiesInOrder.mockResolvedValueOnce([tab('t1', { secret: 's' }), tab('t2')]);
    tabBodiesInOrder.mockResolvedValueOnce([tab('t3')]);
    const item = { id: 'D', tabs: ['t1', 't2', 't3', 't4'].map((id) => ({ id })) };
    const res = await answerOverview(ctx, ask({}, true), item, null);
    expect(await res.json()).toEqual([
      { id: 't1', outOfScope: false, facts: { id: 't1', secret: 's' } },
      { id: 't2', outOfScope: false, facts: { id: 't2' } },
      { id: 't3', outOfScope: false, facts: { id: 't3' } },
    ]);
    expect(tabBodiesInOrder.mock.calls.map((c) => c.slice(1))).toEqual([
      ['D', 0, 2],
      ['D', 2, 2],
    ]);
    expect(getTab).not.toHaveBeenCalled();
    expect(viewed).toHaveBeenCalledWith(ctx.env, 'overview');
    expect(info).toHaveBeenCalledWith(
      '[views] overview',
      expect.objectContaining({ doc: 'D', tabs: 3, batches: 2 }),
    );
  });

  it("reads one tab alone for a tab-scoped reader, and never another's", async () => {
    const { answerOverview, ctx, tabBodiesInOrder, getTab } = kit();
    const item = { id: 'D', tabs: [{ id: 't1' }, { id: 't2', outOfScope: true }] };
    const res = await answerOverview(ctx, ask({}, true), item, 't1');
    expect(await res.json()).toEqual([
      { id: 't1', outOfScope: false, facts: { id: 't1', secret: 's' } },
      { id: 't2', outOfScope: true },
    ]);
    expect(tabBodiesInOrder).not.toHaveBeenCalled();
    getTab.mockResolvedValueOnce(null);
    const gone = await answerOverview(ctx, ask({}, true), item, 't1');
    expect(await gone.json()).toEqual([{ id: 't2', outOfScope: true }]);
  });

  it('counts for a Community visitor only what they may read', async () => {
    const { answerOverview, ctx } = kit();
    const res = await answerOverview(ctx, ask({}, true), ITEM, 't1', true);
    expect(await res.json()).toEqual([{ id: 't1', outOfScope: false, facts: { id: 't1' } }]);
  });

  it('gives another item view to its product, and answers the overview itself', async () => {
    const answerItemView = vi.fn<NonNullable<Bindings['answerItemView']>>(
      async () => new Response('parts'),
    );
    const { answerOverview, ctx } = kit({ answerItemView });
    const text = async (item?: ItemView) =>
      (await answerOverview(ctx, { ...ask(), item }, ITEM, 't1')).text();
    expect(await text('parts')).toBe('parts');
    expect(answerItemView.mock.calls[0]![3]).toBe('t1');
    expect(await text('overview')).toBe('all');
    expect(await text()).toBe('all');
    expect(answerItemView).toHaveBeenCalledTimes(1);
  });
});
