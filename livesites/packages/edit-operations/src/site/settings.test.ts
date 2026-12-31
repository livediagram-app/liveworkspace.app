// An agent's favicon and social pictures (docs/specs/024-agents/site-for-agents.md "Site pictures"): set, cleared, and
// refused when the address is not a picture the web can be shown.
import { describe, expect, it } from 'vitest';
import type { Site } from '@livesites/design/site';
import type { Tab } from '@livesites/design';
import type { SiteChange } from '@livesites/api-schema';
import { applySiteChanges } from './apply';

const links = { formHref: (code: string) => `https://www.liveplanner.app/form/${code}` };
const GALLERY = '/api/images/img_1?d=site1';

const start = applySiteChanges(
  { id: 'tab-1', name: 'Site', elements: [] } as unknown as Tab,
  [{ op: 'start', template: 'bakery' }] as SiteChange[],
  { links },
);
const tab = 'tab' in start ? start.tab : null;

function run(changes: SiteChange[], on = tab!) {
  const out = applySiteChanges(on, changes, { links });
  if ('refusal' in out) return { refusal: out.refusal };
  return { tab: out.tab, site: out.tab.site as Site, lines: out.lines };
}

describe('site pictures from an agent', () => {
  it('sets the favicon and the social picture, and null clears each', () => {
    const set = run([
      { op: 'settings', favicon: GALLERY, socialImage: 'https://example.com/card.jpg' },
    ]);
    expect(set.site!.settings).toMatchObject({
      favicon: GALLERY,
      socialImage: 'https://example.com/card.jpg',
    });
    expect(set.lines).toEqual(['~ settings: favicon, socialImage']);
    const cleared = run([{ op: 'settings', favicon: null, socialImage: null }], set.tab!);
    expect(cleared.site!.settings.favicon).toBeUndefined();
    expect(cleared.site!.settings.socialImage).toBeUndefined();
  });

  it("gives a page its own and puts it back to the site's, keeping its description", () => {
    const own = run([
      { op: 'set_page', page: '/', description: 'Bread.', socialImage: GALLERY },
    ] as SiteChange[]);
    const home = (s: Site) => s.pages.find((p) => p.route === '/')!;
    expect(home(own.site!).seo).toEqual({ description: 'Bread.', image: GALLERY });
    expect(own.lines![0]).toMatch(/search settings, a social picture of its own$/);
    const back = run([{ op: 'set_page', page: '/', socialImage: null }], own.tab!);
    expect(home(back.site!).seo).toEqual({ description: 'Bread.' });
    expect(back.lines![0]).toMatch(/the site's social picture$/);
  });

  it('refuses an address that is not a picture the web can be shown, and changes nothing', () => {
    for (const bad of [
      'data:image/png;base64,AAAA',
      'data:image/svg+xml,<svg/>',
      'http://example.com/a.png',
      'javascript:alert(1)',
      '//evil.example/a.png',
      '/menu',
      `https://example.com/${'x'.repeat(2000)}`,
      5,
    ]) {
      const settings = run([{ op: 'settings', favicon: bad as string }]);
      expect(settings.refusal).toMatchObject({ code: 'invalid_change' });
      expect(settings.refusal!.message).toContain('favicon is a picture');
      const page = run([{ op: 'set_page', page: '/', socialImage: bad as string }]);
      expect(page.refusal).toMatchObject({ code: 'invalid_change' });
    }
  });
});
