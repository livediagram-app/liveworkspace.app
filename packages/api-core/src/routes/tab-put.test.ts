import {
  TAB_BASE_DIGEST_HEADER,
  TAB_BASE_REV_HEADER,
  tabSaveDigest,
} from '@liveworkspace/api-schema/tab-delta';
import { SOMEONE } from '@liveworkspace/automations/room';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ItemRouteContext } from './access';
import {
  createTabPut,
  keepStoredNames,
  withoutForeignPictures,
  type TabSaveBindings,
  type TabSaveItem,
} from './tab-put';

// Who a Tab Added rule hears made the tab; the engine that asks is @liveworkspace/automations', tested there.
const makers = vi.hoisted((): object[] => []);
vi.mock('@liveworkspace/automations/room', async (original) => ({
  ...(await original<typeof import('@liveworkspace/automations/room')>()),
  asTabWriter: async (
    _host: object,
    _kind: string,
    who: () => Promise<object>,
    run: () => Promise<boolean>,
  ) => {
    makers.push(await who());
    return run();
  },
}));

// The whole-tab save's own steps over stand-ins: what each refusal answers, the order a product's steps run in, and
// what is written and told. Each product's tab-put tests run its binding over its real store and room.

type Tab = { id: string; name: string; elements: object[]; targetName?: string; marks?: string[] };
type Stored = Tab & { rev: number; orderIndex: number; connection?: never };
type Ctx = ItemRouteContext<object>;
type Writer = { id: string; name: string | null; color: string | null };
type Bindings = TabSaveBindings<
  Ctx,
  TabSaveItem,
  Tab,
  Stored,
  { tab: Tab },
  string | null,
  string,
  string[],
  string,
  object,
  Writer
>;

const item: TabSaveItem = {
  id: 'i1',
  ownerId: 'user_ana',
  teamId: null,
  name: 'Plan',
  nextOrderIndex: 7,
};
const box = { id: 'a' };
const tab = (over: Partial<Tab> = {}): Tab => ({ id: 't1', name: 'One', elements: [box], ...over });
const stored = (over: Partial<Stored> = {}): Stored => ({
  ...tab({ name: 'Stored' }),
  rev: 3,
  orderIndex: 2,
  ...over,
});
const STALE = new Error('stale');

async function* pagesOf(...pages: string[][]) {
  yield* pages;
}

function setup(
  over: Partial<Bindings> & {
    tabs?: (Stored | null)[];
    scope?: string | null;
    grant?: null;
    writer?: Writer | null;
    pages?: string[][];
    writes?: (number | Error)[];
  } = {},
) {
  const { tabs = [stored()], scope = null, grant, writer, pages = [], writes = [], ...rest } = over;
  const order: string[] = [];
  const waits: unknown[] = [];
  const getTab = vi.fn(async () => (tabs.length > 1 ? tabs.shift()! : tabs[0]!));
  const write = vi.fn(async (_step: object, _tab: Tab, _at: object) => {
    const next = writes.shift() ?? 4;
    if (next instanceof Error) throw next;
    return next;
  });
  const email = vi.fn(async (_env: object, mail: { comments: () => object[] }) => mail.comments());
  const push = vi.fn((_ctx: object, _news: object): Promise<unknown> | null =>
    Promise.resolve('pushed'),
  );
  const merges = vi.fn(async function* (_env: object, _tab: string, _after: object) {
    yield* pagesOf(...pages);
  });
  const answer = (status: number) => (body?: unknown) => Response.json(body ?? null, { status });
  const routes = createTabPut<Ctx, TabSaveItem, Tab, Stored>()({
    idKey: 'itemId',
    tokenMessage: (id, tabId) => `use ${id} ${tabId}`,
    responses: {
      json: (body, init) => Response.json(body, init),
      badRequest: answer(400),
      notFound: () => answer(404)(),
      conflict: (reason) => answer(409)(reason),
      payloadTooLarge: () => answer(413)(),
    },
    grantOn: () =>
      grant === null
        ? null
        : { role: 'edit' as const, tabScope: scope, shareCode: null, community: false },
    readBody: async (ctx) => await ctx.request.json<Record<string, unknown>>(),
    migrate: (body) => body as unknown as Tab,
    isValidTab: (t) => Array.isArray(t.elements),
    tooLarge: (_request, t) => t.name === 'huge',
    mayConnect: (t) => t.name !== 'board',
    attempts: 2,
    getTab,
    changesets: {
      seenHeader: 'X-Seen',
      parseSeen: (header) => (header && /^\d+$/.test(header) ? Number(header) : null),
      mergeWindowMs: 1000,
      pages: merges,
      mergeInto: (t, page) => ({
        tab: { ...t, marks: [...(t.marks ?? []), ...page] },
        merged: page.length,
        superseded: page.includes('old') ? 1 : 0,
      }),
    },
    ledger: {
      fetch: async (_env, _id, _tabId, cursor) => cursor,
      apply: (t, fetched) => ({ tab: { ...t, marks: [...(t.marks ?? []), `at ${fetched}`] } }),
    },
    changes: null,
    place: null,
    keepFields: (_step, body, records) => {
      order.push(`keep ${records} ${body.name}`);
      return 'kept';
    },
    confine: async (step, body) => {
      order.push(`confine ${step.scope}`);
      keepStoredNames(body, step.stored);
      return body;
    },
    keepNewer: null,
    writerOf: async () =>
      writer === undefined ? { id: 'user_ana', name: 'Ana', color: 'red' } : writer,
    asksWriterFirst: false,
    sign: ({ elements, writer: w }) => elements.map((e) => ({ ...e, by: w?.name ?? 'nobody' })),
    lock: null,
    write,
    storeTab: async (run) => {
      await run();
      return true;
    },
    isStale: (err) => err === STALE,
    saysWhoMadeTab: false,
    written: null,
    indexApp: () => null,
    comments: { newBy: (next, previous) => [{ next, previous }], email, push },
    forReader: (elements, owner) => elements.map((e) => ({ ...e, seenBy: owner })),
    ...rest,
  });
  const ctxOf = (body: unknown, headers: Record<string, string> = {}, more: Partial<Ctx> = {}) =>
    ({
      request: new Request('https://api.test/api/items/i1/tabs/t1', {
        method: 'PUT',
        headers,
        body: JSON.stringify(body),
      }),
      env: {},
      url: new URL('https://api.test/'),
      segments: [],
      accountUserId: null,
      verifiedUserId: null,
      accountEmail: 'ana@example.test',
      resolveOwner: () => 'user_ana',
      waitUntil: (p: unknown) => void waits.push(p),
      ...more,
    }) as Ctx;
  const save = (body: unknown = tab(), headers?: Record<string, string>, more?: Partial<Ctx>) =>
    routes.handleTabPut(ctxOf(body, headers, more), item, 't1', 'user_ana');
  const written = (call = 0) => write.mock.calls[call]![1];
  return { routes, ctxOf, save, write, written, getTab, merges, email, push, order, waits };
}

const quiet = (level: 'info' | 'warn') => vi.spyOn(console, level).mockImplementation(() => {});
afterEach(() => void vi.restoreAllMocks());

describe('who may save a whole tab', () => {
  it('refuses a token, saying what to call instead', async () => {
    const info = quiet('info');
    const { routes, ctxOf } = setup();
    expect(routes.refuseTokenTabPut(ctxOf({}), 'i1', 't1')).toBeNull();
    const refused = routes.refuseTokenTabPut(ctxOf({}, {}, { token: { id: 'k' } }), 'i1', 't1')!;
    expect(refused.status).toBe(405);
    expect(await refused.json()).toEqual({ error: 'use_changesets', message: 'use i1 t1' });
    expect(info).toHaveBeenCalledWith('[changeset] whole-tab-refused', {
      itemId: 'i1',
      tabId: 't1',
      tokenId: 'k',
    });
  });

  it('confines a one-tab grant, and never makes its tab again', async () => {
    const confined = setup({ scope: 't1' });
    expect((await confined.save(tab({ name: 'Renamed' }))).status).toBe(200);
    expect(confined.written().name).toBe('Stored');
    expect(confined.order).toEqual(['keep 0 Renamed', 'confine t1']);
    const gone = setup({ scope: 't1', tabs: [null] });
    expect((await gone.save()).status).toBe(404);
    expect(gone.write).not.toHaveBeenCalled();
  });

  it('asks the confined rules of nobody else', async () => {
    for (const over of [{}, { grant: null }] as const) {
      const { save, order, written } = setup(over);
      await save(tab({ name: 'Renamed' }));
      expect(order).toEqual(['keep 0 Renamed']);
      expect(written().name).toBe('Renamed');
    }
  });
});

describe('what a save is refused for', () => {
  it('answers a body it cannot read, a tab that is not one and one over the cap', async () => {
    const unread = Response.json(null, { status: 400 });
    expect(await setup({ readBody: async () => unread }).save()).toBe(unread);
    expect((await setup().save({ id: 't1' })).status).toBe(400);
    expect((await setup().save(tab({ name: 'huge' }))).status).toBe(413);
  });

  it('answers a save over a newer copy as stale', async () => {
    quiet('info');
    const { save, write } = setup();
    expect((await save(tab(), { [TAB_BASE_REV_HEADER]: '2' })).status).toBe(409);
    expect(write).not.toHaveBeenCalled();
    expect((await save(tab(), { [TAB_BASE_REV_HEADER]: '3' })).status).toBe(200);
  });

  it('answers a closing save behind someone else’s as stale, each time it reads the tab', async () => {
    quiet('info');
    quiet('warn');
    const closing = (own: object) => ({
      [TAB_BASE_REV_HEADER]: '3',
      [TAB_BASE_DIGEST_HEADER]: tabSaveDigest(own),
    });
    expect((await setup().save(tab(), closing(stored()))).status).toBe(200);
    const refused = setup();
    const res = await refused.save(tab(), closing(tab({ name: 'Mine' })));
    expect([res.status, await res.json()]).toEqual([409, 'stale_base']);
    expect(refused.write).not.toHaveBeenCalled();
    // Their save wins the race for the revision this one named.
    const raced = setup({ tabs: [stored({ rev: 2 }), stored()], writes: [STALE] });
    expect((await raced.save(tab(), closing(tab({ name: 'Mine' })))).status).toBe(409);
    expect(raced.write).toHaveBeenCalledTimes(1);
  });

  it('never blanks a tab that holds something unless the editor says it means to', async () => {
    const blank = tab({ elements: [] });
    const { save } = setup();
    const res = await save(blank);
    expect([res.status, await res.json()]).toEqual([409, 'empty_tab_overwrite_blocked']);
    expect((await save(blank, { 'X-Allow-Empty': '1' })).status).toBe(200);
    expect((await setup({ tabs: [null] }).save(blank)).status).toBe(200);
    expect((await setup({ tabs: [stored({ elements: [] })] }).save(blank)).status).toBe(200);
  });

  it('answers the product’s own refusal before anything is merged, and reads again when told to', async () => {
    const no = Response.json(null, { status: 422 });
    const refused = setup({ place: async () => no });
    expect(await refused.save()).toBe(no);
    expect(refused.order).toEqual([]);
    const answers = ['again' as const, null];
    const place = vi.fn(async () => answers.shift()!);
    const again = setup({ place });
    expect((await again.save()).status).toBe(200);
    expect(again.getTab).toHaveBeenCalledTimes(2);
  });

  it('answers a merged tab the store measures over its cap, and throws what it does not know', async () => {
    const full = setup({ storeTab: async () => false });
    expect((await full.save()).status).toBe(413);
    await expect(setup({ writes: [new Error('down')] }).save()).rejects.toThrow('down');
  });
});

describe('what is written', () => {
  it('stores the tab at the revision read, in its place, without its row’s fields', async () => {
    const { save, write } = setup();
    const sent = { ...tab(), rev: 99, itemId: 'x', orderIndex: 50, updatedAt: 1, connection: {} };
    const res = await save(sent);
    const [, body, at] = write.mock.calls[0]!;
    expect(body).toEqual({
      id: 't1',
      name: 'One',
      elements: [{ id: 'a', by: 'Ana' }],
      marks: ['at null'],
    });
    expect(at).toEqual({ orderIndex: 2, expected: 3, connection: undefined });
    expect(await res.json()).toMatchObject({
      tab: {
        itemId: 'i1',
        rev: 4,
        orderIndex: 2,
        elements: [{ id: 'a', by: 'Ana', seenBy: 'user_ana' }],
      },
    });
  });

  it('puts a new tab last, and says who made it where a rule may ask', async () => {
    const made = setup({ tabs: [null], saysWhoMadeTab: true, writer: null });
    expect((await made.save()).status).toBe(200);
    expect(made.write.mock.calls[0]![2]).toMatchObject({ orderIndex: 7, expected: 0 });
    expect(made.written().elements).toEqual([{ id: 'a', by: 'nobody' }]);
    await setup({ tabs: [null], saysWhoMadeTab: true }).save();
    await setup({ saysWhoMadeTab: true }).save();
    await setup({ tabs: [null] }).save();
    expect(makers).toEqual([
      { by: { id: 'user_ana', name: SOMEONE.name, color: SOMEONE.color }, role: 'editor' },
      { by: { id: 'user_ana', name: 'Ana', color: 'red' }, role: 'editor' },
    ]);
  });

  it('merges the changesets its editor had not seen, then the room’s ledger', async () => {
    const info = quiet('info');
    const { save, written, merges, order } = setup({ pages: [['c1', 'c2'], ['old']] });
    await save(tab(), { 'X-Seen': '2', 'X-Room-Cursor': '9' });
    expect(merges.mock.calls[0]![2]).toEqual({ afterRev: 2 });
    expect(written().marks).toEqual(['c1', 'c2', 'old', 'at 9']);
    expect(order).toEqual(['keep 3 One']);
    expect(info.mock.calls).toEqual([
      ['[changeset] merged-on-save', { itemId: 'i1', tabId: 't1', records: 3, elements: 3 }],
      ['[changeset] superseded-on-save', { itemId: 'i1', tabId: 't1', elements: 1 }],
    ]);
  });

  it('merges the last window for an editor that does not say, and logs a header it cannot read', async () => {
    const warn = quiet('warn');
    const { save, merges } = setup();
    await save();
    expect(merges.mock.calls[0]![2]).toEqual({ since: expect.any(Number) });
    expect(warn).not.toHaveBeenCalled();
    await save(tab(), { 'X-Seen': 'x' });
    expect(warn).toHaveBeenCalledWith('[changeset] seen-invalid', {
      itemId: 'i1',
      tabId: 't1',
      length: 1,
    });
  });

  it('merges a save over the stored tab by what it says it changed', async () => {
    const warn = quiet('warn');
    const changes: Bindings['changes'] = {
      header: 'X-Changes',
      read: (header) => (header === null || header === 'bad' ? null : header.split(',')),
      mergeOver: (s, sent, changed) => ({ ...s, ...sent, marks: changed }),
    };
    const { save, written } = setup({ changes });
    await save(tab(), { 'X-Changes': 'a,b' });
    expect(written(0).marks).toEqual(['a', 'b']);
    await save();
    expect(written(1).marks).toEqual(['at null']);
    expect(warn).not.toHaveBeenCalled();
    await save(tab(), { 'X-Changes': 'bad' });
    expect(written(2).marks).toEqual(['at null']);
    expect(warn).toHaveBeenCalledWith('[tab-save] changes-invalid', expect.anything());
    const made = setup({ changes, tabs: [null] });
    await made.save(tab(), { 'X-Changes': 'a' });
    expect(made.written().marks).toEqual(['at null']);
  });

  it('gives the product’s own rules the last word, in order', async () => {
    const { save, written, order } = setup({
      keepNewer: (_step, body) => {
        order.push('newer');
        body.elements = [...body.elements, { id: 'b' }];
      },
      lock: async (_step, t) => {
        order.push(`lock ${t.elements.length}`);
        return { ...t, name: 'Locked' };
      },
      written: async (_step, saved) =>
        void order.push(`written ${saved.rev} ${saved.kept} ${saved.writer?.name}`),
    });
    await save();
    expect(order).toEqual(['keep 0 One', 'newer', 'lock 2', 'written 4 kept Ana']);
    expect(written().name).toBe('Locked');
  });

  it('tries a lost race once more over what won, and then says the tab is busy', async () => {
    const warn = quiet('warn');
    const won = setup({ tabs: [stored(), stored({ rev: 8 })], writes: [STALE, 9] });
    expect((await won.save()).status).toBe(200);
    expect(won.write.mock.calls[1]![2]).toMatchObject({ expected: 8 });
    expect(warn).toHaveBeenCalledWith('[changeset] lost-race', {
      itemId: 'i1',
      tabId: 't1',
      attempt: 1,
      write: 'save',
    });
    const busy = await setup({ writes: [STALE, STALE] }).save();
    expect([busy.status, await busy.json()]).toEqual([409, 'tab_busy']);
  });

  it('uses the copy a delta save already read for its first attempt alone', async () => {
    quiet('warn');
    const { routes, ctxOf, getTab, write } = setup({ writes: [STALE, 9] });
    const read = tab() as unknown as Record<string, unknown>;
    const out = await routes.writeTabSave(ctxOf({}), item, 't1', 'user_ana', read, {
      stored: stored({ rev: 5 }),
    });
    expect(out).toMatchObject({ rev: 9 });
    expect(write.mock.calls[0]![2]).toMatchObject({ expected: 5 });
    expect(getTab).toHaveBeenCalledTimes(1);
  });

  it('asks who the writer is before the first attempt where the product says so, and once', async () => {
    quiet('warn');
    const writerOf = vi.fn(async () => ({ id: 'user_ana', name: 'Ana', color: null }));
    const first = setup({ writerOf, asksWriterFirst: true, writes: [STALE, 9] });
    await first.save();
    expect(writerOf).toHaveBeenCalledTimes(1);
  });
});

describe('a connected tab', () => {
  const connection = { id: 'cn_abcdefghijklmnop', app: 'livediagram', itemId: 'd1' };

  it('keeps the connection a save makes, and confirms it with the index', async () => {
    const made = setup({ tabs: [null] });
    const res = await made.save({ ...tab({ elements: [] }), connection });
    const body = await res.json<{ tab: { connection?: object } }>();
    expect(body.tab.connection).toMatchObject(connection);
    expect(made.write.mock.calls[0]![2]).toMatchObject({ connection });
    expect(made.waits).toHaveLength(3);
    // Nothing to outlive the answer: the index's sweep settles it.
    const bare = setup({ tabs: [null] });
    const sent = { ...tab({ elements: [] }), connection };
    expect((await bare.save(sent, {}, { waitUntil: undefined })).status).toBe(200);
  });

  it('never connects a tab of a kind that may not hold one', async () => {
    const { save, write } = setup({ tabs: [null] });
    await save({ ...tab({ name: 'board', elements: [] }), connection });
    expect(write.mock.calls[0]![2]).toMatchObject({ connection: undefined });
  });

  it('answers the connection already stored', async () => {
    const held = setup({ tabs: [stored({ connection: connection as never })] });
    expect(await (await held.save()).json()).toMatchObject({ tab: { connection } });
    expect(held.waits).toHaveLength(2);
  });
});

describe('who is told of new comments', () => {
  it('tells them by email and on the phone, off the answer', async () => {
    const { save, email, push, waits } = setup();
    await save();
    expect(email.mock.calls[0]![1]).toMatchObject({
      item: { id: 'i1', ownerId: 'user_ana', name: 'Plan', teamId: null },
      authorId: 'user_ana',
      authorName: 'Ana',
      authorFallbackName: 'ana@example.test',
      agent: false,
      tabId: 't1',
    });
    expect(await waits[0]).toEqual([{ next: [{ id: 'a', by: 'Ana' }], previous: [box] }]);
    expect(push.mock.calls[0]![1]).toMatchObject({ item, tabId: 't1', previous: [box] });
    expect(waits).toHaveLength(2);
  });

  it('tells nobody where the product says so, or with nothing to outlive the answer', async () => {
    const none = setup({ comments: null });
    await none.save();
    expect(none.waits).toEqual([]);
    const quietPush = setup({ writer: null });
    quietPush.push.mockReturnValue(null);
    await quietPush.save();
    expect(quietPush.email.mock.calls[0]![1]).toMatchObject({ authorName: null });
    expect(quietPush.waits).toHaveLength(1);
    const bare = setup();
    await bare.save(tab(), {}, { waitUntil: undefined });
    expect(bare.email).not.toHaveBeenCalled();
  });
});

describe('what a confined save keeps and may not place', () => {
  it('keeps the stored name and the file name beside it', () => {
    const body = tab({ name: 'New', targetName: 'file' });
    keepStoredNames(body, tab({ name: 'Old' }));
    expect(body).toEqual({ id: 't1', name: 'Old', elements: [box] });
    keepStoredNames(body, tab({ name: 'Old', targetName: 'kept' }));
    expect(body.targetName).toBe('kept');
  });

  it('takes out a picture that is neither its tab’s nor its writer’s', async () => {
    const image = (id: string) => ({ id, type: 'image', imageId: id });
    const body = { elements: [image('mine'), image('tab'), image('theirs')] };
    const kept = await withoutForeignPictures(body, {
      stored: { elements: [image('tab')] },
      ownersOf: async () =>
        new Map([
          ['mine', 'user_ana'],
          ['theirs', 'user_bo'],
        ]),
      writer: async () => 'user_ana',
      teams: null,
    });
    expect(kept.elements).toEqual([image('mine'), image('tab')]);
  });

  it('takes out a cover that is another tab’s picture, and keeps its writer’s own', async () => {
    const args = {
      stored: { elements: [] },
      ownersOf: async () =>
        new Map([
          ['mine', 'user_ana'],
          ['theirs', 'user_bo'],
        ]),
      writer: async () => 'user_ana',
      teams: null,
    };
    const covered = (imageId: string) => ({ elements: [], cover: { imageId } });
    expect(await withoutForeignPictures(covered('theirs'), args)).toEqual({ elements: [] });
    expect(await withoutForeignPictures(covered('mine'), args)).toEqual(covered('mine'));
  });
});
