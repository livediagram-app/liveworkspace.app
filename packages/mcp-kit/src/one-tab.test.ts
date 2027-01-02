import { ApiError, type ApiClient } from '@liveworkspace/api-client';
import { describe, expect, it } from 'vitest';
import { oneTabClient, openedTab, runWithOneTab } from './one-tab';

const ITEM = { noun: 'project', collection: 'projects', tabRoutes: ['sheets', 'items'] };
const refusal = (code: string, status = 404) =>
  new ApiError(status, JSON.stringify({ error: code }));

/** An api that gives the tab `t1` of plan `p`, and asks for it as liveplanner's does. */
function world({ refuse = refusal('not_found'), hidden = true, tabs = ['t1', 't2'] } = {}) {
  const calls: string[] = [];
  const answer = (path: string): unknown => {
    calls.push(path);
    if (path === '/projects/p')
      return {
        project: {
          id: 'p',
          tabs: tabs.map((id) => (hidden && id !== 't1' ? { id, outOfScope: true } : { id })),
        },
      };
    if (path.endsWith('tabId=t1')) return { got: path };
    throw refuse;
  };
  const client = {
    json: async (path: string) => answer(path),
    text: async (path: string) => ({ body: JSON.stringify(answer(path)), etag: null }),
    fetch: async (path: string) => {
      try {
        return Response.json(answer(path));
      } catch (err) {
        const { status, body } = err as ApiError;
        return new Response(body, { status });
      }
    },
  } as ApiClient;
  return { calls, api: oneTabClient(client, ITEM) };
}

describe('a route that asks for the tab', () => {
  it('is asked again with the tab the item shows, by json, text and fetch', async () => {
    for (const ask of ['json', 'text', 'fetch'] as const) {
      const { calls, api } = world();
      const answer = await api[ask]('/projects/p/sheets?q=1');
      if (answer instanceof Response) expect(answer.status).toBe(200);
      expect(calls).toEqual([
        '/projects/p/sheets?q=1',
        '/projects/p',
        '/projects/p/sheets?q=1&tabId=t1',
      ]);
    }
  });

  it('shares one read among calls made at once, and is told the tab at once from then on', async () => {
    const { calls, api } = world();
    await Promise.all([api.json('/projects/p/sheets'), api.json('/projects/p/items')]);
    expect(calls.filter((c) => c === '/projects/p')).toHaveLength(1);
    calls.length = 0;
    await api.json('/projects/p/items/c1/threads');
    expect(calls).toEqual(['/projects/p/items/c1/threads?tabId=t1']);
  });

  it('takes the tab from the link the call opened, once it is refused and not before', async () => {
    const { calls, api } = world();
    await runWithOneTab(async () => {
      openedTab('p', 't1');
      await api.json('/projects/p/sheets');
    });
    expect(calls).toEqual(['/projects/p/sheets', '/projects/p/sheets?tabId=t1']);
  });

  it('keeps nothing of one call for the next', async () => {
    const { calls, api } = world();
    for (let n = 0; n < 2; n++) await runWithOneTab(() => api.json('/projects/p/sheets'));
    expect(calls.filter((c) => c === '/projects/p')).toHaveLength(2);
  });
});

describe('a refusal that asks for no tab', () => {
  it.each([
    ['another code', { refuse: refusal('sheet_not_found') }, '/projects/p/sheets'],
    ['a role’s refusal', { refuse: refusal('not_found', 403) }, '/projects/p/sheets'],
    ['a tab the call named', {}, '/projects/p/sheets?tabId=t2'],
    ['a tab’s own route', {}, '/projects/p/tabs/t2'],
    ['a route that takes none', {}, '/projects/p/automations'],
  ])('stands as it is: %s', async (_what, options, path) => {
    const { calls, api } = world(options);
    await expect(api.json(path)).rejects.toBeInstanceOf(ApiError);
    expect(calls).toEqual([path]);
  });

  it('stands when the item shows several tabs', async () => {
    const { calls, api } = world({ hidden: false });
    await expect(api.json('/projects/p/sheets')).rejects.toMatchObject({ code: 'not_found' });
    expect(calls).toEqual(['/projects/p/sheets', '/projects/p']);
  });
});

describe('an item read', () => {
  it('loses the tabs the link keeps back, and tells the calls after it the tab', async () => {
    const { calls, api } = world();
    expect(await api.json('/projects/p')).toEqual({ project: { id: 'p', tabs: [{ id: 't1' }] } });
    await api.json('/projects/p/sheets');
    expect(calls).toEqual(['/projects/p', '/projects/p/sheets?tabId=t1']);
  });

  it('comes as it is to whoever holds it whole', async () => {
    const { api } = world({ hidden: false });
    expect(await api.json('/projects/p')).toEqual({
      project: { id: 'p', tabs: [{ id: 't1' }, { id: 't2' }] },
    });
  });
});
