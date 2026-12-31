import { describe, expect, it } from 'vitest';
import { appOfAnyOrigin, appOfOrigin } from './app-origins';
import { APP_ITEMS, APP_NAMES, APP_SITES, LOCAL_PORTS, appOfSite, siteUrl } from './index';
import { APP_BARE_HOSTS } from './workspace-proxy';

// livepeople (livepeople/docs/specs/016-platform/platform-registration.md): listed from its registration.
describe('livepeople', () => {
  it('has its port block and its gold row, last among the listed sites', () => {
    expect(LOCAL_PORTS['livepeople.app']).toBe(3800);
    expect(APP_SITES.at(-1)).toEqual({
      id: 'livepeople.app',
      name: 'livepeople',
      url: siteUrl('livepeople.app', 'https://www.livepeople.app'),
      pitch: 'A private file for each person you work with',
      accent: '#f5c518',
      deep: '#7d5a00',
      light: '#f7d033',
    });
  });

  it('is an Explorer app whose items are People, with nothing of a person at a public address', () => {
    expect(APP_ITEMS.livepeople).toMatchObject({
      site: 'livepeople.app',
      noun: 'Person',
      nouns: 'People',
      apiNoun: 'person',
      itemPath: '/person/',
    });
    expect(APP_ITEMS.livepeople.share).toMatchObject({
      embedPath: null,
      liveImagePath: null,
      tabsPath: null,
      communityPath: null,
    });
    expect(APP_NAMES.at(-1)).toBe('livepeople');
    expect(appOfSite('livepeople.app')).toBe('livepeople');
  });

  it('has its origins accepted in every environment, and its bare domain sent to www.', () => {
    expect(appOfOrigin('https://www.livepeople.app', 'production')).toBe('livepeople.app');
    expect(appOfOrigin('https://staging.livepeople.app', 'staging')).toBe('livepeople.app');
    expect(appOfOrigin('http://localhost:3800', 'development')).toBe('livepeople.app');
    expect(appOfAnyOrigin('https://livepeople.app')).toBe('livepeople.app');
    expect(APP_BARE_HOSTS.has('livepeople.app')).toBe(true);
  });
});
