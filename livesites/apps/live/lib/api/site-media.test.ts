// What a pasted link is, asked of the api (docs/specs/030-site/video-and-embeds.md "In the editor"): its answer, or
// words fit to show for anything else.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiSiteMedia } from './site-media';

const answers = (make: () => Response | Promise<Response>) => {
  const fetch = vi.fn(async (_input: string, _init?: RequestInit) => make());
  vi.stubGlobal('fetch', fetch);
  return fetch;
};
afterEach(() => vi.unstubAllGlobals());

describe('apiSiteMedia', () => {
  it('asks with the link encoded, and gives back what was found', async () => {
    const found = { kind: 'video', url: 'https://vimeo.com/1', provider: 'vimeo' };
    const fetch = answers(() => Response.json({ found }));
    expect(await apiSiteMedia('me', 'https://a.example/?x=1&y=2')).toEqual({ found });
    expect(fetch.mock.calls[0]![0]).toContain(
      '/site-media?url=https%3A%2F%2Fa.example%2F%3Fx%3D1%26y%3D2',
    );
  });

  it('gives the api’s own words for a refusal', async () => {
    answers(() => Response.json({ error: 'x', message: 'Not this one.' }, { status: 422 }));
    expect(await apiSiteMedia('me', 'https://a.example/')).toEqual({ words: 'Not this one.' });
  });

  it('says to wait when there were too many, and to check the connection otherwise', async () => {
    answers(() => new Response(null, { status: 429 }));
    expect(await apiSiteMedia('me', 'u')).toEqual({ words: expect.stringContaining('Wait') });
    answers(() => new Response('<html>', { status: 502 }));
    expect(await apiSiteMedia('me', 'u')).toEqual({ words: expect.stringContaining('connection') });
    answers(() => Promise.reject(new TypeError('offline')));
    expect(await apiSiteMedia('me', 'u')).toEqual({ words: expect.stringContaining('connection') });
  });
});
