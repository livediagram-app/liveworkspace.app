import { describe, expect, it } from 'vitest';
import {
  APP_NAMES,
  APP_SITES,
  heldIn,
  HIDDEN_PLACES,
  isListedApp,
  LIST_PLACES,
  listedAppNames,
  listedAppSites,
} from './index';

// liveworkspace/docs/specs/002-architecture/integrating-an-app.md "Hidden in some places".
const LIVE = ['production', 'staging'] as const;
const ids = (sites: readonly { id: string }[]) => sites.map((s) => s.id);
const ALL = ids(APP_SITES);
const BUT_LIVESITES = ALL.filter((id) => id !== 'livesites.app');

describe('where an app is listed', () => {
  it('hides livesites in the headers and the footers, and no other app anywhere', () => {
    expect(HIDDEN_PLACES).toEqual({ 'livesites.app': ['header', 'footer'] });
  });

  it.each(LIVE)('keeps livesites out of those two alone in %s', (environment) => {
    for (const place of ['header', 'footer'] as const) {
      expect(ids(listedAppSites(place, environment)), place).toEqual(BUT_LIVESITES);
      expect(listedAppNames(place, environment), place).not.toContain('livesites');
      expect(isListedApp('livesites', place, environment), place).toBe(false);
      expect(isListedApp('livesites.app', place, environment), place).toBe(false);
      expect(isListedApp('livediagram', place, environment), place).toBe(true);
    }
    expect(ids(listedAppSites('switcher', environment))).toEqual(ALL);
    expect(ids(listedAppSites('elsewhere', environment))).toEqual(ALL);
    expect(listedAppNames('elsewhere', environment)).toEqual(APP_NAMES);
    expect(isListedApp('livesites', 'elsewhere', environment)).toBe(true);
  });

  it.each([undefined, 'development'])('hides nothing in a local stack (%s)', (environment) => {
    for (const place of LIST_PLACES) {
      expect(ids(listedAppSites(place, environment)), place).toEqual(ALL);
      expect(listedAppNames(place, environment), place).toEqual(APP_NAMES);
      expect(heldIn({ id: 'livesites.app' }, place, environment), place).toBe(false);
    }
  });

  it('keeps APP_SITES whole, so a hidden app still works on its own address', () => {
    expect(ALL).toContain('livesites.app');
    expect(APP_NAMES).toContain('livesites');
  });
});
