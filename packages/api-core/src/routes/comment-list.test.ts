import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createCommentList,
  loggedCommentRoutes,
  type CommentContext,
  type CommentListBindings,
} from './comment-list';

type Env = { name: string };
type Ctx = CommentContext<Env>;
type Item = { id: string; ownerId: string; teamId: string | null };
type Tab = { id: string };
type Bindings = CommentListBindings<Env, Ctx, Item, Tab>;

const context = (query = '', over: Partial<Ctx> = {}): Ctx => ({
  env: { name: 'env' },
  request: new Request('https://x.test/'),
  url: new URL(`https://x.test/api/items/D/comments${query}`),
  segments: ['', 'api', 'D', 'comments'],
  token: null,
  accountEmail: null,
  resolveOwner: () => 'user_1',
  ...over,
});

// A reader of the tabs in `reads` (`all`: of the item), confined to `tabScope`.
function kit(
  reads: 'all' | string[],
  over: Partial<Bindings> = {},
  tabScope: string | null = null,
) {
  const threadsOf = vi.fn<Bindings['threadsOf']>((_env, _item, tab) => [
    { tab: tab.id, mentions: [{ handle: 'Ana', userId: 'user_ana' }] },
  ]);
  const listThreads = createCommentList<Env, Ctx, Item, Tab>({
    idKey: 'itemId',
    json: (body, init) => Response.json(body, init),
    getItem: async (_env, id) => (id === 'D' ? { id, ownerId: 'o', teamId: null } : null),
    missingItem: async () => new Response(null, { status: 410 }),
    gateRead: async (_ctx, _item, tabId) =>
      reads === 'all' || (tabId !== undefined && reads.includes(tabId)),
    deniedOnTab: async () => new Response(null, { status: 403 }),
    grantOn: () => ({ role: 'participate', tabScope }),
    tabIdsWithComments: async () => ['t1', 't2'],
    getTab: async (_env, _id, tabId) => ({ id: tabId }),
    threadsOf,
    listsAnEmptyScopedTab: true,
    ...over,
  });
  return { listThreads, threadsOf };
}

const listed = async (res: Response) =>
  (await res.json<{ threads: { tab: string }[] }>()).threads.map((t) => t.tab);

let info: ReturnType<typeof vi.spyOn>;
let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  info = vi.spyOn(console, 'info').mockImplementation(() => {});
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => void vi.restoreAllMocks());

describe('createCommentList', () => {
  it('lists every tab for a reader of the item, open threads unless asked, as that reader', async () => {
    const { listThreads, threadsOf } = kit('all');
    expect(await listed(await listThreads(context(), 'D'))).toEqual(['t1', 't2']);
    expect(threadsOf.mock.calls[0]!.slice(1)).toEqual(['D', { id: 't1' }, 'open', 'user_1']);
    await listThreads(context('?status=resolved'), 'D');
    expect(threadsOf.mock.lastCall![3]).toBe('resolved');
    expect(info).toHaveBeenCalledWith('[comments] listed', {
      itemId: 'D',
      status: 'open',
      tabsRead: 2,
      threads: 2,
    });
  });

  it('refuses a status it does not know, and an item that is gone', async () => {
    const { listThreads } = kit('all');
    const res = await listThreads(context('?status=odd'), 'D');
    expect([res.status, await res.json()]).toEqual([400, { error: 'invalid_status' }]);
    expect((await listThreads(context(), 'gone')).status).toBe(410);
  });

  it('lists only the tabs the caller reads, and refuses one who reads none', async () => {
    expect(await listed(await kit(['t2']).listThreads(context(), 'D'))).toEqual(['t2']);
    expect((await kit([]).listThreads(context(), 'D')).status).toBe(403);
    expect((await kit([], {}, 't9').listThreads(context(), 'D')).status).toBe(403);
    const none = { grantOn: () => null };
    expect((await kit([], none).listThreads(context(), 'D')).status).toBe(403);
  });

  it('answers a grant confined to a tab with no comments by what its product says', async () => {
    const empty = await kit(['t9'], {}, 't9').listThreads(context(), 'D');
    expect([empty.status, await listed(empty)]).toEqual([200, []]);
    const refusing = kit(['t9'], { listsAnEmptyScopedTab: false }, 't9');
    expect((await refusing.listThreads(context(), 'D')).status).toBe(403);
  });

  it('leaves out a tab that is gone or cannot be read, and says which could not', async () => {
    const getTab: Bindings['getTab'] = async (_env, _id, tabId) => {
      if (tabId === 't1') throw new Error('bad body');
      return null;
    };
    expect(await listed(await kit('all', { getTab }).listThreads(context(), 'D'))).toEqual([]);
    expect(warn.mock.calls).toEqual([
      ['[comments] list skipped tab', { itemId: 'D', tabId: 't1', error: 'Error: bad body' }],
    ]);
  });

  it("keeps people's ids from a Viewer and from nobody else", async () => {
    const idsFor = async (role: string) => {
      const grantOn = () => ({ role, tabScope: null });
      return (await kit('all', { grantOn }).listThreads(context(), 'D')).text();
    };
    expect(await idsFor('participate')).toContain('user_ana');
    expect(await idsFor('view')).not.toContain('user_ana');
  });
});

describe('loggedCommentRoutes', () => {
  const run = async (segments: string[], status: number | null, token: Ctx['token'] = null) => {
    const handle = loggedCommentRoutes<Ctx>({ idKey: 'itemId', ownVerb: 'own' }, () =>
      status === null ? null : Response.json({ error: 'no' }, { status }),
    );
    return handle(context('', { segments, token }));
  };
  const tab = ['', 'api', 'D', 'tabs', 't1', 'comments'];

  it('logs a refusal once, by its route and code, and nothing that was answered', async () => {
    await run(tab, 200);
    expect(await run(tab, null)).toBeNull();
    expect(warn).not.toHaveBeenCalled();
    await run(tab, 404, { id: 'tok' });
    await run(['', 'api', 'D', 'comments'], 403);
    await run([...tab, 'c1'], 403);
    await run([...tab, 'c1', 'reply'], 403);
    await run([...tab, 'c1', 'reply', 'more'], 403);
    await run(['', 'api', 'D'], 403);
    expect(warn.mock.calls.map((call: unknown[]) => call[1])).toEqual([
      { itemId: 'D', tabId: 't1', route: 'add', agent: true, code: 'no', status: 404 },
      { itemId: 'D', tabId: null, route: 'list', agent: false, code: 'no', status: 403 },
      { itemId: 'D', tabId: 't1', route: 'own', agent: false, code: 'no', status: 403 },
      { itemId: 'D', tabId: 't1', route: 'reply', agent: false, code: 'no', status: 403 },
      { itemId: 'D', tabId: 't1', route: 'reply', agent: false, code: 'no', status: 403 },
      { itemId: 'D', tabId: null, route: 'comments', agent: false, code: 'no', status: 403 },
    ]);
  });
});
