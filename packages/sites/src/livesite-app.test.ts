import { describe, expect, it } from 'vitest';
import { appOfAnyOrigin, appOfOrigin } from './app-origins';
import {
  APP_ITEMS,
  APP_NAMES,
  APP_SITES,
  appOfSite,
  isAppName,
  LOCAL_PORTS,
  siteOfApp,
  siteUrl,
} from './index';
import { APP_BARE_HOSTS, workspaceRoutes, WORKBENCH_ROUTE } from './workspace-proxy';

// livesite (livesite/docs/specs/016-platform/platform-registration.md): a listed app from its registration, never
// held, so every list a person sees names it.
describe('livesite', () => {
  it('has its port block and its cyan row, last among the listed sites', () => {
    expect(LOCAL_PORTS['livesite.app']).toBe(3700);
    expect(APP_SITES.at(-1)).toEqual({
      id: 'livesite.app',
      name: 'livesite',
      url: siteUrl('livesite.app', 'https://www.livesite.app'),
      pitch: 'Build and publish websites from your work',
      accent: '#06b6d4',
      deep: '#155e75',
      light: '#22d3ee',
    });
  });

  it('is an Explorer app whose items are Sites, at livedesign’s addresses', () => {
    expect(APP_ITEMS.livesite).toMatchObject({
      site: 'livesite.app',
      noun: 'Site',
      nouns: 'Sites',
      apiNoun: 'design',
      itemPath: '/design/',
      offlinePath: '/explorer/offline',
      offlineConversions: true,
      offlineStore: { db: 'livesite-offline', store: 'designs' },
      imagesPath: '/api/images',
      shapeLibrariesPath: null,
    });
    expect(APP_ITEMS.livesite.share.communityPath).toBe('/api/designs/:id/community');
    expect(APP_NAMES.at(-1)).toBe('livesite');
    expect(isAppName('livesite')).toBe(true);
    expect(siteOfApp('livesite').name).toBe('livesite');
    expect(appOfSite('livesite.app')).toBe('livesite');
  });

  it('has its origins accepted in every environment, and its bare domain sent to www.', () => {
    expect(appOfOrigin('https://www.livesite.app', 'production')).toBe('livesite.app');
    expect(appOfOrigin('https://staging.livesite.app', 'staging')).toBe('livesite.app');
    expect(appOfOrigin('http://localhost:3700', 'development')).toBe('livesite.app');
    expect(appOfAnyOrigin('https://livesite.app')).toBe('livesite.app');
    expect(APP_BARE_HOSTS.has('livesite.app')).toBe(true);
  });

  it('pairs workbenches, as an app with a CLI does', () => {
    expect(workspaceRoutes('livesite')).toContain(WORKBENCH_ROUTE);
  });
});
