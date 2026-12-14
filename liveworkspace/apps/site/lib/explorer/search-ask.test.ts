// Ask from Search in the Explorer (liveworkspace/docs/specs/020-ask/ask.md "Ask from Search"): the question goes to
// the page's app's Ask route (livedocuments' on liveworkspace.app), as the person, with the workspace token.
import { afterEach, describe, expect, it, vi } from 'vitest';

const page = vi.hoisted(() => ({ app: null as string | null, token: 'tok' as string | null }));
vi.mock('./token', () => ({ workspaceToken: async () => page.token }));
vi.mock('./page-app', () => ({
  pageApp: () => page.app,
  appOrigin: (app: string) => `https://${app}.test`,
}));

import { ASK_ROUTE_APP, explorerAskPost, loadExplorerAskSend } from './search-ask';

afterEach(() => {
  page.app = null;
  page.token = 'tok';
});

describe('the Explorer’s Ask from Search', () => {
  it('asks livedocuments’ route on liveworkspace.app, with the token, never the cookie', async () => {
    const doFetch = vi.fn(async () => new Response(null));
    const signal = new AbortController().signal;
    await explorerAskPost(doFetch)('{"question":"q"}', signal);
    expect(ASK_ROUTE_APP).toBe('livedocuments');
    expect(doFetch).toHaveBeenCalledWith('https://livedocuments.test/api/ask', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        Authorization: 'Bearer tok',
      },
      body: '{"question":"q"}',
      signal,
      credentials: 'omit',
    });
  });

  it('asks the page’s own app on its address, and sends no bearer without a token', async () => {
    page.app = 'liveplanner';
    page.token = null;
    const doFetch = vi.fn(async () => new Response(null));
    await explorerAskPost(doFetch)('{}', new AbortController().signal);
    const [url, init] = doFetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://liveplanner.test/api/ask');
    expect(init.headers).not.toHaveProperty('Authorization');
  });

  it('asks livedocuments’ route from liveknowledge’s Explorer, which has no Ask route of its own', async () => {
    page.app = 'liveknowledge';
    const doFetch = vi.fn(async () => new Response(null));
    await explorerAskPost(doFetch)('{}', new AbortController().signal);
    expect((doFetch.mock.calls[0] as unknown as [string])[0]).toBe(
      'https://livedocuments.test/api/ask',
    );
  });

  it('loads the route’s client on the first question', async () => {
    const send = await loadExplorerAskSend();
    expect(send).toBeTypeOf('function');
  });
});
