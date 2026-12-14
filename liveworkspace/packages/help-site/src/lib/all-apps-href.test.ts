import { describe, expect, it } from 'vitest';
import { allAppsHref } from './all-apps-href';

describe('allAppsHref', () => {
  it('moves an app page liveworkspace.app does not serve to the Explorer page for it', () => {
    expect(allAppsHref('/new')).toBe('/explorer');
    expect(allAppsHref('/new?blank=1')).toBe('/explorer');
    expect(allAppsHref('/offline')).toBe('/explorer/offline');
    expect(allAppsHref('/home')).toBe('/explorer/home');
    expect(allAppsHref('/home/')).toBe('/explorer/home');
  });

  it('leaves every other link as written', () => {
    for (const href of [
      '/help/getting-started/guest-vs-account/',
      '/explorer/recent',
      '/telemetry',
      '/community/',
      '/newsletter',
      'https://www.livediagram.app/new',
      '#section',
    ]) {
      expect(allAppsHref(href)).toBe(href);
    }
  });
});
