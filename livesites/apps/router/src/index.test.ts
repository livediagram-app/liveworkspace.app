import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { EXAMPLE_SITE_NAMES } from '@livesites/api-schema/publish';
import { categories } from '@livesites/help-registry';
import { describeAppRouter } from '@liveworkspace/sites/app-router-testing';
import router, { type Env } from './index';

// The dispatch tests every app's router runs (@liveworkspace/sites/app-router-testing; docs/specs/016-platform/
// router-app.md), against this router.
describeAppRouter({
  router,
  app: 'livesites',
  editorBinding: 'LIVE',
  apiItems: 'sites',
  pageSegment: 'site',
  signedInCookie: 'lsite_signed_in',
  // `.href` rather than the URL object: this worker's tsconfig loads BOTH @cloudflare/workers-types and node, and
  // each declares a global `URL`. A string is the one argument both agree on.
  liveAppDir: fileURLToPath(new URL('../../live/app', import.meta.url).href),
  helpCategorySlugs: categories.map((category) => category.slug),
  stagingTelemetryEnv: { TELEMETRY_DASHBOARD_URL: 'https://staging.liveworkspace.app/telemetry' },
});

// Published sites' free addresses (docs/specs/016-platform/router-app.md "Published sites").
describe('published sites at /live/<name>', () => {
  function recorder(body = 'ok', init: ResponseInit = {}) {
    const urls: string[] = [];
    const fetcher = {
      fetch: (req: Request) => {
        urls.push(req.url);
        return Promise.resolve(new Response(body, init));
      },
    };
    return { fetcher, urls };
  }
  const get = (path: string, origin = 'https://www.livesites.app') =>
    new Request(`${origin}${path}`);

  it('forwards a name and everything under it to the host, path and query kept', async () => {
    const host = recorder();
    const live = recorder();
    const env = { HOST: host.fetcher, LIVE: live.fetcher } as unknown as Env;
    for (const path of [
      '/live/harbour',
      '/live/harbour/',
      '/live/harbour/menu?x=1',
      '/live/a-2/_media/ab/480',
    ])
      await router.fetch(get(path), env);
    expect(host.urls).toEqual([
      'https://www.livesites.app/live/harbour',
      'https://www.livesites.app/live/harbour/',
      'https://www.livesites.app/live/harbour/menu?x=1',
      'https://www.livesites.app/live/a-2/_media/ab/480',
    ]);
    expect(live.urls).toEqual([]);
  });

  it("leaves the editor's /live/_next assets, and paths that are no name, to the editor", async () => {
    const host = recorder();
    const live = recorder();
    const env = { HOST: host.fetcher, LIVE: live.fetcher } as unknown as Env;
    await router.fetch(get('/live/_next/static/chunks/a.js'), env);
    await router.fetch(get('/live/Harbour'), env);
    await router.fetch(get('/live/-x'), env);
    expect(host.urls).toEqual([]);
    expect(live.urls).toEqual([
      'https://www.livesites.app/_next/static/chunks/a.js',
      'https://www.livesites.app/Harbour',
      'https://www.livesites.app/-x',
    ]);
  });

  it("sends the person check's page and its files to the host", async () => {
    const host = recorder();
    const live = recorder();
    const env = { HOST: host.fetcher, LIVE: live.fetcher } as unknown as Env;
    await router.fetch(get('/live/_check/AAAAAAAAAAAAAAAAAAAAAA'), env);
    await router.fetch(get('/live/_check/check.js'), env);
    expect(host.urls).toEqual([
      'https://www.livesites.app/live/_check/AAAAAAAAAAAAAAAAAAAAAA',
      'https://www.livesites.app/live/_check/check.js',
    ]);
    expect(live.urls).toEqual([]);
  });

  it("passes the host's caching through, never the router's rules", async () => {
    const host = recorder('<p>site</p>', {
      headers: {
        'Content-Type': 'text/html',
        'Cache-Control': 'public, max-age=0, must-revalidate',
      },
    });
    const res = await router.fetch(get('/live/harbour/'), { HOST: host.fetcher });
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=0, must-revalidate');
  });

  it('sends the bare domain to www first, and plain http to https', async () => {
    const host = recorder();
    const env = { HOST: host.fetcher } as unknown as Env;
    const bare = await router.fetch(new Request('https://livesites.app/live/harbour/menu'), env);
    expect(bare.status).toBe(301);
    expect(bare.headers.get('Location')).toBe('https://www.livesites.app/live/harbour/menu');
    const plain = await router.fetch(get('/live/harbour/', 'http://www.livesites.app'), env);
    expect(plain.headers.get('Location')).toBe('https://www.livesites.app/live/harbour/');
    expect(host.urls).toEqual([]);
  });

  it("answers the example sites' addresses with and without www.", async () => {
    for (const name of EXAMPLE_SITE_NAMES) {
      const host = recorder();
      const env = { HOST: host.fetcher } as unknown as Env;
      const bare = await router.fetch(new Request(`https://livesites.app/live/${name}`), env);
      expect(bare.status).toBe(301);
      const www = bare.headers.get('Location')!;
      expect(www).toBe(`https://www.livesites.app/live/${name}`);
      await router.fetch(new Request(www), env);
      expect(host.urls).toEqual([www]);
    }
  });

  it('reaches the local host at HOST_ORIGIN, and says so when neither is set', async () => {
    const fetchMock = vi.fn(async (req: Request) => new Response(req.url));
    vi.stubGlobal('fetch', fetchMock);
    try {
      const env = { DEPLOY_ENV: 'local', HOST_ORIGIN: 'http://127.0.0.1:3820' } as unknown as Env;
      const res = await router.fetch(get('/live/harbour/menu', 'http://localhost:3700'), env);
      expect(await res.text()).toBe('http://127.0.0.1:3820/live/harbour/menu');
    } finally {
      vi.unstubAllGlobals();
    }
    const none = await router.fetch(get('/live/harbour/'), {});
    expect(none.status).toBe(503);
  });
});
