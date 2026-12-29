import { describe, expect, it } from 'vitest';
import {
  APP_NAMES,
  APP_SITES,
  UNLISTED_APPS,
  heldIn,
  isListedApp,
  LISTED_APP_NAMES,
  LISTED_APP_SITES,
  listedAppSitesIn,
} from './index';

// liveworkspace/docs/specs/002-architecture/integrating-an-app.md "Unlisted until launch".
describe('apps unlisted until launch', () => {
  it('holds livesites out of staging and production, and no other app', () => {
    expect(UNLISTED_APPS.has('livesites.app')).toBe(true);
    expect(heldIn({ id: 'livesites.app' }, 'production')).toBe(true);
    expect(heldIn({ id: 'livesites.app' }, 'staging')).toBe(true);
    expect(heldIn({ id: 'livesites.app' }, undefined)).toBe(false);
    expect(heldIn({ id: 'liveplanner.app' }, 'production')).toBe(false);
  });

  it('leaves an unlisted app out of staging’s and production’s lists, and in a local stack’s', () => {
    const ids = (sites: readonly { id: string }[]) => sites.map((s) => s.id);
    expect(ids(listedAppSitesIn('production'))).not.toContain('livesites.app');
    expect(listedAppSitesIn('production')).toHaveLength(APP_SITES.length - 1);
    expect(ids(listedAppSitesIn('staging'))).not.toContain('livesites.app');
    expect(ids(listedAppSitesIn('development'))).toEqual(ids(APP_SITES));
  });

  it('keeps APP_SITES whole, so a held app still works on its own address', () => {
    expect(APP_SITES.map((s) => s.id)).toContain('livesites.app');
    expect(APP_NAMES).toContain('livesites');
  });

  it('lists everything in a build with no environment (a local stack, a test)', () => {
    expect(LISTED_APP_SITES).toEqual(APP_SITES);
    expect(LISTED_APP_NAMES).toEqual(APP_NAMES);
    expect(isListedApp('livesites')).toBe(true);
    expect(isListedApp('livesites.app')).toBe(true);
  });

  it('names an app by its site or its name', () => {
    expect(isListedApp('livesites', 'production')).toBe(false);
    expect(isListedApp('livesites.app', 'production')).toBe(false);
    expect(isListedApp('livediagram', 'production')).toBe(true);
  });
});
