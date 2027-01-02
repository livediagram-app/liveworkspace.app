import { describe, expect, it } from 'vitest';
import { appOfAnyOrigin, appOfOrigin } from './app-origins';
import { APP_ITEMS, APP_NAMES, APP_SITES, LOCAL_PORTS, appOfSite, siteUrl } from './index';
import { APP_BARE_HOSTS } from './workspace-proxy';

// livemanage (livemanage/docs/specs/016-platform/platform-registration.md): listed from its registration.
describe('livemanage', () => {
  it('has its port block and its gold row, last among the listed sites', () => {
    expect(LOCAL_PORTS['livemanage.app']).toBe(3800);
    expect(APP_SITES.at(-1)).toEqual({
      id: 'livemanage.app',
      name: 'livemanage',
      url: siteUrl('livemanage.app', 'https://www.livemanage.app'),
      pitch: 'A private file for each person you work with',
      category: 'people',
      makes: 'Catchups · notes · reviews',
      accent: '#f5c518',
      deep: '#7d5a00',
      light: '#f7d033',
    });
  });

  it('is an Explorer app whose items are People, with nothing of a person at a public address', () => {
    expect(APP_ITEMS.livemanage).toMatchObject({
      site: 'livemanage.app',
      noun: 'Person',
      nouns: 'People',
      apiNoun: 'person',
      itemPath: '/person/',
    });
    expect(APP_ITEMS.livemanage.share).toMatchObject({
      embedPath: null,
      liveImagePath: null,
      tabsPath: null,
      communityPath: null,
    });
    expect(APP_NAMES.at(-1)).toBe('livemanage');
    expect(appOfSite('livemanage.app')).toBe('livemanage');
  });

  it('has its origins accepted in every environment, and its bare domain sent to www.', () => {
    expect(appOfOrigin('https://www.livemanage.app', 'production')).toBe('livemanage.app');
    expect(appOfOrigin('https://staging.livemanage.app', 'staging')).toBe('livemanage.app');
    expect(appOfOrigin('http://localhost:3800', 'development')).toBe('livemanage.app');
    expect(appOfAnyOrigin('https://livemanage.app')).toBe('livemanage.app');
    expect(APP_BARE_HOSTS.has('livemanage.app')).toBe(true);
  });
});
