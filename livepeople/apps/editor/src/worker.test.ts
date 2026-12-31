import { describe, expect, it } from 'vitest';
import worker from './worker';

async function ask(path: string) {
  const seen: string[] = [];
  const ASSETS = {
    fetch: async (request: Request) => {
      seen.push(new URL(request.url).pathname);
      return new Response('<html></html>');
    },
  };
  const res = await worker.fetch(new Request(`https://www.livepeople.app${path}`), { ASSETS });
  return { res, seen };
}

describe('the editor’s Worker', () => {
  it.each(['/person/abc', '/person/abc/', '/person/shared?s=code', '/person/placeholder'])(
    'serves the one page for %s',
    async (path) => {
      expect((await ask(path)).seen).toEqual(['/person/placeholder']);
    },
  );
  it.each(['/new', '/personal', '/sign-in'])('leaves %s alone', async (path) => {
    expect((await ask(path)).seen).toEqual([path]);
  });
  it('lets nothing frame any page', async () => {
    for (const path of ['/person/abc', '/new']) {
      const { headers } = (await ask(path)).res;
      expect(headers.get('X-Frame-Options')).toBe('DENY');
      expect(headers.get('Content-Security-Policy')).toContain("frame-ancestors 'none'");
      expect(headers.get('Content-Security-Policy')).toContain('trusted-types');
    }
  });
});
