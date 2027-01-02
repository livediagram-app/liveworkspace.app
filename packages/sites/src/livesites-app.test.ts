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

// livesites (livesites/docs/specs/016-platform/platform-registration.md): a listed app from its registration, never
// held, so every list a person sees names it.
describe('livesites', () => {
  it('has its port block and its cyan row among the listed sites', () => {
    expect(LOCAL_PORTS['livesites.app']).toBe(3700);
    expect(APP_SITES.at(-2)).toEqual({
      id: 'livesites.app',
      name: 'livesites',
      url: siteUrl('livesites.app', 'https://www.livesites.app'),
      pitch: 'Build and publish websites from your work',
      category: 'knowledge',
      makes: 'Sites · pages · publishing',
      accent: '#06b6d4',
      deep: '#155e75',
      light: '#22d3ee',
    });
  });

  it('is an Explorer app whose items are Sites', () => {
    expect(APP_ITEMS.livesites).toMatchObject({
      site: 'livesites.app',
      noun: 'Site',
      nouns: 'Sites',
      apiNoun: 'site',
      itemPath: '/site/',
      offlinePath: '/explorer/offline',
      offlineConversions: true,
      offlineStore: { db: 'livesites-offline', store: 'sites' },
      imagesPath: '/api/images',
      shapeLibrariesPath: null,
    });
    expect(APP_ITEMS.livesites.share.communityPath).toBe('/api/sites/:id/community');
    expect(APP_NAMES.at(-2)).toBe('livesites');
    expect(isAppName('livesites')).toBe(true);
    expect(siteOfApp('livesites').name).toBe('livesites');
    expect(appOfSite('livesites.app')).toBe('livesites');
  });

  it('has its origins accepted in every environment, and its bare domain sent to www.', () => {
    expect(appOfOrigin('https://www.livesites.app', 'production')).toBe('livesites.app');
    expect(appOfOrigin('https://staging.livesites.app', 'staging')).toBe('livesites.app');
    expect(appOfOrigin('http://localhost:3700', 'development')).toBe('livesites.app');
    expect(appOfAnyOrigin('https://livesites.app')).toBe('livesites.app');
    expect(APP_BARE_HOSTS.has('livesites.app')).toBe(true);
  });

  it('pairs workbenches, as an app with a CLI does', () => {
    expect(workspaceRoutes('livesites')).toContain(WORKBENCH_ROUTE);
  });
});
