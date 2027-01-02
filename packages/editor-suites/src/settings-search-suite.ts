import {
  firstMatchingCategory,
  searchSettings,
} from '@liveworkspace/workbench/lib/suite-parts-testing';
import { describe, expect, it } from 'vitest';

type Row = { kind: string; key: string; label: string; description: string; keywords?: string };
type Category = { id: string; label: string; rows: Row[] };

/** Settings' own search over an editor's catalogue (docs/specs/007-editor/user-preferences.md). */
export function describeSettingsSearch(bindings: {
  SETTINGS_CATEGORIES: readonly Category[];
  visibleCategories: (ctx: { emailEnabled: boolean; signedIn: boolean }) => readonly Category[];
  /** A query of a label's words, and the row it finds. */
  byLabel: readonly (readonly [query: string, key: string])[];
  /** A category's or section's name, and rows in it whose own text does not say it. */
  byPlace: readonly (readonly [query: string, keys: readonly string[]])[];
  /** A query, the same with a second term, and the row both find. */
  narrowing: { one: string; two: string; key: string };
}): void {
  const { SETTINGS_CATEGORIES, visibleCategories, byLabel, byPlace, narrowing } = bindings;
  const ALL = [...visibleCategories({ emailEnabled: true, signedIn: true })];

  function keysFor(query: string): string[] {
    return searchSettings(ALL, query).categories.flatMap((c) => c.rows.map((r) => r.key));
  }

  describe('settings search', () => {
    it('does nothing until the query is worth filtering on', () => {
      // A one-character query matches almost everything, so filtering on it
      // would flash the whole list into "results" and teach nobody anything.
      for (const query of ['', '   ', 'a']) {
        const result = searchSettings(ALL, query);
        expect(result.searching, JSON.stringify(query)).toBe(false);
        expect(result.categories.flatMap((c) => c.rows)).toHaveLength(
          ALL.flatMap((c) => c.rows).length,
        );
      }
    });

    it('finds a setting by its label', () => {
      for (const [query, key] of byLabel) expect(keysFor(query)).toContain(key);
    });

    it('finds a setting by a synonym it never displays', () => {
      // The whole point of `keywords`: the reader types what they call it, not
      // what we called it.
      expect(keysFor('dark mode')).toContain('appearance');
      expect(keysFor('transparency')).toContain('panelOpacity');
      expect(keysFor('hotkeys')).toContain('shortcutsEnabled');
      expect(keysFor('analytics')).toContain('telemetryEnabled');
    });

    it('finds a setting by its category or section name', () => {
      // Words in none of those rows' own text: the name of where they sit finds them.
      for (const [query, keys] of byPlace)
        for (const key of keys) expect(keysFor(query)).toContain(key);
    });

    it('narrows on a second term rather than widening', () => {
      const one = keysFor(narrowing.one);
      const two = keysFor(narrowing.two);
      expect(two.length).toBeLessThan(one.length);
      expect(two).toContain(narrowing.key);
    });

    it('is case-insensitive', () => {
      expect(keysFor('DARK MODE')).toEqual(keysFor('dark mode'));
    });

    it('counts matches per category for the badges', () => {
      const result = searchSettings(ALL, 'email');
      const notifications = result.categories.find((c) => c.id === 'notifications')!;
      expect(notifications.matchCount).toBe(notifications.rows.length);
      expect(notifications.matchCount).toBeGreaterThan(0);
      // Categories that do not match still appear, so the badge can say zero
      // and the rail keeps its shape while you type.
      expect(result.categories).toHaveLength(ALL.length);
      expect(result.totalMatches).toBe(result.categories.reduce((sum, c) => sum + c.matchCount, 0));
    });

    it('reports no matches for a query nothing answers', () => {
      const result = searchSettings(ALL, 'zzzznothing');
      expect(result.searching).toBe(true);
      expect(result.totalMatches).toBe(0);
    });

    it('moves the selection to a category that actually has hits', () => {
      const result = searchSettings(ALL, 'dark mode');
      // 'privacy' has no match for this query, so the desktop pane would sit
      // empty beside a rail full of badges.
      expect(firstMatchingCategory(result, 'privacy')).toBe('appearance');
      // ...but a selection that DOES match is left alone.
      expect(firstMatchingCategory(result, 'appearance')).toBe('appearance');
    });

    it('leaves the selection alone when not searching', () => {
      const result = searchSettings(ALL, '');
      expect(firstMatchingCategory(result, 'privacy')).toBe('privacy');
      expect(firstMatchingCategory(result, null)).toBeNull();
    });

    it('gives every row keywords, so none is findable only by its exact label', () => {
      for (const row of SETTINGS_CATEGORIES.flatMap((c) => c.rows)) {
        expect(row.keywords?.trim(), row.key).toBeTruthy();
        // Lowercase, like the help registry's, since matching lowercases the
        // query but not the haystack's source of truth.
        expect(row.keywords, row.key).toBe(row.keywords?.toLowerCase());
      }
    });
  });
}
