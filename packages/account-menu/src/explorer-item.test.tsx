import { render } from '@testing-library/react';
import {
  APP_SITES,
  appOfSite,
  appOrigins,
  PLATFORM_SITE,
  type AppSiteId,
} from '@liveworkspace/sites';
import { describe, expect, it } from 'vitest';
import {
  EXPLORER_ITEM_LABEL,
  ExplorerIcon,
  explorerHrefHere,
  explorerItemHrefHere,
} from './explorer-item';

// Every account menu's Explorer item (Work Tracker 1877): from every app's pages, on every deployment, it opens the
// one Explorer on liveworkspace.app, named after the app it came from; never the app's own /explorer redirect.

const at = (origin: string) => ({ origin, host: new URL(origin).host });

describe('explorerHrefHere', () => {
  it('opens the liveworkspace Explorer from every app, on its production and staging addresses', () => {
    const apps = APP_SITES.map((site) => appOfSite(site.id));
    for (const app of [
      'livediagram',
      'liveplanner',
      'livedocuments',
      'livedesign',
      'livehuddle',
      'liveknowledge',
    ])
      expect(apps).toContain(app);
    for (const site of APP_SITES) {
      const app = appOfSite(site.id);
      expect(app).not.toBeNull();
      for (const origin of appOrigins(site.id as AppSiteId, 'production')) {
        expect(explorerHrefHere(at(origin))).toBe(`${PLATFORM_SITE.url}/explorer?from=${app}`);
      }
      for (const origin of appOrigins(site.id as AppSiteId, 'staging')) {
        expect(explorerHrefHere(at(origin))).toBe(
          `https://staging.liveworkspace.app/explorer?from=${app}`,
        );
      }
    }
  });

  it('is the site’s own /explorer on liveworkspace.app, anywhere unknown, and with no page', () => {
    expect(explorerHrefHere(at('https://www.liveworkspace.app'))).toBe('/explorer');
    expect(explorerHrefHere(at('https://example.com'))).toBe('/explorer');
    expect(explorerHrefHere(null)).toBe('/explorer');
    // jsdom's own page is no app's.
    expect(explorerHrefHere()).toBe('/explorer');
  });

  it('opens the liveworkspace Explorer on an open item, as the app’s own redirect would', () => {
    expect(explorerItemHrefHere('d 1', at('https://www.livediagram.app'))).toBe(
      `${PLATFORM_SITE.url}/explorer?item=d+1&from=livediagram`,
    );
    expect(explorerItemHrefHere('d1', at('https://staging.liveplanner.app'))).toBe(
      'https://staging.liveworkspace.app/explorer?item=d1&from=liveplanner',
    );
    expect(explorerItemHrefHere('d1', at('https://www.liveworkspace.app'))).toBe(
      '/explorer?item=d1',
    );
    expect(explorerItemHrefHere('a/b', null)).toBe('/explorer?item=a%2Fb');
    expect(explorerItemHrefHere(null, at('https://www.livediagram.app'))).toBe(
      explorerHrefHere(at('https://www.livediagram.app')),
    );
    expect(explorerItemHrefHere(undefined)).toBe('/explorer');
  });

  it('names the item Explorer, with the four-tile icon', () => {
    expect(EXPLORER_ITEM_LABEL).toBe('Explorer');
    const { container } = render(<ExplorerIcon className="size-4" />);
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('class')).toBe('size-4');
    expect(svg.querySelectorAll('rect')).toHaveLength(4);
  });
});
