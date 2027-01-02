import { describe, expect, it } from 'vitest';
import { APPS } from '@liveworkspace/index-client';
import { APP_SITES, appsByCategory } from '@liveworkspace/sites';
import {
  appOf,
  categoryOf,
  openingCategory,
  scopeOf,
  toggleApp,
  toggleCategory,
} from './scope-choice';

// liveworkspace/docs/specs/004-index/one-explorer.md "Which Apps, by category".
const [work, knowledge] = appsByCategory(APP_SITES);

describe('a choice of apps', () => {
  it('offers the apps the index knows, in its order', () => {
    expect(APP_SITES.map(appOf)).toEqual([...APPS]);
  });

  it('ticks a whole category, fills a part-ticked one, and clears a full one', () => {
    expect(toggleCategory([], work!)).toEqual(['livediagram', 'liveplanner', 'livedesign']);
    expect(toggleCategory(['liveplanner'], work!)).toHaveLength(3);
    expect(
      toggleCategory(['livediagram', 'liveplanner', 'livedesign', 'livesites'], work!),
    ).toEqual(['livesites']);
  });

  it('is All Apps with none or every one, and otherwise in the list’s order', () => {
    expect(scopeOf(APP_SITES, [])).toBeNull();
    expect(scopeOf(APP_SITES, [...APPS].toReversed())).toBeNull();
    expect(scopeOf(APP_SITES, toggleApp(['liveplanner'], 'livediagram'))).toEqual([
      'livediagram',
      'liveplanner',
    ]);
    expect(toggleApp(['liveplanner'], 'liveplanner')).toEqual([]);
  });

  it('is a category only when exactly its apps are chosen', () => {
    expect(categoryOf(APP_SITES, knowledge!.apps.map(appOf))?.name).toBe('Knowledge');
    expect(categoryOf(APP_SITES, ['livediagram', 'liveplanner'])).toBeNull();
    expect(categoryOf(APP_SITES, ['livediagram', 'liveplanner', 'livesites'])).toBeNull();
    expect(categoryOf(APP_SITES, [])).toBeNull();
  });

  it('opens on what is ticked, else the app come from, else Work', () => {
    expect(openingCategory(APP_SITES, ['livemanage', 'livesites'], 'livediagram')).toBe(
      'knowledge',
    );
    expect(openingCategory(APP_SITES, [], 'livehuddle')).toBe('people');
    expect(openingCategory(APP_SITES, [], null)).toBe('work');
    expect(openingCategory([], [], null)).toBe('');
  });
});
