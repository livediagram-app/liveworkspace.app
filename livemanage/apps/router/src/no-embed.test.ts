import { describe, expect, it } from 'vitest';
import router from './index';

describe('a pasted link to a person', () => {
  it.each(['/oembed', '/oembed/'])('is refused at %s without asking anyone', async (path) => {
    const asked: string[] = [];
    const spy = {
      fetch: (request: Request) => {
        asked.push(request.url);
        return Promise.resolve(new Response('{"name":"Priya Nair"}'));
      },
    } as unknown as Fetcher;
    const link = encodeURIComponent('https://www.livemanage.app/person/shared?s=OPENCODE');
    const res = await router.fetch(new Request(`https://www.livemanage.app${path}?url=${link}`), {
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
