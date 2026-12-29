import { describe, expect, it } from 'vitest';
import { siteTabTitlePart } from './site-tab-title';

const site = {
  pages: [
    { id: 'home', route: '/', title: 'Home' },
    { id: 'work', route: '/work', title: 'Work' },
    { id: 'blank', route: '/blank', title: '  ' },
  ],
} as Parameters<typeof siteTabTitlePart>[0];

describe('siteTabTitlePart', () => {
  it('names the open page', () => {
    expect(siteTabTitlePart(site, 'work', false)).toBe('Work');
  });
  it('names the first page while none is open, or the open one is gone', () => {
    expect(siteTabTitlePart(site, null, false)).toBe('Home');
    expect(siteTabTitlePart(site, 'gone', false)).toBe('Home');
  });
  it('names a page with a blank title Untitled Page', () => {
    expect(siteTabTitlePart(site, 'blank', false)).toBe('Untitled Page');
  });
  it('reads Preview while previewing', () => {
    expect(siteTabTitlePart(site, 'work', true)).toBe('Preview');
  });
  it('is null while there is no site or no page', () => {
    expect(siteTabTitlePart(null, null, false)).toBeNull();
    expect(siteTabTitlePart({ pages: [] }, null, false)).toBeNull();
  });
});
