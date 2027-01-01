import { describe, expect, it } from 'vitest';
import robots from './robots';

const { disallow } = robots().rules as { disallow: string[] };

describe('robots.txt', () => {
  it('points crawlers at every sitemap on the origin', () => {
    expect(robots().sitemap).toEqual([
      'https://www.livemanage.app/sitemap.xml',
      'https://www.livemanage.app/help/sitemap.xml',
      'https://www.livemanage.app/community/sitemap.xml',
    ]);
  });

  it('keeps crawlers away from people, the editor and the API', () => {
    for (const path of ['/person/', '/explorer/', '/new', '/api/'])
      expect(disallow).toContain(path);
  });

  it('leaves the Community open', () => {
    expect(disallow.some((path) => path.startsWith('/community'))).toBe(false);
  });
});
