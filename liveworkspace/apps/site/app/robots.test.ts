import { describe, expect, it } from 'vitest';
import robots from './robots';

describe('robots.txt', () => {
  it('points crawlers at every sitemap on the origin', () => {
    expect(robots().sitemap).toEqual([
      'https://www.liveworkspace.app/sitemap.xml',
      'https://www.liveworkspace.app/help/sitemap.xml',
    ]);
  });
});
