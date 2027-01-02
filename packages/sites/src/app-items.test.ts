import { describe, expect, it } from 'vitest';
import { APP_ITEMS } from './app-items';
import { APP_NAMES, APP_SITES, appOfSite, isListedApp, listedAppNames, siteOfApp } from './index';

describe('the apps by name', () => {
  it('come from the sites, and match the table of their items row for row', () => {
    // index.ts names the apps without this table (app-items.ts says why), so the two are held together here.
    expect(Object.keys(APP_ITEMS)).toEqual(APP_NAMES);
    expect(APP_NAMES.map((app) => APP_ITEMS[app].site)).toEqual(APP_SITES.map((site) => site.id));
    for (const app of APP_NAMES) {
      const { site } = APP_ITEMS[app];
      expect(site).toBe(`${app}.app`);
      expect(siteOfApp(app).id).toBe(site);
      expect(appOfSite(site)).toBe(app);
    }
    expect(appOfSite('liveworkspace.app')).toBeNull();
  });

  it('are kept out of a place by name as by site', () => {
    expect(listedAppNames('header', 'production')).not.toContain('livesites');
    expect(listedAppNames('elsewhere', 'production')).toEqual(APP_NAMES);
    for (const app of ['livesites', 'livesites.app'] as const) {
      expect(isListedApp(app, 'header', 'production')).toBe(false);
      expect(isListedApp(app, 'elsewhere', 'production')).toBe(true);
    }
    expect(isListedApp('livemanage', 'header', 'production')).toBe(true);
    expect(isListedApp('liveworkspace.app', 'header', 'production')).toBe(true);
  });
});

describe('APP_ITEMS', () => {
  it('fills a row out from the app’s name and its word for an item', () => {
    expect(APP_ITEMS.livedesign).toEqual({
      site: 'livedesign.app',
      noun: 'Design',
      nouns: 'Designs',
      apiNoun: 'design',
      itemPath: '/design/',
      newPath: '/new',
      offlinePath: '/explorer/offline',
      offlineConversions: true,
      offlineNew: true,
      offlineStore: { db: 'livedesign-offline', store: 'designs' },
      sharePath: '/design/shared?s=',
      imagesPath: '/api/images',
      shapeLibrariesPath: null,
      walkthroughsPath: '/api/walkthroughs',
      libraryPath: '/api/library',
      imports: [],
      importPath: null,
      share: {
        embedPath: '/embed?s=:code',
        liveImagePath: '/api/share/:code/image.svg',
        liveImageAlt: 'livedesign tab',
        tabsPath: '/api/designs/:id/tabs',
        help: {
          sharing: 'collaboration/sharing',
          shareLinkExpiry: 'collaboration/sharing/share-link-expiry',
          sharePasswords: 'collaboration/sharing/share-passwords',
          requestApproval: 'collaboration/sharing/request-approval',
        },
        communityPath: '/api/designs/:id/community',
      },
    });
  });

  it('keeps every browser store under the name it has always had', () => {
    // Stored data: a renamed database would lose what people keep offline.
    expect(APP_NAMES.map((app) => Object.values(APP_ITEMS[app].offlineStore).join('/'))).toEqual([
      'livediagram-offline/documents',
      'liveplanner-offline/projects',
      'livedocuments-offline/documents',
      'livedesign-offline/designs',
      'livehuddle-offline/documents',
      'liveknowledge-offline/documents',
      'livesites-offline/sites',
      'livemanage-offline/persons',
    ]);
  });

  it('keeps what an app leaves out', () => {
    const without = (key: 'libraryPath' | 'walkthroughsPath' | 'shapeLibrariesPath') =>
      APP_NAMES.filter((app) => APP_ITEMS[app][key] === null);
    expect(without('libraryPath')).toEqual(['liveplanner', 'livehuddle', 'livemanage']);
    expect(without('walkthroughsPath')).toEqual(['livehuddle', 'livemanage']);
    expect(without('shapeLibrariesPath')).toEqual(APP_NAMES.filter((app) => app !== 'livediagram'));
    expect(APP_ITEMS.livemanage.share).toMatchObject({
      embedPath: null,
      liveImagePath: null,
      tabsPath: null,
      communityPath: null,
    });
  });
});
