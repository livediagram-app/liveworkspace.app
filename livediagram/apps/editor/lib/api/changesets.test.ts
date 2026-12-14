import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiChangesetBefore, apiListChangesets, apiRevertChangeset } from './changesets';
import { setTokenProvider } from './core';

describe('apiRevertChangeset', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('posts the revert as the editor and answers what it reverted and kept', async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init: RequestInit) => {
        calls.push({ url, init });
        return Promise.resolve(
          Response.json({
            changeset: null,
            reverted: 0,
            kept: [{ id: 'a', reason: 'changed' }],
            lint: null,
          }),
        );
      }),
    );
    const answer = await apiRevertChangeset('owner-1', 'd1', 'cs_0000000001', null);
    expect(answer.kept).toEqual([{ id: 'a', reason: 'changed' }]);
    expect(calls[0]!.url).toMatch(/\/documents\/d1\/changesets\/cs_0000000001\/revert$/);
    expect(calls[0]!.init.method).toBe('POST');
    expect(new Headers(calls[0]!.init.headers).get('X-Livediagram-Client')).toBe('editor');
  });
});

describe('apiListChangesets', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    setTokenProvider(null);
  });

  it("reads the document's newest changesets", async () => {
    setTokenProvider(async () => 'jwt');
    const calls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        calls.push(url);
        return Promise.resolve(
          Response.json({ changesets: [{ id: 'cs_0000000001', tabId: 't1', rev: 4 }] }),
        );
      }),
    );
    expect((await apiListChangesets('owner-1', 'd1', null)).map((c) => c.rev)).toEqual([4]);
    expect(calls[0]).toMatch(/\/documents\/d1\/changesets$/);
    await apiListChangesets('owner-1', 'd1', null, { tab: 't 1' });
    expect(calls[1]).toMatch(/\/documents\/d1\/changesets\?tab=t%201$/);
  });

  // A link visitor with no identity (an Embed in a frame) sends only its share code, which the api reads a tab with and
  // nothing more: the history is not asked for, so no 400 lands in the console.
  it('asks for nothing from a link visitor with no identity', async () => {
    const fetch = vi.fn(() => Promise.resolve(Response.json({ changesets: [] })));
    vi.stubGlobal('fetch', fetch);
    expect(await apiListChangesets('owner-1', 'd1', 'share-code')).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('apiChangesetBefore', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    setTokenProvider(null);
  });

  it("reads a changeset's tab before it (CV9)", async () => {
    setTokenProvider(async () => 'jwt');
    const calls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        calls.push(url);
        return Promise.resolve(
          Response.json({ changeset: { id: 'cs_0000000001' }, tab: { id: 't1' }, kept: 0 }),
        );
      }),
    );
    const answer = await apiChangesetBefore('owner-1', 'd1', 'cs_0000000001', null);
    expect(answer.tab.id).toBe('t1');
    expect(calls[0]).toMatch(/\/documents\/d1\/changesets\/cs_0000000001\/before$/);
  });

  it('sends no read of a tab before a change with no identity, and fails it as unauthorised', async () => {
    const fetch = vi.fn(() => Promise.resolve(Response.json({})));
    vi.stubGlobal('fetch', fetch);
    await expect(
      apiChangesetBefore('owner-1', 'd1', 'cs_0000000001', 'share-code'),
    ).rejects.toMatchObject({
      status: 401,
    });
    expect(fetch).not.toHaveBeenCalled();
  });
});
