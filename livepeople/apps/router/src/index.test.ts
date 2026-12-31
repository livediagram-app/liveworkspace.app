import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { categories } from '@liveworkspace/help-registry/slice/livepeople';
import { createOEmbed } from '@liveworkspace/media/oembed';
import { describeAppRouter } from '@liveworkspace/sites/app-router-testing';
import router, { createRouter } from './index';

// The dispatch tests every app's router runs (@liveworkspace/sites/app-router-testing), and what is livepeople's own: a
// pasted link never unfolds. The shared tests expect it to, so they run with the other apps' oEmbed step in its place.
describeAppRouter({
  router: createRouter(createOEmbed({ app: 'livepeople', untitled: 'Untitled Person' })),
  app: 'livepeople',
  editorBinding: 'EDITOR',
  apiItems: 'persons',
  pageSegment: 'person',
  signedInCookie: 'lpeople_signed_in',
  // `.href`: this worker's tsconfig loads two global `URL`s, and a string is the one argument both agree on.
  liveAppDir: fileURLToPath(new URL('../../editor/app', import.meta.url).href),
  helpCategorySlugs: categories.map((category) => category.slug),
  stagingTelemetryEnv: { TELEMETRY_DASHBOARD_URL: 'https://staging.liveworkspace.app/telemetry' },
});

describe('a pasted link to a person', () => {
  it.each(['/oembed', '/oembed/'])('is refused at %s without asking anyone', async (path) => {
    const asked: string[] = [];
    const spy = {
      fetch: (request: Request) => {
        asked.push(request.url);
        return Promise.resolve(new Response('{"name":"Priya Nair"}'));
      },
    } as unknown as Fetcher;
    const link = encodeURIComponent('https://www.livepeople.app/person/shared?s=OPENCODE');
    const res = await router.fetch(new Request(`https://www.livepeople.app${path}?url=${link}`), {
      MARKETING: spy,
      EDITOR: spy,
      API: spy,
      WORKSPACE_MEDIA: spy,
    });
    expect(res.status).toBe(404);
    expect(await res.text()).not.toContain('Priya');
    expect(asked).toEqual([]);
  });
});
