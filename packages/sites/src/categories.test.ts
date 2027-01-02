import { describe, expect, it } from 'vitest';
import { APP_CATEGORIES, APP_SITES, appsByCategory, listedAppSites } from './index';

// liveworkspace/docs/specs/010-site/site-switcher.md "The list": one category an app, named in its own row.
const names = (apps: readonly { name: string }[]) => apps.map((app) => app.name);

describe("the apps' categories", () => {
  it('gives every app one, and what it makes', () => {
    const known = APP_CATEGORIES.map(({ id }) => id);
    for (const app of APP_SITES) {
      expect(known, app.name).toContain(app.category);
      expect(app.makes.split(' · ').length, app.name).toBeGreaterThanOrEqual(3);
    }
  });

  it('leaves no category empty, and every app in exactly one', () => {
    const groups = appsByCategory(APP_SITES);
    expect(groups.map(({ id }) => id)).toEqual(APP_CATEGORIES.map(({ id }) => id));
    expect(groups.flatMap(({ apps }) => names(apps)).toSorted()).toEqual(
      names(APP_SITES).toSorted(),
    );
  });

  it('reads Work, Knowledge and People', () => {
    expect(appsByCategory(APP_SITES).map(({ name, apps }) => [name, names(apps)])).toEqual([
      ['Work', ['livediagram', 'liveplanner', 'livedesign']],
      ['Knowledge', ['livedocuments', 'liveknowledge', 'livesites']],
      ['People', ['livehuddle', 'livemanage']],
    ]);
  });

  it('lists the same in the switcher in production, livesites under Knowledge', () => {
    expect(listedAppSites('switcher', 'production')).toEqual(APP_SITES);
    expect(names(listedAppSites('header', 'production'))).not.toContain('livesites');
    expect(names(listedAppSites('footer', 'production'))).not.toContain('livesites');
  });

  it('leaves out a category with no app to show, and keeps one with a single app', () => {
    const one = APP_SITES.filter((app) => app.name === 'livemanage');
    expect(appsByCategory(one)).toEqual([{ id: 'people', name: 'People', apps: one }]);
    expect(appsByCategory([])).toEqual([]);
  });
});
